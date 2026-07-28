import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import * as p from '@clack/prompts';
import type { Command } from 'commander';
import { parse as parseYaml, stringify as stringifyYaml } from 'yaml';
import { runClassifyPipeline } from '../../agents/orchestrator.js';
import type { SurveyorReport } from '../../agents/roles/surveyor.js';
import { AuditLogger } from '../../agents/runtime/audit.js';
import { TokenBudget } from '../../agents/runtime/budget.js';
import { BudgetedTransport } from '../../agents/runtime/budgeted.js';
import { createTransport } from '../../agents/runtime/transport.js';
import { readManifest } from '../../artifacts/manifest.js';
import { outputPaths } from '../../artifacts/paths.js';
import { loadConfig } from '../../config/load.js';
import { resolveSystemContext } from '../../config/system.js';
import { scanRepo } from '../../scanner/index.js';
import { RiskClassification } from '../../schema/classification.js';
import { BALLAST_VERSION } from '../../version.js';
import { rule, ui } from '../output/theme.js';

export function registerClassify(program: Command): void {
  program
    .command('classify')
    .description('propose a risk classification for this system, for you to confirm')
    .argument('[path]', 'repository root', '.')
    .option('--accept', 'confirm the proposed classification without prompting')
    .option('--offline <cassette>', 'replay a recorded session instead of calling the API')
    .action(async (target: string, opts: { accept?: boolean; offline?: string }) => {
      const root = path.resolve(process.cwd(), target);
      const { config } = await loadConfig(root);
      const paths = outputPaths(root, config.output.dir);

      const manifest = await readManifest(root, config.output.dir);
      const resolved = resolveSystemContext(config.system ?? manifest?.system);
      if (!resolved.ok) {
        process.stdout.write(
          `${ui.warn('Nothing to classify yet.')} Run ${ui.accent('ballast init')} first —\n` +
            'the classification depends on what this system is for and who it affects.\n' +
            `${ui.dim(`Missing: ${resolved.missing.join(', ')}`)}\n`,
        );
        process.exitCode = 1;
        return;
      }
      const system = resolved.system;

      await mkdir(paths.dir, { recursive: true });
      const audit = await AuditLogger.open({ outputDir: paths.dir });
      const sessionId = audit.sessionId;
      const startedAt = Date.now();

      p.intro(ui.title('Ballast — classification'));
      const spinner = p.spinner();
      let outcome: 'ok' | 'failed' = 'failed';

      try {
        await audit.start({ command: 'classify', repoPath: root });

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

        spinner.start('Surveying the code');
        const { survey, classification } = await runClassifyPipeline(
          {
            root,
            transport,
            audit,
            model: config.agents.model,
            sessionId,
            maxSurveyorTurns: config.agents.maxSurveyorTurns,
            maxCriticIterations: config.agents.maxCriticIterations,
            outputDir: config.output.dir,
            onProgress: (message) => spinner.message(message),
          },
          { surface, system },
        );
        spinner.stop('Classification proposed');

        p.note(summarize(classification), 'Proposed classification');

        const confirmed = opts.accept
          ? true
          : await p.confirm({
              message: 'Do you accept this classification as the basis for your documentation?',
              initialValue: false,
            });

        if (p.isCancel(confirmed) || !confirmed) {
          classification.status = 'rejected';
          await audit.logHumanConfirmation({ action: 'classification', approved: false });
          await writeClassification(paths.classification, classification, survey);
          p.outro(
            `Recorded as rejected in ${ui.dim(path.relative(root, paths.classification))}.\n` +
              'Adjust your answers in ballast.config.yaml and run classify again.',
          );
          outcome = 'ok';
          return;
        }

        classification.status = 'confirmed';
        classification.confirmation = {
          by: process.env.USER ?? process.env.USERNAME ?? 'unknown',
          at: new Date().toISOString(),
        };
        await audit.logHumanConfirmation({ action: 'classification', approved: true });
        await writeClassification(paths.classification, classification, survey);

        p.outro(
          `Confirmed. ${ui.dim(path.relative(root, paths.classification))}\n` +
            `${ui.dim(budget.formatCostReport())}\n` +
            `Next: ${ui.accent('ballast generate')}`,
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

/**
 * The survey is persisted next to the classification because `generate` needs
 * it, and because re-running the Surveyor would cost tokens to rediscover facts
 * a human has already signed off on.
 */
async function writeClassification(
  file: string,
  classification: RiskClassification,
  survey: SurveyorReport,
): Promise<void> {
  await writeFile(
    file,
    `# Risk classification — proposed by Ballast, confirmed by a human.\n` +
      `# Status is authoritative: \`ballast generate\` refuses to run unless it is 'confirmed'.\n` +
      stringifyYaml({ classification, survey }, { lineWidth: 100 }),
  );
}

export async function readClassification(
  file: string,
): Promise<{ classification: RiskClassification; survey: SurveyorReport } | null> {
  let raw: string;
  try {
    raw = await readFile(file, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }

  const parsed = parseYaml(raw) as { classification: unknown; survey: SurveyorReport };
  return {
    classification: RiskClassification.parse(parsed.classification),
    survey: parsed.survey,
  };
}

function summarize(classification: RiskClassification): string {
  const { euAiAct } = classification;
  const lines = [
    `EU AI Act tier:  ${euAiAct.tier.toUpperCase()}`,
    `Your role:       ${euAiAct.actorRole.role}`,
    `GPAI chapter:    ${euAiAct.gpai.applies ? 'applies' : 'does not apply'}`,
    '',
    euAiAct.rationale,
    '',
    rule('Provisions'),
    ...euAiAct.citations.map((c) => `${c.label} — ${c.relevance}`),
  ];

  if (classification.assumptions.length) {
    lines.push('', rule('Assumed, because the code could not say'));
    lines.push(...classification.assumptions.map((a) => `- ${a}`));
  }
  if (classification.openQuestions.length) {
    lines.push('', rule('Would change the answer if wrong'));
    lines.push(...classification.openQuestions.map((q) => `- ${q}`));
  }

  return lines.join('\n');
}
