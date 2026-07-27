import type { DriftReport } from '../../schema/drift.js';
import type { AISurface, Finding, FindingCategory } from '../../schema/surface.js';
import { columns, indent, mark, pluralize, rule, ui } from './theme.js';

const CATEGORY_LABELS: Record<FindingCategory, string> = {
  'sdk-dependency': 'AI dependencies',
  import: 'AI imports',
  'model-id': 'Models',
  'env-var': 'Credentials',
  prompt: 'Prompts',
  'tool-definition': 'Tool definitions',
};

/** The order a reader wants: what it is, then what it uses, then how it acts. */
const CATEGORY_ORDER: FindingCategory[] = [
  'sdk-dependency',
  'model-id',
  'tool-definition',
  'env-var',
  'prompt',
  'import',
];

export function renderScan(surface: AISurface, opts: { verbose?: boolean } = {}): string {
  const lines: string[] = [];

  if (surface.findings.length === 0) {
    lines.push(ui.ok('No AI surface found.'));
    lines.push(
      ui.dim(
        'Ballast found no AI SDKs, model references or prompts in this repository. ' +
          'If that is wrong, the SDK may not be in the registry yet — add it under ' +
          '`customSdks` in ballast.config.yaml.',
      ),
    );
    return lines.join('\n');
  }

  const grouped = groupByCategory(surface.findings);

  for (const category of CATEGORY_ORDER) {
    const findings = grouped.get(category);
    if (!findings?.length) continue;

    lines.push('');
    lines.push(rule(CATEGORY_LABELS[category]));
    lines.push(
      indent(
        columns(
          (opts.verbose ? findings : findings.slice(0, 12)).map(
            (f) => [describe(f), ui.dim(location(f))] as [string, string],
          ),
        ),
      ),
    );

    if (!opts.verbose && findings.length > 12) {
      lines.push(indent([ui.dim(`${mark.bullet} ${findings.length - 12} more (--verbose)`)]));
    }
  }

  lines.push('');
  lines.push(rule());
  lines.push(
    `${ui.count(surface.findings.length)} findings across ` +
      `${ui.count(new Set(surface.findings.map((f) => f.file)).size)} files` +
      ui.dim(`   surface ${surface.surfaceHash.slice(0, 12)}`),
  );

  const lowConfidence = surface.findings.filter((f) => f.confidence === 'low').length;
  if (lowConfidence > 0) {
    lines.push(
      ui.dim(
        `${pluralize(lowConfidence, 'finding')} marked low confidence — heuristic matches worth a look.`,
      ),
    );
  }

  return lines.join('\n');
}

function describe(finding: Finding): string {
  const confidence = finding.confidence === 'high' ? '' : ui.dim(` (${finding.confidence})`);

  switch (finding.category) {
    case 'sdk-dependency':
      return `${ui.accent(finding.evidence)}${confidence}`;
    case 'model-id':
      return `${ui.accent(finding.model?.id ?? finding.evidence)}${confidence}`;
    case 'env-var':
      return `${finding.evidence}${confidence}`;
    default:
      return `${truncate(finding.evidence, 56)}${confidence}`;
  }
}

function location(finding: Finding): string {
  return finding.line ? `${finding.file}:${finding.line}` : finding.file;
}

function truncate(text: string, max: number): string {
  const collapsed = text.replace(/\s+/g, ' ').trim();
  return collapsed.length <= max ? collapsed : `${collapsed.slice(0, max - 1)}…`;
}

function groupByCategory(findings: Finding[]): Map<FindingCategory, Finding[]> {
  const grouped = new Map<FindingCategory, Finding[]>();
  for (const finding of findings) {
    const bucket = grouped.get(finding.category);
    if (bucket) bucket.push(finding);
    else grouped.set(finding.category, [finding]);
  }
  return grouped;
}

export function renderDrift(report: DriftReport): string {
  const lines: string[] = [];
  const material = report.changes.filter((c) => c.severity === 'material');
  const informational = report.changes.filter((c) => c.severity === 'informational');

  if (report.verdict === 'clean' && informational.length === 0) {
    // Hashes can differ with nothing to report: line numbers are inside the
    // hash but are not evidence, so a shifted import moves the baseline without
    // moving the surface. Say that rather than claiming an exact match.
    if (report.baselineHash !== report.currentHash) {
      return `${ui.ok(`${mark.ok} Seaworthy. Nothing about the AI surface changed.`)}\n${ui.dim(
        'The recorded baseline is nonetheless out of date — line numbers moved. ' +
          '`ballast scan --write` refreshes it.',
      )}`;
    }
    return ui.ok(`${mark.ok} Seaworthy. The manifest matches the code.`);
  }

  if (material.length > 0) {
    lines.push(ui.danger(`Governance drift — ${pluralize(material.length, 'material change')}`));
    lines.push('');
    for (const change of material) {
      lines.push(`  ${ui.danger(mark.material)} ${change.explanation}`);
      lines.push(`    ${ui.dim(location(change.finding))}`);
    }
  }

  if (informational.length > 0) {
    lines.push('');
    lines.push(ui.dim(`${pluralize(informational.length, 'other change')}, not build-failing:`));
    for (const change of informational.slice(0, 8)) {
      lines.push(ui.dim(`  ${mark.info} ${change.explanation}`));
    }
    if (informational.length > 8) {
      lines.push(ui.dim(`  ${mark.bullet} ${informational.length - 8} more`));
    }
  }

  if (material.length > 0) {
    lines.push('');
    lines.push(rule());
    lines.push('The AI surface of this repository changed without the manifest being updated.');
    lines.push(
      `Review the changes, then run ${ui.accent('ballast scan --write')} to record them` +
        (needsReclassification(report) ? ', and re-run `ballast classify`.' : '.'),
    );
  }

  return lines.join('\n');
}

/** New models or tool definitions can change the risk picture, not just the inventory. */
function needsReclassification(report: DriftReport): boolean {
  return report.changes.some(
    (c) =>
      c.kind === 'added' &&
      (c.finding.category === 'model-id' || c.finding.category === 'tool-definition'),
  );
}
