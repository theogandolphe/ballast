import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import * as p from '@clack/prompts';
import type { Command } from 'commander';
import { runGeneratePipeline } from '../../agents/orchestrator.js';
import { AuditLogger } from '../../agents/runtime/audit.js';
import { TokenBudget } from '../../agents/runtime/budget.js';
import { BudgetedTransport } from '../../agents/runtime/budgeted.js';
import { createTransport } from '../../agents/runtime/transport.js';
import {
  renderComplianceMatrix,
  renderModelCard,
  renderRiskAssessment,
} from '../../artifacts/documents.js';
import { readManifest } from '../../artifacts/manifest.js';
import { outputPaths } from '../../artifacts/paths.js';
import { loadConfig } from '../../config/load.js';
import { resolveSystemContext } from '../../config/system.js';
import { scanRepo } from '../../scanner/index.js';
import { BALLAST_VERSION } from '../../version.js';
import { ui } from '../output/theme.js';
import { readClassification } from './classify.js';

export function registerGenerate(program: Command): void {
  program
    .command('generate')
    .description('[costs cents] write the governance documents for a confirmed classification')
    .argument('[path]', 'repository root', '.')
    .option('--offline <cassette>', 'replay a recorded session instead of calling the API')
    .action(async (target: string, opts: { offline?: string }) => {
      const root = path.resolve(process.cwd(), target);
      const { config } = await loadConfig(root);
      const paths = outputPaths(root, config.output.dir);

      const stored = await readClassification(paths.classification);
      if (!stored) {
        process.stdout.write(
          `${ui.warn('No classification found.')} Run ${ui.accent('ballast classify')} first.\n`,
        );
        process.exitCode = 1;
        return;
      }

      if (stored.classification.status !== 'confirmed') {
        process.stdout.write(
          `${ui.warn('The classification has not been confirmed.')}\n` +
            `It is currently ${ui.accent(stored.classification.status)}. Ballast will not write\n` +
            'governance documents on top of a conclusion no one has accepted.\n' +
            `Run ${ui.accent('ballast classify')} and confirm it.\n`,
        );
        process.exitCode = 1;
        return;
      }

      const manifest = await readManifest(root, config.output.dir);
      const resolved = resolveSystemContext(config.system ?? manifest?.system);
      if (!resolved.ok) {
        process.stdout.write(
          `${ui.warn('Missing system context.')} Run ${ui.accent('ballast init')}.\n` +
            `${ui.dim(`Missing: ${resolved.missing.join(', ')}`)}\n`,
        );
        process.exitCode = 1;
        return;
      }
      const system = resolved.system;

      await mkdir(paths.dir, { recursive: true });
      const audit = await AuditLogger.open({ outputDir: paths.dir });
      const startedAt = Date.now();

      p.intro(ui.title('Ballast — documents'));
      const spinner = p.spinner();
      let outcome: 'ok' | 'failed' = 'failed';

      try {
        await audit.start({ command: 'generate', repoPath: '.' });

        const surface = await scanRepo(root, config, { ballastVersion: BALLAST_VERSION });
        const budget = new TokenBudget(config.agents.maxTokenBudget);
        const transport = new BudgetedTransport(
          await createTransport({
            mode: opts.offline ? 'replay' : undefined,
            cassette: opts.offline,
            repoRoot: root,
          }),
          budget,
        );

        spinner.start('Drafting');
        const result = await runGeneratePipeline(
          {
            root,
            transport,
            audit,
            model: config.agents.model,
            sessionId: audit.sessionId,
            maxSurveyorTurns: config.agents.maxSurveyorTurns,
            maxCriticIterations: config.agents.maxCriticIterations,
            outputDir: config.output.dir,
            onProgress: (message) => spinner.message(message),
          },
          {
            surface,
            system,
            survey: stored.survey,
            classification: stored.classification,
          },
        );
        spinner.stop('Documents written');

        await writeFile(
          paths.riskAssessment,
          renderRiskAssessment(result.riskAssessment, stored.classification),
        );
        await writeFile(paths.complianceMatrix, renderComplianceMatrix(result.matrix, system.name));
        await mkdir(paths.modelCardsDir, { recursive: true });
        for (const card of result.modelCards) {
          await writeFile(
            path.join(paths.modelCardsDir, `${slug(card.modelId)}.md`),
            renderModelCard(card, result.riskAssessment.generatedAt),
          );
        }

        const written = [
          path.relative(root, paths.riskAssessment),
          path.relative(root, paths.complianceMatrix),
          ...result.modelCards.map((c) =>
            path.relative(root, path.join(paths.modelCardsDir, `${slug(c.modelId)}.md`)),
          ),
        ];

        p.note(written.join('\n'), 'Written');

        // Unresolved Examiner objections are shown, not buried. A document the
        // critic still disputes is exactly the thing a reader needs told.
        if (result.unresolved.length > 0) {
          p.note(
            result.unresolved.map((i) => `${i.location}\n  ${i.problem}`).join('\n\n'),
            'The Examiner still objects to these',
          );
        }

        p.outro(
          `${ui.dim(budget.formatCostReport())}\n` +
            `${ui.dim('Review before relying on any of it.')} ` +
            `${ui.accent('ballast check')} keeps them honest from here.`,
        );
        outcome = 'ok';
      } finally {
        // Set last, so a run that threw halfway is recorded as the failure it
        // was. An audit log that reports every crashed run as `ok` is worse
        // than no audit log: it is a record that reads as reassurance.
        await audit.end({ outcome, durationMs: Date.now() - startedAt });
        await audit.close();
      }
    });
}

function slug(modelId: string): string {
  return modelId.replace(/[^a-zA-Z0-9._-]/g, '-').toLowerCase();
}
