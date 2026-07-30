import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Command } from 'commander';
import pc from 'picocolors';
import { loadConfig } from '../../config/load.js';
import { diffSurfaces } from '../../diff/index.js';
import { scanRepo } from '../../scanner/index.js';
import { BALLAST_VERSION } from '../../version.js';
import { renderDrift, renderScan } from '../output/render.js';
import { rule, ui } from '../output/theme.js';

/**
 * Runs scan and check against the bundled example, with no key and no network.
 *
 * The example is a resume screener: three hundred lines of Express that, under
 * Annex III of the AI Act, is a high-risk system whether or not its authors
 * ever considered the question. That is the case worth showing.
 */
export function registerDemo(program: Command): void {
  program
    .command('demo')
    .description('[free] scan and drift-check a bundled example, no API key needed')
    // Accepted so the same invocation works in a sandbox that forbids network
    // access. It changes nothing: `demo` runs only the two stages that never
    // reach the API, whether or not a key happens to be in the environment.
    .option('--offline', 'no-op; demo never calls a model')
    .action(async () => {
      const example = resolveExample();
      if (!example) {
        process.stdout.write(
          `${ui.warn('The bundled example could not be found.')}\n` +
            'If you are running from a clone, make sure examples/resume-screener exists.\n',
        );
        process.exitCode = 1;
        return;
      }

      process.stdout.write(`\n${ui.title('Ballast')} ${ui.dim('— demonstration')}\n\n`);
      process.stdout.write(
        `Scanning ${ui.path('examples/resume-screener')}: a small Express service that\n` +
          'scores job applications with an LLM. Roughly three hundred lines. Nothing\n' +
          'about it looks like a regulated system.\n\n',
      );

      const { config } = await loadConfig(example);
      const surface = await scanRepo(example, config, { ballastVersion: BALLAST_VERSION });

      process.stdout.write(`${rule('What Ballast found')}\n`);
      process.stdout.write(`${renderScan(surface)}\n\n`);

      process.stdout.write(`${rule('Governance drift')}\n`);
      process.stdout.write(
        ui.dim('Suppose someone adds a new model in a pull request. `ballast check` re-scans\n') +
          ui.dim('and compares against the committed manifest:\n\n'),
      );

      // Simulated rather than mutating the example on disk: the point is to show
      // the shape of the failure, and a demo that edits files in the user's
      // install directory would be a poor first impression.
      const drifted = {
        ...surface,
        findings: [
          ...surface.findings,
          {
            id: 'demo-drift',
            detector: 'model-ids',
            category: 'model-id' as const,
            file: 'src/screening.ts',
            line: 42,
            evidence: "model: 'gpt-4o-mini'",
            model: { id: 'gpt-4o-mini', vendor: 'openai' },
            confidence: 'high' as const,
          },
        ],
      };
      process.stdout.write(`${renderDrift(diffSurfaces(surface, drifted))}\n\n`);

      process.stdout.write(`${rule('What happens next')}\n`);
      process.stdout.write(
        `${ui.accent('ballast classify')}  ${ui.dim('— the Surveyor reads the code, the Pilot classifies it')}\n` +
          `${ui.accent('ballast generate')}  ${ui.dim('— the Drafter writes, the Examiner attacks the draft')}\n\n`,
      );

      // Unconditional. Hiding this line when a key is present would let the
      // output imply the two agent stages above had just run, and they never do.
      process.stdout.write(
        `${pc.dim('The agent stages are not run here — they need a key and cost a few cents.')}\n` +
          `${pc.dim('To classify your own repository:')} ${ui.accent('ballast init')} ${pc.dim('then')} ${ui.accent('ballast classify')}\n` +
          `${pc.dim('with ANTHROPIC_API_KEY set.')}\n\n`,
      );

      process.stdout.write(
        `${ui.dim('Why this example is worth classifying: AI used to screen job applications sits')}\n` +
          `${ui.dim('in Annex III(4) of the EU AI Act, and this service rejects candidates below a')}\n` +
          `${ui.dim('score threshold with no human in the loop. Three hundred lines, and a')}\n` +
          `${pc.bold('high-risk')} ${ui.dim('classification is the live question rather than a hypothetical one.')}\n\n` +
          `${ui.dim('Ballast proposes the answer and cites its provisions. You confirm it.')}\n\n`,
      );
    });
}

/** Works from a clone, a global install, and `npx`. */
function resolveExample(): string | null {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const candidates = [
    path.resolve(here, '../../../examples/resume-screener'),
    path.resolve(here, '../../examples/resume-screener'),
    path.resolve(process.cwd(), 'examples/resume-screener'),
  ];
  return candidates.find((c) => existsSync(c)) ?? null;
}
