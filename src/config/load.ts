import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { parse as parseYaml } from 'yaml';
import { BallastConfig, DEFAULT_CONFIG } from '../schema/config.js';

export const CONFIG_FILENAMES = ['ballast.config.yaml', 'ballast.config.yml'] as const;

export interface LoadedConfig {
  config: BallastConfig;
  /** Repo-relative path of the file that was read, or null when defaults applied. */
  source: string | null;
}

/**
 * Reads `ballast.config.yaml` from the repo root, falling back to defaults.
 *
 * A missing config is fine — `ballast scan` and `ballast check` work on any
 * repository with no setup at all, which is the whole reason anyone tries the
 * tool. A *malformed* config is not fine, and fails loudly: silently scanning
 * with default settings after someone carefully wrote suppressions would hide
 * exactly the findings they meant to manage.
 */
export async function loadConfig(root: string): Promise<LoadedConfig> {
  for (const filename of CONFIG_FILENAMES) {
    const absolute = path.join(root, filename);
    let raw: string;
    try {
      raw = await readFile(absolute, 'utf8');
    } catch (error) {
      if (isNotFound(error)) continue;
      throw error;
    }

    // A YAML syntax error is the user's typo, not a bug in Ballast. Left to
    // propagate, the `yaml` parser's throw reaches the CLI boundary as an
    // unrecognized error and prints a stack trace under "please report this".
    let document: unknown;
    try {
      document = parseYaml(raw) ?? {};
    } catch (error) {
      throw new Error(
        `${filename} is not valid YAML:\n  ${(error as Error).message}\n\n` +
          'Fix the file, or delete it to fall back to defaults.',
      );
    }

    const parsed = BallastConfig.safeParse(document);
    if (!parsed.success) {
      throw new Error(
        `${filename} is not valid:\n${formatIssues(parsed.error.issues)}\n\n` +
          'Fix the file, or delete it to fall back to defaults.',
      );
    }
    return { config: parsed.data, source: filename };
  }

  return { config: DEFAULT_CONFIG, source: null };
}

function isNotFound(error: unknown): boolean {
  return (error as NodeJS.ErrnoException)?.code === 'ENOENT';
}

function formatIssues(issues: { path: PropertyKey[]; message: string }[]): string {
  return issues
    .map((issue) => `  ${issue.path.join('.') || '(root)'}: ${issue.message}`)
    .join('\n');
}
