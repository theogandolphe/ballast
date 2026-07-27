import path from 'node:path';

/**
 * Repo-relative, POSIX-separated, no leading `./`.
 *
 * Manifests are committed and diffed across machines. A path recorded as
 * `src\scanner\index.ts` on Windows must equal `src/scanner/index.ts` on Linux,
 * or CI reports drift every time the developer changes operating system.
 */
export function toRepoPath(root: string, absolute: string): string {
  const relative = path.relative(root, absolute);
  return relative.split(path.sep).join('/');
}

/** Guards the agent file-read tools against escaping the scanned repository. */
export function isInsideRoot(root: string, candidate: string): boolean {
  const resolvedRoot = path.resolve(root);
  const resolved = path.resolve(candidate);
  if (resolved === resolvedRoot) return true;
  return resolved.startsWith(resolvedRoot + path.sep);
}
