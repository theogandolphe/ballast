import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import * as p from '@clack/prompts';
import type { Command } from 'commander';
import { stringify as stringifyYaml } from 'yaml';
import { loadConfig } from '../../config/load.js';
import { QUESTIONNAIRE, type Question } from '../../config/questionnaire.js';
import type { SystemContext } from '../../schema/manifest.js';
import { ui } from '../output/theme.js';

const CONFIG_HEADER = `# Ballast configuration
#
# The \`system\` block records what a scanner cannot see: who this system serves,
# what its output decides, and where it operates. Those answers drive the risk
# classification, so keep them true as the system changes.
`;

export function registerInit(program: Command): void {
  program
    .command('init')
    .description('describe this system once, so Ballast can classify it')
    .argument('[path]', 'repository root', '.')
    .action(async (target: string) => {
      const root = path.resolve(process.cwd(), target);
      const { config, source } = await loadConfig(root);

      p.intro(ui.title('Ballast'));

      if (source) {
        const overwrite = await p.confirm({
          message: `${source} already exists. Answer the questions again?`,
          initialValue: false,
        });
        if (p.isCancel(overwrite) || !overwrite) {
          p.cancel('Left the existing configuration alone.');
          return;
        }
      }

      p.note(
        'Ballast can read your code, but it cannot read your intent.\n' +
          'These answers decide whether this is a minimal-risk tool or a\n' +
          'high-risk system under the EU AI Act, so answer them honestly —\n' +
          'a flattering answer here only produces a document that misleads you.',
        'Why these questions',
      );

      const answers: Record<string, unknown> = {};
      for (const question of QUESTIONNAIRE) {
        const answer = await ask(question);
        if (p.isCancel(answer)) {
          p.cancel('Nothing was written.');
          return;
        }
        answers[question.id] = answer;
      }

      const system = answers as unknown as SystemContext;
      // Written back to the file the answers came from. Defaulting to the
      // `.yaml` spelling would leave an existing `ballast.config.yml` in place
      // and silently shadowed, which is two configs and one of them a lie.
      const file = path.join(root, source ?? 'ballast.config.yaml');
      await writeFile(
        file,
        CONFIG_HEADER +
          stringifyYaml({ ...config, schemaVersion: '1', system }, { lineWidth: 100 }),
      );

      p.note(previewRisk(system), 'First read');
      p.outro(
        `Wrote ${ui.accent(path.basename(file))}. ` +
          `Next: ${ui.accent('ballast scan --write')}`,
      );
    });
}

async function ask(question: Question) {
  const message = question.prompt;

  switch (question.kind) {
    case 'text':
      return p.text({
        message,
        placeholder: question.placeholder,
        validate: (value) =>
          (value ?? '').trim().length === 0 ? 'This one matters — please answer.' : undefined,
      });
    case 'confirm':
      return p.confirm({ message });
    case 'select':
      return p.select({
        message,
        options: (question.options ?? []).map((o) => ({
          value: o.value,
          label: o.label,
          hint: o.hint,
        })),
      });
    case 'multi':
      return p.multiselect({
        message,
        options: (question.options ?? []).map((o) => ({ value: o.value, label: o.label })),
        required: true,
      });
  }
}

/**
 * A plain-language hint before any model is involved, from the answers alone.
 *
 * This is deliberately conservative and clearly labelled as provisional. The
 * point is to be useful in the ten seconds after `init` finishes, not to
 * pre-empt the classification — but a developer who has just described an
 * automated hiring decision deserves to be told what they are looking at.
 */
function previewRisk(system: SystemContext): string {
  const annexIiiDomains = new Set([
    'employment',
    'credit',
    'education',
    'essential-services',
    'biometrics',
    'law-enforcement',
    'critical-infrastructure',
  ]);

  const inEu = system.jurisdictions.includes('EU');
  const lines: string[] = [];

  if (annexIiiDomains.has(system.domain) && system.decisionImpact !== 'none') {
    lines.push(
      'This looks like it may fall under Annex III of the EU AI Act,',
      'which would make it a high-risk system with substantial obligations.',
    );
  } else if (system.userFacing) {
    lines.push(
      'People interact with this system directly, so the Article 50',
      'transparency duties are the ones to look at first.',
    );
  } else {
    lines.push('Nothing here points to the high-risk categories on its face.');
  }

  if (!inEu) {
    lines.push('', 'You did not list the EU. Note the Act still reaches systems whose');
    lines.push('output is used inside the EU, wherever they were built.');
  }

  lines.push('', 'Provisional, from your answers alone. `ballast classify` does the real work.');
  return lines.join('\n');
}
