import { z } from 'zod';
import { Citation, NamedEvidence } from './classification.js';

export const Applicability = z.enum(['applies', 'not-applicable', 'unclear']);
export type Applicability = z.infer<typeof Applicability>;

/**
 * `unknown` is a first-class value here, not a failure state: it is the honest
 * answer for an obligation whose evidence lives outside the repository, and it
 * is the default, so nothing reaches `met` without something to point at.
 */
export const ObligationStatus = z.enum(['met', 'partial', 'missing', 'unknown']);
export type ObligationStatus = z.infer<typeof ObligationStatus>;

export const ComplianceMatrixEntry = z.object({
  /** Knowledge-base obligation id. */
  obligationId: z.string(),
  citation: Citation,
  description: z.string(),
  applicability: Applicability,
  status: ObligationStatus,
  /** What in the repo supports the stated status. Empty is a red flag, by design. */
  evidence: z.array(NamedEvidence),
  /** Concrete next step when status is not `met`. */
  recommendation: z.string().optional(),
  /** Date the obligation becomes enforceable, carried from the knowledge base. */
  applicableFrom: z.string().optional(),
  notes: z.string().optional(),
});
export type ComplianceMatrixEntry = z.infer<typeof ComplianceMatrixEntry>;

export const ComplianceMatrix = z.object({
  schemaVersion: z.literal('1'),
  surfaceHash: z.string(),
  /** The knowledge base revision used, so old matrices stay interpretable. */
  knowledgeBaseVersion: z.string(),
  entries: z.array(ComplianceMatrixEntry),
  summary: z.object({
    applicable: z.number().int().nonnegative(),
    met: z.number().int().nonnegative(),
    partial: z.number().int().nonnegative(),
    missing: z.number().int().nonnegative(),
    unknown: z.number().int().nonnegative(),
  }),
  generatedAt: z.string(),
});
export type ComplianceMatrix = z.infer<typeof ComplianceMatrix>;
