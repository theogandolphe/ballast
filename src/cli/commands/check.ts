import path from 'node:path';
import type { Command } from 'commander';
import { readSurfaceBaseline } from '../../artifacts/manifest.js';
import { loadConfig } from '../../config/load.js';
import { diffSurfaces } from '../../diff/index.js';
import { scanRepo } from '../../scanner/index.js';
import { BALLAST_VERSION } from '../../version.js';
import { renderDrift } from '../output/render.js';
import { ui } from '../output/theme.js';

/**
 * The command that earns Ballast its place in a build.
 *
 * No model call, no API key, no network: a re-scan and a diff against the
 * committed baseline. That matters more than it sounds. A check that costs
 * money per pull request gets budgeted away, one that needs a secret cannot run
 * on forks, and one that calls a model can return a different answer on Tuesday.
 * This one is free, deterministic, and works in every repository that has the
 * files committed.
 */
export function registerCheck(program: Command): void {
  program
    .command('check')
    .description('fail the build when the AI surface no longer matches the manifest')
    .argument('[path]', 'repository to check', '.')
    .option('--strict', 'treat every change as material, including prompts and imports')
    .option('--json', 'emit the drift report as JSON')
    .action(async (target: string, opts: { strict?: boolean; json?: boolean }) => {
      const root = path.resolve(process.cwd(), target);
      const { config } = await loadConfig(root);

      const baseline = await readSurfaceBaseline(root, config.output.dir);
      if (!baseline) {
        process.stdout.write(
          `${ui.warn('No baseline to check against.')}\n` +
            `Run ${ui.accent('ballast scan --write')} and commit ` +
            `${ui.dim(`${config.output.dir}/`)} first.\n`,
        );
        process.exitCode = 2;
        return;
      }

      const current = await scanRepo(root, config, { ballastVersion: BALLAST_VERSION });
      const report = diffSurfaces(baseline, current, { strict: opts.strict });

      if (opts.json) {
        process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
      } else {
        process.stdout.write(`${renderDrift(report)}\n`);
      }

      // Exit 1 on drift so CI fails; 0 on clean. Missing baseline exits 2 so a
      // misconfigured pipeline is distinguishable from a genuine finding.
      process.exitCode = report.verdict === 'drift' ? 1 : 0;
    });
}
