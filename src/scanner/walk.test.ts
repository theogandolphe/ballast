import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import os from 'node:os';

const { tmpdir } = os;

import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { type BallastConfig, DEFAULT_CONFIG } from '../schema/config.js';
import { walkRepo } from './walk.js';

let scratch: string[] = [];

afterEach(async () => {
  await Promise.all(scratch.map((dir) => rm(dir, { recursive: true, force: true })));
  scratch = [];
});

async function repo(files: Record<string, string>): Promise<string> {
  const root = await mkdtemp(path.join(os.tmpdir(), 'ballast-walk-'));
  scratch.push(root);

  for (const [relative, content] of Object.entries(files)) {
    const absolute = path.join(root, relative);
    await mkdir(path.dirname(absolute), { recursive: true });
    await writeFile(absolute, content);
  }
  return root;
}

function followingSymlinks(): BallastConfig {
  return { ...DEFAULT_CONFIG, scan: { ...DEFAULT_CONFIG.scan, followSymlinks: true } };
}

async function walk(root: string, config: BallastConfig = DEFAULT_CONFIG) {
  const files: string[] = [];
  const skipped: { path: string; reason: string }[] = [];

  for await (const entry of walkRepo(root, config)) {
    if (entry.kind === 'file') files.push(entry.file.repoPath);
    else skipped.push({ path: entry.path, reason: entry.reason });
  }
  return { files, skipped };
}

describe('walkRepo and symlinks', () => {
  /**
   * A working tree routinely holds links to things that are not there — an
   * uninitialised submodule, a build output nobody produced. Resolving one
   * throws, and the throw used to escape the generator and abandon the entire
   * scan: a whole repository reported as unscannable because of one dead link.
   */
  it('records a broken symlink and keeps scanning', async () => {
    const root = await repo({ 'src/app.ts': "const model = 'gpt-4o';\n" });
    await symlink(path.join(root, 'nowhere.ts'), path.join(root, 'dangling.ts'));

    const { files, skipped } = await walk(root, followingSymlinks());

    expect(files).toContain('src/app.ts');
    expect(skipped).toContainEqual({ path: 'dangling.ts', reason: 'broken symlink' });
  });

  it('refuses to follow a symlink out of the repository', async () => {
    const enclosing = await mkdtemp(path.join(os.tmpdir(), 'ballast-outside-'));
    scratch.push(enclosing);
    await writeFile(path.join(enclosing, 'secret.ts'), "const key = 'do-not-scan';\n");

    const root = path.join(enclosing, 'repo');
    await mkdir(root);
    await writeFile(path.join(root, 'app.ts'), 'export {};\n');
    await symlink(path.join(enclosing, 'secret.ts'), path.join(root, 'linked.ts'));

    const { files, skipped } = await walk(root, followingSymlinks());

    expect(files).toEqual(['app.ts']);
    expect(skipped).toContainEqual({
      path: 'linked.ts',
      reason: 'symlink points outside the repository',
    });
  });

  it('honours .gitignore for a symlink, as git does', async () => {
    const root = await repo({
      '.gitignore': 'generated.ts\n',
      'src/app.ts': 'export {};\n',
      'real.ts': 'export {};\n',
    });
    await symlink(path.join(root, 'real.ts'), path.join(root, 'generated.ts'));

    const { skipped } = await walk(root, followingSymlinks());

    expect(skipped).toContainEqual({ path: 'generated.ts', reason: 'ignored by .gitignore' });
  });
});

describe('repo-local excludes', () => {
  it('honours .git/info/exclude, not only .gitignore', async () => {
    // Found in use: a tool created a git worktree inside the repository and
    // excluded it via .git/info/exclude. Git ignored it; Ballast scanned it and
    // reported 322 findings for a second copy of the same code.
    const root = await mkdtemp(path.join(tmpdir(), 'ballast-exclude-'));
    await mkdir(path.join(root, '.git', 'info'), { recursive: true });
    await writeFile(path.join(root, '.git', 'info', 'exclude'), 'scratch/\n');
    await mkdir(path.join(root, 'scratch'), { recursive: true });
    await writeFile(path.join(root, 'scratch', 'copy.ts'), "import OpenAI from 'openai';\n");
    await writeFile(path.join(root, 'app.ts'), "import OpenAI from 'openai';\n");

    const seen: string[] = [];
    for await (const entry of walkRepo(root, DEFAULT_CONFIG)) {
      if (entry.kind === 'file') seen.push(entry.file.repoPath);
    }

    expect(seen).toContain('app.ts');
    expect(seen).not.toContain('scratch/copy.ts');
    await rm(root, { recursive: true, force: true });
  });

  it('scans normally when the file is absent', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'ballast-noexclude-'));
    await writeFile(path.join(root, 'app.ts'), "import OpenAI from 'openai';\n");

    const seen: string[] = [];
    for await (const entry of walkRepo(root, DEFAULT_CONFIG)) {
      if (entry.kind === 'file') seen.push(entry.file.repoPath);
    }

    expect(seen).toContain('app.ts');
    await rm(root, { recursive: true, force: true });
  });
});
