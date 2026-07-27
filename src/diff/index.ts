import type { DriftChange, DriftReport, DriftSeverity } from '../schema/drift.js';
import type { AISurface, Finding } from '../schema/surface.js';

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
    if (!currentById.has(finding.id)) {
      changes.push({
        kind: 'removed',
        finding,
        severity: severityOf(finding, options),
        explanation: describeRemoval(finding),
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
    classificationStale: false,
    checkedAt: new Date().toISOString(),
  };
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
