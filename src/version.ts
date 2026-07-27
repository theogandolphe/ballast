import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * Read from package.json at load time rather than inlined by the bundler, so a
 * published build and a `node dist/` run always report the same number as the
 * package a user actually installed.
 */
const pkg = JSON.parse(
  readFileSync(fileURLToPath(new URL('../package.json', import.meta.url)), 'utf8'),
) as { version: string };

export const BALLAST_VERSION: string = pkg.version;
