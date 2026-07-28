import { execFile } from 'node:child_process';
import path from 'node:path';
import { promisify } from 'node:util';
import type { BallastConfig, Suppression } from '../schema/config.js';
import type { AISurface, Finding, RepoInfo } from '../schema/surface.js';
import { canonicalize, sha256 } from '../util/canonical.js';
import { dependenciesDetector } from './detectors/dependencies.js';
import { envVarsDetector } from './detectors/env-vars.js';
import { importsDetector } from './detectors/imports.js';
import { modelIdsDetector } from './detectors/model-ids.js';
import { promptsDetector } from './detectors/prompts.js';
import { toolDefinitionsDetector } from './detectors/tool-definitions.js';
import { buildRegistry } from './registry/index.js';
import type { Detector, DetectorOutput, DetectResult } from './types.js';
import { compileGlob, walkRepo } from './walk.js';

const execFileAsync = promisify(execFile);

/**
 * Ordered strongest evidence first, which is the order a reader of the raw
 * findings array wants when two detectors describe the same line.
 */
export const DETECTORS: readonly Detector[] = [
  dependenciesDetector,
  importsDetector,
  modelIdsDetector,
  envVarsDetector,
  toolDefinitionsDetector,
  promptsDetector,
];

/**
 * Walks a repository once and returns everything static analysis can see.
 *
 * The output is a value, not a report: identical trees produce identical
 * findings and an identical `surfaceHash`, on any machine and under any
 * version of Ballast. That property is what `ballast check` rests on — drift
 * is only meaningful if a hash change can be blamed on the code.
 */
export async function scanRepo(
  root: string,
  config: BallastConfig,
  opts: { ballastVersion: string },
): Promise<AISurface> {
  const startedAt = performance.now();
  const absoluteRoot = path.resolve(root);
  const registry = buildRegistry(config);
  const suppressions = compileSuppressions(config.suppressions);

  const collected: Finding[] = [];
  const skipped: { path: string; reason: string }[] = [];
  let filesScanned = 0;

  for await (const entry of walkRepo(absoluteRoot, config)) {
    if (entry.kind === 'skipped') {
      skipped.push({ path: entry.path, reason: entry.reason });
      continue;
    }

    const file = entry.file;
    filesScanned++;

    for (const detector of DETECTORS) {
      if (!detector.appliesTo(file)) continue;
      const output = asOutput(await detector.detect(file, registry));
      collected.push(...output.findings);
      for (const note of output.incomplete ?? []) {
        skipped.push({ path: file.repoPath, reason: note });
      }
    }
  }

  const findings = collapse(collected).filter((finding) => !isSuppressed(finding, suppressions));

  return {
    ballastVersion: opts.ballastVersion,
    // '.' rather than the absolute path. `surface.json` is meant to be
    // committed, and an absolute path bakes the author's home directory and
    // username into a public file while telling a reader nothing they cannot
    // get from the checkout they are already standing in.
    repo: { root: '.', ...(await readGitInfo(absoluteRoot)) },
    findings,
    // Findings and nothing else. A newer Ballast, a different clock or a
    // slower machine must not look like a change to the AI surface.
    surfaceHash: sha256(canonicalize(findings)),
    skipped,
    stats: { filesScanned, durationMs: Math.round(performance.now() - startedAt) },
  };
}

function asOutput(result: DetectResult): DetectorOutput {
  return Array.isArray(result) ? { findings: result } : result;
}

/**
 * Sorts into the canonical order, then drops repeats.
 *
 * Finding ids are content addresses (see `makeFinding`), so a repeat is the
 * same evidence reached twice — one env var read on two lines, one model id in
 * two literals — and the first occurrence in file order is the one to keep.
 */
function collapse(findings: Finding[]): Finding[] {
  const seen = new Set<string>();
  const kept: Finding[] = [];

  for (const finding of [...findings].sort(compareFindings)) {
    if (seen.has(finding.id)) continue;
    seen.add(finding.id);
    kept.push(finding);
  }

  return kept;
}

function compareFindings(a: Finding, b: Finding): number {
  return (
    compare(a.file, b.file) ||
    (a.line ?? 0) - (b.line ?? 0) ||
    compare(a.detector, b.detector) ||
    compare(a.id, b.id)
  );
}

/**
 * Code-unit order, not `localeCompare`. Collation depends on the host's ICU
 * data, and a sort order that varies by machine would move findings around
 * inside the hashed array for no reason a reviewer could explain.
 */
function compare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

type CompiledSuppression =
  | { kind: 'id'; id: string }
  | { kind: 'path'; detector: string; file: RegExp };

/** Either an exact finding id, or `detector:glob` — with `*` as any detector. */
function compileSuppressions(entries: Suppression[]): CompiledSuppression[] {
  return entries.map(({ match }) => {
    const separator = match.indexOf(':');
    if (separator === -1) return { kind: 'id', id: match };
    return {
      kind: 'path',
      detector: match.slice(0, separator),
      file: compileGlob(match.slice(separator + 1)),
    };
  });
}

function isSuppressed(finding: Finding, rules: CompiledSuppression[]): boolean {
  return rules.some((rule) =>
    rule.kind === 'id'
      ? rule.id === finding.id
      : (rule.detector === '*' || rule.detector === finding.detector) &&
        rule.file.test(finding.file),
  );
}

const GIT_TIMEOUT_MS = 5_000;

/**
 * Git metadata is context, never evidence: it stays out of `surfaceHash`, and
 * a source tree with no git at all — a release tarball, a container without
 * the binary, a vendored subdirectory — is still a tree Ballast has to scan.
 * Every failure here costs one optional field and nothing else.
 */
async function readGitInfo(root: string): Promise<Omit<RepoInfo, 'root'>> {
  const [commit, branch] = await Promise.all([
    git(root, ['rev-parse', 'HEAD']),
    git(root, ['rev-parse', '--abbrev-ref', 'HEAD']),
  ]);
  // A detached checkout — every CI provider's default — reports the branch as
  // the literal string `HEAD`, which is worse than saying nothing.
  return { commit, branch: branch === 'HEAD' ? undefined : branch };
}

async function git(cwd: string, args: string[]): Promise<string | undefined> {
  try {
    const { stdout } = await execFileAsync('git', args, { cwd, timeout: GIT_TIMEOUT_MS });
    return stdout.trim() || undefined;
  } catch {
    return undefined;
  }
}
