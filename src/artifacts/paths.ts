import path from 'node:path';

/**
 * Everything Ballast writes lives in one directory, and all of it is meant to be
 * committed. Governance artifacts that live outside version control cannot be
 * reviewed, cannot be diffed, and cannot be trusted to describe the code as it
 * shipped — which is the failure mode this whole tool exists to fix.
 */
export interface OutputPaths {
  dir: string;
  /** Human-facing inventory. Read this one in a pull request. */
  manifest: string;
  /** Exact scan baseline. Machine-generated; `check` diffs against it. */
  surface: string;
  classification: string;
  riskAssessment: string;
  complianceMatrix: string;
  modelCardsDir: string;
  auditLog: string;
}

export function outputPaths(root: string, dir = 'ballast'): OutputPaths {
  const base = path.join(root, dir);
  return {
    dir: base,
    manifest: path.join(base, 'manifest.yaml'),
    surface: path.join(base, 'surface.json'),
    classification: path.join(base, 'classification.yaml'),
    riskAssessment: path.join(base, 'risk-assessment.md'),
    complianceMatrix: path.join(base, 'compliance-matrix.md'),
    modelCardsDir: path.join(base, 'model-cards'),
    auditLog: path.join(base, 'audit-log.jsonl'),
  };
}
