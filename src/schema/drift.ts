import { z } from 'zod';
import { Finding } from './surface.js';

export const DriftSeverity = z.enum(['material', 'informational']);
export type DriftSeverity = z.infer<typeof DriftSeverity>;

export const DriftChange = z.object({
  kind: z.enum(['added', 'removed', 'changed']),
  finding: Finding,
  /** Material changes touch models, SDKs or tool definitions — the things that
   *  alter what a system is. Informational changes are noise like a moved file. */
  severity: DriftSeverity,
  explanation: z.string(),
});
export type DriftChange = z.infer<typeof DriftChange>;

/**
 * The output of `ballast check`. Deterministic, offline, and free — no model is
 * involved. That is the whole point: the check that runs on every pull request
 * has to cost nothing and never flake.
 */
export const DriftReport = z.object({
  baselineHash: z.string(),
  currentHash: z.string(),
  verdict: z.enum(['clean', 'drift']),
  changes: z.array(DriftChange),
  /** Set when the manifest exists but predates the current classification. */
  classificationStale: z.boolean().default(false),
  checkedAt: z.string(),
});
export type DriftReport = z.infer<typeof DriftReport>;
