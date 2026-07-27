import type { DriftChange, DriftReport, DriftSeverity } from '../schema/drift.js';
import type { AISurface, Finding } from '../schema/surface.js';
import { canonicalize } from '../util/canonical.js';

/**
 * Categories that change what a system *is*, rather than where its code lives.
 *
 * Adding a new model, a new AI SDK, or a new tool definition changes the answer
 * to "what is this system and what can it do" — and therefore potentially its
 * risk classification. Moving a prompt file does not. Only material changes
 * fail a build; the rest are reported so nothing is hidden, but they do not cry
 * wolf. A drift check that fires on every refactor gets disabled within a week,
 * and a disabled check protects nobody.
 */
const MATERIAL_CATEGORIES = new Set<Finding['category']>([
  'sdk-dependency',
  'model-id',
  'tool-definition',
]);

export interface DiffOptions {
  /** Treat every change as material. Useful for regulated teams that want the
   *  strictest possible gate, exposed as `ballast check --strict`. */
  strict?: boolean;
}

/**
 * Compares a committed baseline surface against a freshly scanned one.
 *
 * Deterministic and offline by construction: no model is involved, so the check
 * that runs on every pull request costs nothing, never flakes, and works in a
 * fork without secrets.
 */
export function diffSurfaces(
  baseline: AISurface,
  current: AISurface,
  options: DiffOptions = {},
): DriftReport {
  const baselineById = new Map(baseline.findings.map((f) => [f.id, f]));
  const currentById = new Map(current.findings.map((f) => [f.id, f]));

  const changes: DriftChange[] = [];

  for (const finding of current.findings) {
    if (!baselineById.has(finding.id)) {
      changes.push({
        kind: 'added',
        finding,
        severity: severityOf(finding, options),
        explanation: describeAddition(finding),
      });
    }
  }

  for (const finding of baseline.findings) {
    const now = currentById.get(finding.id);
    if (!now) {
      changes.push({
        kind: 'removed',
        finding,
        severity: severityOf(finding, options),
        explanation: describeRemoval(finding),
      });
      continue;
    }
    // A finding id covers the detector, the file and the evidence — not the
    // confidence, the resolved model or the note. Those can move on their own
    // (an SDK import appearing beside a model id promotes it to high
    // confidence), and without this the hash in `surface.json` would change
    // while `check` reported no changes and exited clean.
    const differences = fieldsThatDiffer(finding, now);
    if (differences.length > 0) {
      changes.push({
        kind: 'changed',
        finding: now,
        severity: severityOf(now, options),
        explanation: `${describeIdentity(now)} is unchanged in the code but its ${listOf(differences)} moved.`,
      });
    }
  }

  // Stable ordering so CI output and snapshot tests never depend on Map order.
  changes.sort(
    (a, b) =>
      a.finding.file.localeCompare(b.finding.file) ||
      (a.finding.line ?? 0) - (b.finding.line ?? 0) ||
      a.finding.id.localeCompare(b.finding.id),
  );

  const material = changes.some((c) => c.severity === 'material');

  return {
    baselineHash: baseline.surfaceHash,
    currentHash: current.surfaceHash,
    verdict: material ? 'drift' : 'clean',
    changes,
    checkedAt: new Date().toISOString(),
  };
}

/**
 * The fields a finding id does not cover, so a change in one is invisible to
 * it. `line` is left out on purpose: it is in the hash but it is not evidence
 * of anything, and a check that fired every time a file grew an import would be
 * turned off by the first person it interrupted.
 */
const MUTABLE_FIELDS = ['confidence', 'sdk', 'model', 'note'] as const;

function fieldsThatDiffer(before: Finding, after: Finding): string[] {
  return MUTABLE_FIELDS.filter(
    (field) => canonicalize(before[field]) !== canonicalize(after[field]),
  );
}

function listOf(items: string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;
}

function describeIdentity(finding: Finding): string {
  if (finding.model) return `Model ${finding.model.id}`;
  if (finding.sdk) return `AI dependency ${finding.sdk}`;
  return `The ${finding.category} in ${finding.file}`;
}

function severityOf(finding: Finding, options: DiffOptions): DriftSeverity {
  if (options.strict) return 'material';
  return MATERIAL_CATEGORIES.has(finding.category) ? 'material' : 'informational';
}

function describeAddition(finding: Finding): string {
  switch (finding.category) {
    case 'sdk-dependency':
      return `New AI dependency ${finding.sdk ?? finding.evidence} is not in the manifest.`;
    case 'model-id':
      return `New model ${finding.model?.id ?? finding.evidence} is called but not declared.`;
    case 'tool-definition':
      return 'New tool definition extends what this system can act on.';
    case 'env-var':
      return `New AI credential ${finding.evidence} is referenced.`;
    case 'prompt':
      return 'New prompt content was added.';
    case 'import':
      return `New AI import in ${finding.file}.`;
  }
}

function describeRemoval(finding: Finding): string {
  switch (finding.category) {
    case 'sdk-dependency':
      return `AI dependency ${finding.sdk ?? finding.evidence} was removed but is still in the manifest.`;
    case 'model-id':
      return `Model ${finding.model?.id ?? finding.evidence} is no longer referenced.`;
    case 'tool-definition':
      return 'A tool definition was removed.';
    case 'env-var':
      return `AI credential ${finding.evidence} is no longer referenced.`;
    case 'prompt':
      return 'Prompt content was removed.';
    case 'import':
      return `AI import removed from ${finding.file}.`;
  }
}

/** Groups changes for display: material first, then by category. */
export function summarizeDrift(report: DriftReport): {
  material: DriftChange[];
  informational: DriftChange[];
} {
  return {
    material: report.changes.filter((c) => c.severity === 'material'),
    informational: report.changes.filter((c) => c.severity === 'informational'),
  };
}
