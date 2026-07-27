import path from 'node:path';
import type { Finding } from '../../schema/surface.js';
import type { Registry, RegistrySdk } from '../registry/index.js';
import { sdkConfidence } from '../registry/index.js';
import { LineMap } from '../source.js';
import type { Detector, DetectorOutput, FileContext, FileSelector } from '../types.js';
import { makeFinding } from '../types.js';

const NAME = 'dependencies';

interface DeclaredDependency {
  name: string;
  version?: string;
  /** Where in the manifest it was declared, for the finding note. */
  group: string;
  line: number;
  evidence: string;
}

/**
 * Declared dependencies are the strongest static evidence there is: a package
 * name in a manifest is a fact, not an inference, which is why everything here
 * is reported at the SDK's base confidence with no hedging.
 */
export const dependenciesDetector: Detector = {
  name: NAME,

  appliesTo({ repoPath }: FileSelector): boolean {
    const base = path.posix.basename(repoPath);
    return (
      base === 'package.json' ||
      base === 'pyproject.toml' ||
      (base.startsWith('requirements') && base.endsWith('.txt'))
    );
  },

  detect(ctx: FileContext, registry: Registry): DetectorOutput {
    const base = path.posix.basename(ctx.repoPath);
    if (base === 'package.json') return fromPackageJson(ctx, registry);
    if (base === 'pyproject.toml') return fromPyproject(ctx, registry);
    return fromRequirements(ctx, registry);
  },
};

function fromPackageJson(ctx: FileContext, registry: Registry): DetectorOutput {
  let manifest: unknown;
  try {
    manifest = JSON.parse(ctx.content);
  } catch (error) {
    return { findings: [], incomplete: [`package.json did not parse: ${messageOf(error)}`] };
  }
  if (!manifest || typeof manifest !== 'object') return { findings: [] };

  const lines = new LineMap(ctx.content);
  const record = manifest as Record<string, unknown>;
  const declared: DeclaredDependency[] = [];

  for (const group of NPM_DEPENDENCY_GROUPS) {
    const block = record[group];
    if (!block || typeof block !== 'object') continue;
    for (const [name, version] of Object.entries(block as Record<string, unknown>)) {
      const evidence = `"${name}": ${JSON.stringify(version)}`;
      declared.push({
        name,
        version: typeof version === 'string' ? version : undefined,
        group,
        line: lineOfKey(ctx.content, lines, name),
        evidence,
      });
    }
  }

  return {
    findings: declared.flatMap((entry) =>
      toFinding(ctx, entry, registry.sdkForNpmPackage(entry.name)),
    ),
  };
}

const NPM_DEPENDENCY_GROUPS = [
  'dependencies',
  'devDependencies',
  'peerDependencies',
  'optionalDependencies',
] as const;

function fromRequirements(ctx: FileContext, registry: Registry): DetectorOutput {
  const declared: DeclaredDependency[] = [];
  const lines = ctx.content.split('\n');

  for (let i = 0; i < lines.length; i++) {
    const parsed = parseRequirement(lines[i] ?? '');
    if (!parsed) continue;
    declared.push({ ...parsed, group: 'requirements', line: i + 1 });
  }

  return {
    findings: declared.flatMap((entry) =>
      toFinding(ctx, entry, registry.sdkForPypiPackage(entry.name)),
    ),
  };
}

/**
 * One line of a requirements file, PEP 508 shaped.
 *
 * `-r`/`-c` includes are ignored rather than followed: they can point outside
 * the repository, and the file they name is walked on its own if it is inside
 * it. `-e` editable installs are local paths, not published packages.
 */
function parseRequirement(raw: string): Omit<DeclaredDependency, 'group' | 'line'> | undefined {
  const withoutComment = raw.replace(/(^|\s)#.*$/, '$1').trim();
  if (!withoutComment || withoutComment.startsWith('-')) return undefined;

  const withoutMarker = (withoutComment.split(';')[0] ?? '').trim();
  const match = /^([A-Za-z0-9][A-Za-z0-9._-]*)(?:\[[^\]]*\])?\s*(.*)$/.exec(withoutMarker);
  if (!match?.[1]) return undefined;

  const rest = (match[2] ?? '').trim();
  const version = /^(===|==|>=|<=|~=|!=|>|<|@)/.test(rest) ? rest : undefined;
  return { name: match[1], version, evidence: withoutMarker };
}

/**
 * A pyproject reader for the four places dependencies actually live.
 *
 * Writing a full TOML parser to read four tables would be a lot of code to
 * maintain, and taking a TOML dependency would put a parser in the install
 * path of a tool people run in CI. The middle ground is a reader that knows
 * exactly what it understands and says so when it meets something else — the
 * unsupported constructs come back as `incomplete` notes and land in
 * `AISurface.skipped`, so a repository whose manifest we cannot fully read is
 * never reported as a repository with no dependencies.
 */
function fromPyproject(ctx: FileContext, registry: Registry): DetectorOutput {
  const declared: DeclaredDependency[] = [];
  const incomplete: string[] = [];
  const lines = ctx.content.split('\n');

  let section = '';
  let pending: { key: string; line: number; buffer: string } | undefined;

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i] ?? '';
    const line = stripTomlComment(raw).trim();

    if (pending) {
      pending.buffer += ` ${line}`;
      if (!isBalanced(pending.buffer)) continue;
      declared.push(...arrayEntries(pending.buffer, section, pending.key, pending.line));
      pending = undefined;
      continue;
    }
    if (!line) continue;

    const header = /^\[+([^\]]+)\]+$/.exec(line);
    if (header?.[1]) {
      if (line.startsWith('[[') && isDependencySection(header[1])) {
        incomplete.push(`pyproject.toml: array-of-tables [[${header[1]}]] not parsed`);
      }
      section = header[1];
      continue;
    }
    if (!isDependencySection(section)) continue;

    const assignment = /^("?[A-Za-z0-9._-]+"?)\s*=\s*(.*)$/.exec(line);
    if (!assignment?.[1]) {
      incomplete.push(`pyproject.toml:${i + 1}: unrecognized syntax under [${section}]`);
      continue;
    }

    const key = assignment[1].replace(/^"|"$/g, '');
    const value = (assignment[2] ?? '').trim();

    if (value.startsWith('[')) {
      if (isBalanced(value)) declared.push(...arrayEntries(value, section, key, i + 1));
      else pending = { key, line: i + 1, buffer: value };
      continue;
    }

    // Poetry declares one package per key: `openai = "^1.0"` or
    // `openai = { version = "^1.0", extras = ["datalib"] }`.
    if (!isPoetrySection(section) || key === 'python') continue;
    const version = value.startsWith('{')
      ? /version\s*=\s*"([^"]*)"/.exec(value)?.[1]
      : value.replace(/^"|"$/g, '');
    declared.push({
      name: key,
      version: version || undefined,
      group: section,
      line: i + 1,
      evidence: line,
    });
  }

  if (pending) incomplete.push(`pyproject.toml:${pending.line}: unterminated array`);

  const findings = declared.flatMap((entry) =>
    toFinding(ctx, entry, registry.sdkForPypiPackage(entry.name)),
  );
  return incomplete.length > 0 ? { findings, incomplete } : { findings };
}

function isDependencySection(section: string): boolean {
  return (
    section === 'project' ||
    section === 'project.optional-dependencies' ||
    section === 'dependency-groups' ||
    isPoetrySection(section)
  );
}

function isPoetrySection(section: string): boolean {
  return (
    section === 'tool.poetry.dependencies' ||
    section === 'tool.poetry.dev-dependencies' ||
    /^tool\.poetry\.group\.[^.]+\.dependencies$/.test(section)
  );
}

/** Pulls PEP 508 requirement strings out of a (possibly nested) TOML array. */
function arrayEntries(
  value: string,
  section: string,
  key: string,
  line: number,
): DeclaredDependency[] {
  if (section === 'project' && key !== 'dependencies') return [];
  const entries: DeclaredDependency[] = [];
  for (const match of value.matchAll(/"([^"]+)"|'([^']+)'/g)) {
    const text = match[1] ?? match[2] ?? '';
    // `{ include-group = "..." }` entries in [dependency-groups] name another
    // group, not a package; they are resolved by the group they point at.
    if (text.startsWith('include-group')) continue;
    const parsed = parseRequirement(text);
    if (parsed) entries.push({ ...parsed, group: `${section}.${key}`, line });
  }
  return entries;
}

function stripTomlComment(line: string): string {
  let inString = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') inString = !inString;
    else if (ch === '#' && !inString) return line.slice(0, i);
  }
  return line;
}

function isBalanced(text: string): boolean {
  let depth = 0;
  for (const ch of text) {
    if (ch === '[') depth++;
    else if (ch === ']') depth--;
  }
  return depth <= 0;
}

function toFinding(
  ctx: FileContext,
  entry: DeclaredDependency,
  sdk: RegistrySdk | undefined,
): Finding[] {
  if (!sdk) return [];
  return [
    makeFinding({
      detector: NAME,
      category: 'sdk-dependency',
      file: ctx.repoPath,
      line: entry.line,
      evidence: entry.evidence,
      sdk: sdk.id,
      confidence: sdkConfidence(sdk),
      note: entry.version ? `${entry.group}, version ${entry.version}` : entry.group,
    }),
  ];
}

/** Best-effort line for a package.json key; JSON.parse discards positions. */
function lineOfKey(content: string, lines: LineMap, name: string): number {
  const at = content.indexOf(`"${name}"`);
  return at === -1 ? 1 : lines.lineAt(at);
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
