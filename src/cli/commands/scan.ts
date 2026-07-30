import path from 'node:path';
import type { Command } from 'commander';
import pc from 'picocolors';
import { buildManifest, readManifest, writeManifest } from '../../artifacts/manifest.js';
import { loadConfig } from '../../config/load.js';
import { scanRepo } from '../../scanner/index.js';
import { buildRegistry } from '../../scanner/registry/index.js';
import { BALLAST_VERSION } from '../../version.js';
import { renderScan } from '../output/render.js';
import { ui } from '../output/theme.js';

export function registerScan(program: Command): void {
  program
    .command('scan')
    .description('[free] discover the AI surface of a repository')
    .argument('[path]', 'repository to scan', '.')
    .option('--json', 'emit the raw surface as JSON')
    .option('--write', 'write ballast/manifest.yaml and ballast/surface.json')
    .option('--verbose', 'list every finding instead of the first few per category')
    .action(
      async (target: string, opts: { json?: boolean; write?: boolean; verbose?: boolean }) => {
        const root = path.resolve(process.cwd(), target);
        const { config } = await loadConfig(root);
        const surface = await scanRepo(root, config, { ballastVersion: BALLAST_VERSION });

        if (opts.json) {
          process.stdout.write(`${JSON.stringify(surface, null, 2)}\n`);
          return;
        }

        process.stdout.write(`${renderScan(surface, { verbose: opts.verbose })}\n`);

        if (!opts.write) {
          if (surface.findings.length > 0) {
            process.stdout.write(
              `\n${ui.dim('Record this as the baseline with')} ${ui.accent('ballast scan --write')}\n`,
            );
          }
          return;
        }

        // The manifest needs the answers a scan cannot produce. Rather than
        // inventing them, carry forward whatever a previous `init` established.
        const existing = await readManifest(root, config.output.dir);
        const system = config.system ?? existing?.system;
        if (!system || !isComplete(system)) {
          process.stdout.write(
            `\n${pc.yellow('Cannot write a manifest yet.')} ` +
              `Run ${ui.accent('ballast init')} first — the manifest needs to say what this\n` +
              'system is for and who it affects, and no scanner can work that out from code.\n',
          );
          process.exitCode = 1;
          return;
        }

        const manifest = buildManifest({
          surface,
          system,
          registry: buildRegistry(config),
          ballastVersion: BALLAST_VERSION,
          classification: existing?.classification,
        });
        const written = await writeManifest(root, manifest, surface, config.output.dir);

        process.stdout.write(
          `\n${ui.ok('Recorded.')} ${ui.dim(path.relative(root, written.manifestPath))} and ` +
            `${ui.dim(path.relative(root, written.surfacePath))}\n` +
            `${ui.dim('Commit both. `ballast check` diffs against them on every pull request.')}\n`,
        );
      },
    );
}

function isComplete(system: unknown): system is import('../../schema/manifest.js').SystemContext {
  const s = system as Record<string, unknown> | null;
  return Boolean(s?.name && s?.purpose && s?.owner && s?.domain);
}
