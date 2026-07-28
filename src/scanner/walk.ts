import type { Stats } from 'node:fs';
import { readdir, readFile, realpath, stat } from 'node:fs/promises';
import path from 'node:path';
import type { BallastConfig } from '../schema/config.js';
import { isInsideRoot, toRepoPath } from '../util/paths.js';
import { type FileContext, langForExtension } from './types.js';

export type WalkEntry =
  | { kind: 'file'; file: FileContext }
  | { kind: 'skipped'; path: string; reason: string };

/**
 * Directories that are never source. Their contents are either vendored copies
 * of other people's code (which would attribute someone else's AI surface to
 * this repository) or build output (which would double-count the source it was
 * compiled from).
 */
const ALWAYS_SKIP_DIRS = new Set([
  '.git',
  '.mypy_cache',
  '.next',
  '.nuxt',
  '.pytest_cache',
  '.ruff_cache',
  '.svelte-kit',
  '.tox',
  '.turbo',
  '.venv',
  '__pycache__',
  'build',
  'coverage',
  'dist',
  'node_modules',
  'site-packages',
  'target',
  'vendor',
  'venv',
]);

/**
 * Lockfiles are recorded but not parsed. A resolved dependency tree is tens of
 * thousands of lines of transitive noise; what matters for an AI surface is
 * what the project declares, which lives in the manifest next to it. The path
 * still lands in `AISurface.skipped`, so the fact that the repo has one is
 * visible without pretending we read it.
 */
const LOCKFILES = new Set([
  'bun.lockb',
  'Cargo.lock',
  'composer.lock',
  'package-lock.json',
  'Pipfile.lock',
  'pnpm-lock.yaml',
  'poetry.lock',
  'uv.lock',
  'yarn.lock',
]);

const BINARY_SNIFF_BYTES = 1024;

/**
 * Yields every file worth scanning, plus a reason for everything left out.
 *
 * Skips are yielded rather than swallowed. They land in `AISurface.skipped`,
 * which is what lets a reader tell "there is no AI here" apart from "half the
 * tree was never opened".
 */
export async function* walkRepo(root: string, config: BallastConfig): AsyncGenerator<WalkEntry> {
  const absoluteRoot = path.resolve(root);
  const filters = compileFilters(config);
  const maxBytes = config.scan.maxFileSizeKb * 1024;
  const visitedDirs = new Set<string>();

  yield* walkDir(absoluteRoot, absoluteRoot, await repoLocalExcludes(absoluteRoot), {
    filters,
    maxBytes,
    followSymlinks: config.scan.followSymlinks,
    visitedDirs,
  });
}

/**
 * `.git/info/exclude`, which git honours and a `.gitignore` reader alone misses.
 *
 * Git takes ignore rules from three places: the `.gitignore` files in the tree,
 * this per-clone file, and a global `core.excludesFile`. The first two are the
 * ones that describe *this* repository, and the second is where tooling puts
 * directories it creates inside the checkout — a nested worktree, a local
 * scratch directory — precisely the things that are not the user's AI surface.
 *
 * Scanning them produces findings for code the user does not consider theirs,
 * which is the false-positive class that gets a scanner uninstalled. The global
 * excludes file is deliberately not read: it describes the machine rather than
 * the repository, so honouring it would make a scan depend on who ran it.
 */
async function repoLocalExcludes(root: string): Promise<IgnoreScope[]> {
  try {
    const text = await readFile(path.join(root, '.git', 'info', 'exclude'), 'utf8');
    return [{ dir: '', rules: parseGitignore(text) }];
  } catch {
    // Absent in most repositories, and absent entirely when `.git` is a file
    // rather than a directory, as it is inside a worktree.
    return [];
  }
}

interface WalkState {
  filters: Filters;
  maxBytes: number;
  followSymlinks: boolean;
  visitedDirs: Set<string>;
}

async function* walkDir(
  root: string,
  dir: string,
  ignoreScopes: IgnoreScope[],
  state: WalkState,
): AsyncGenerator<WalkEntry> {
  const entries = await readdir(dir, { withFileTypes: true });
  entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));

  const scopes = entries.some((entry) => entry.name === '.gitignore' && entry.isFile())
    ? [...ignoreScopes, await readIgnoreScope(root, dir)]
    : ignoreScopes;

  for (const entry of entries) {
    const absolute = path.join(dir, entry.name);
    const repoPath = toRepoPath(root, absolute);

    if (entry.isSymbolicLink()) {
      if (!state.followSymlinks) {
        yield { kind: 'skipped', path: repoPath, reason: 'symlink (scan.followSymlinks is off)' };
        continue;
      }
      // A symlink git ignores is a symlink Ballast ignores, whatever it points
      // at. Checked here rather than after resolution, because the exclusion
      // was written against the name in the tree.
      if (isIgnored(scopes, repoPath, false)) {
        yield { kind: 'skipped', path: repoPath, reason: 'ignored by .gitignore' };
        continue;
      }
      if (state.filters.excludesFile(repoPath) || state.filters.excludesDir(repoPath)) {
        yield { kind: 'skipped', path: repoPath, reason: 'excluded by scan.exclude' };
        continue;
      }
      yield* followSymlink(root, absolute, repoPath, scopes, state);
      continue;
    }

    if (entry.isDirectory()) {
      if (ALWAYS_SKIP_DIRS.has(entry.name)) continue;
      if (isIgnored(scopes, repoPath, true)) {
        yield { kind: 'skipped', path: repoPath, reason: 'ignored by .gitignore' };
        continue;
      }
      if (state.filters.excludesDir(repoPath)) {
        yield { kind: 'skipped', path: repoPath, reason: 'excluded by scan.exclude' };
        continue;
      }
      yield* walkDir(root, absolute, scopes, state);
      continue;
    }

    if (!entry.isFile()) continue;
    yield* visitFile(absolute, repoPath, entry.name, scopes, state);
  }
}

async function* followSymlink(
  root: string,
  absolute: string,
  repoPath: string,
  scopes: IgnoreScope[],
  state: WalkState,
): AsyncGenerator<WalkEntry> {
  // A dangling link is a normal thing to find in a working tree — a submodule
  // nobody initialised, a build output nobody produced. Resolving it throws,
  // and an exception here would abandon the whole scan over one broken file.
  let target: string;
  let stats: Stats;
  try {
    target = await realpath(absolute);
    if (!isInsideRoot(root, target)) {
      yield { kind: 'skipped', path: repoPath, reason: 'symlink points outside the repository' };
      return;
    }
    stats = await stat(target);
  } catch {
    yield { kind: 'skipped', path: repoPath, reason: 'broken symlink' };
    return;
  }

  if (stats.isDirectory()) {
    if (state.visitedDirs.has(target)) {
      yield { kind: 'skipped', path: repoPath, reason: 'symlink loop' };
      return;
    }
    state.visitedDirs.add(target);
    yield* walkDir(root, absolute, scopes, state);
    return;
  }
  if (stats.isFile()) {
    yield* visitFile(absolute, repoPath, path.basename(absolute), scopes, state);
  }
}

async function* visitFile(
  absolute: string,
  repoPath: string,
  name: string,
  scopes: IgnoreScope[],
  state: WalkState,
): AsyncGenerator<WalkEntry> {
  if (isIgnored(scopes, repoPath, false)) {
    yield { kind: 'skipped', path: repoPath, reason: 'ignored by .gitignore' };
    return;
  }
  if (state.filters.excludesFile(repoPath)) {
    yield { kind: 'skipped', path: repoPath, reason: 'excluded by scan.exclude' };
    return;
  }
  if (!state.filters.includesFile(repoPath)) return;
  if (LOCKFILES.has(name)) {
    yield { kind: 'skipped', path: repoPath, reason: 'lockfile (present, body not parsed)' };
    return;
  }
  if (isSecretEnvFile(name)) {
    // Never opened, not merely never reported: a value that is never read
    // cannot reach a finding, the audit log, or an agent's context window.
    yield { kind: 'skipped', path: repoPath, reason: 'secret-bearing env file, not read' };
    return;
  }

  const stats = await stat(absolute);
  if (stats.size > state.maxBytes) {
    const kb = Math.round(stats.size / 1024);
    yield { kind: 'skipped', path: repoPath, reason: `too large (${kb}KB)` };
    return;
  }

  const buffer = await readFile(absolute);
  if (looksBinary(buffer)) {
    yield { kind: 'skipped', path: repoPath, reason: 'binary' };
    return;
  }

  const ext = path.extname(name).toLowerCase();
  yield {
    kind: 'file',
    file: {
      path: absolute,
      repoPath,
      content: buffer.toString('utf8'),
      ext,
      lang: langForExtension(ext),
    },
  };
}

/** `.env.example` is documentation; `.env` and `.env.local` are credentials. */
function isSecretEnvFile(name: string): boolean {
  if (name !== '.env' && !name.startsWith('.env.')) return false;
  return !/\.(example|sample|template|dist|defaults)$/.test(name);
}

function looksBinary(buffer: Buffer): boolean {
  return buffer.subarray(0, BINARY_SNIFF_BYTES).includes(0);
}

interface Filters {
  includesFile(repoPath: string): boolean;
  excludesFile(repoPath: string): boolean;
  excludesDir(repoPath: string): boolean;
}

function compileFilters(config: BallastConfig): Filters {
  const include = config.scan.include.map(compileGlob);
  // Ballast's own output is never part of the surface it describes. The manifest
  // and surface baseline quote the model ids they found, so scanning them would
  // rediscover those quotes as fresh findings and every `scan --write` would
  // immediately report drift against itself.
  const exclude = [...config.scan.exclude, `${config.output.dir}/**`].map(compileGlob);
  return {
    includesFile: (repoPath) =>
      include.length === 0 || include.some((regex) => regex.test(repoPath)),
    excludesFile: (repoPath) => exclude.some((regex) => regex.test(repoPath)),
    // `docs/**` compiles to a pattern that matches `docs/` but not `docs`, so
    // testing the directory with a trailing slash prunes the whole subtree
    // instead of emitting one skip entry per file inside it.
    excludesDir: (repoPath) =>
      exclude.some((regex) => regex.test(repoPath) || regex.test(`${repoPath}/`)),
  };
}

interface IgnoreRule {
  regex: RegExp;
  negated: boolean;
  dirOnly: boolean;
}

interface IgnoreScope {
  /** Repo-relative directory the rules are anchored to. Empty at the root. */
  dir: string;
  rules: IgnoreRule[];
}

async function readIgnoreScope(root: string, dir: string): Promise<IgnoreScope> {
  const text = await readFile(path.join(dir, '.gitignore'), 'utf8');
  return { dir: toRepoPath(root, dir), rules: parseGitignore(text) };
}

/**
 * A hand-rolled `.gitignore` reader.
 *
 * Ballast is a governance tool: the fewer packages it pulls into a CI image
 * the easier it is to justify. Gitignore is a small, stable, fully documented
 * format, and the parts that matter here — anchoring, `!` negation,
 * directory-only patterns, `**` — fit in the function below.
 */
export function parseGitignore(text: string): IgnoreRule[] {
  const rules: IgnoreRule[] = [];

  for (const raw of text.split('\n')) {
    let line = raw.replace(/\r$/, '');
    if (!line.trim() || line.trimStart().startsWith('#')) continue;
    line = line.replace(/(?<!\\)\s+$/, '');
    if (!line) continue;

    let negated = false;
    if (line.startsWith('!')) {
      negated = true;
      line = line.slice(1);
    } else if (line.startsWith('\\!')) {
      line = line.slice(1);
    }

    let dirOnly = false;
    if (line.endsWith('/')) {
      dirOnly = true;
      line = line.slice(0, -1);
    }
    if (!line) continue;

    // Git anchors a pattern to the .gitignore's own directory as soon as it
    // contains a slash anywhere but the end; otherwise it matches at any depth.
    const anchored = line.includes('/');
    const body = globBody(line.startsWith('/') ? line.slice(1) : line);
    rules.push({
      regex: new RegExp(anchored ? `^${body}$` : `(?:^|/)${body}$`),
      negated,
      dirOnly,
    });
  }

  return rules;
}

function isIgnored(scopes: IgnoreScope[], repoPath: string, isDir: boolean): boolean {
  let ignored = false;
  // Shallow scopes first so a nested .gitignore can override its parent, and
  // within a scope the last matching rule wins — both are git's semantics.
  for (const scope of scopes) {
    if (scope.dir && !repoPath.startsWith(`${scope.dir}/`)) continue;
    const relative = scope.dir ? repoPath.slice(scope.dir.length + 1) : repoPath;
    for (const rule of scope.rules) {
      if (rule.dirOnly && !isDir) continue;
      if (rule.regex.test(relative)) ignored = !rule.negated;
    }
  }
  return ignored;
}

/** Shared with the suppression matcher, so both speak the same glob dialect. */
export function compileGlob(glob: string): RegExp {
  return new RegExp(`^${globBody(glob.replace(/^\.\//, ''))}$`);
}

function globBody(glob: string): string {
  let out = '';
  let i = 0;

  while (i < glob.length) {
    const ch = glob[i] as string;

    if (ch === '\\' && i + 1 < glob.length) {
      out += escapeLiteral(glob[i + 1] as string);
      i += 2;
      continue;
    }
    if (ch === '*') {
      if (glob[i + 1] === '*') {
        const boundedLeft = i === 0 || glob[i - 1] === '/';
        if (boundedLeft && glob[i + 2] === '/') {
          out += '(?:[^/]+/)*';
          i += 3;
          continue;
        }
        out += '.*';
        i += 2;
        continue;
      }
      out += '[^/]*';
      i += 1;
      continue;
    }
    if (ch === '?') {
      out += '[^/]';
      i += 1;
      continue;
    }
    if (ch === '[') {
      const close = glob.indexOf(']', i + 1);
      if (close === -1) {
        out += '\\[';
        i += 1;
        continue;
      }
      const body = glob.slice(i + 1, close);
      out += `[${body.startsWith('!') ? `^${body.slice(1)}` : body}]`;
      i = close + 1;
      continue;
    }
    out += escapeLiteral(ch);
    i += 1;
  }

  return out;
}

function escapeLiteral(ch: string): string {
  return /[\\^$.|?*+()[\]{}]/.test(ch) ? `\\${ch}` : ch;
}
