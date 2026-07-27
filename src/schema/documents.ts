import { z } from 'zod';
import { Citation, NamedEvidence } from './classification.js';

/**
 * Every substantive claim an agent writes must point at something real: a
 * finding from the scan, an answer from the questionnaire, or a provision in
 * the knowledge base.
 *
 * This is the schema-level expression of the project's central discipline. A
 * governance document whose sentences cannot be traced back to evidence is
 * worse than no document, because it launders a guess into a record. The
 * Examiner agent's entire job is to check that these references hold up.
 */
export const Claim = z.object({
  text: z.string(),
  evidence: z.array(NamedEvidence).min(1),
});
export type Claim = z.infer<typeof Claim>;

export const DocumentSection = z.object({
  heading: z.string(),
  /** Narrative prose. Kept separate from claims so the Examiner can be strict
   *  about the latter without policing the connective tissue. */
  body: z.string(),
  claims: z.array(Claim).default([]),
});
export type DocumentSection = z.infer<typeof DocumentSection>;

export const ModelCard = z.object({
  modelId: z.string(),
  vendor: z.string().optional(),
  /** How this repository uses the model — not what the vendor says it does. */
  intendedUse: z.string(),
  outOfScopeUse: z.string(),
  inputs: z.string(),
  outputs: z.string(),
  /** Where it is invoked, from the scan. */
  locations: z.array(z.string()),
  limitations: z.array(z.string()),
  risks: z.array(z.string()),
  humanOversight: z.string(),
  sections: z.array(DocumentSection).default([]),
});
export type ModelCard = z.infer<typeof ModelCard>;

export const IdentifiedRisk = z.object({
  id: z.string(),
  title: z.string(),
  /** AI Act Art. 9 asks about risks to health, safety and fundamental rights. */
  category: z.enum([
    'fundamental-rights',
    'health-safety',
    'discrimination',
    'transparency',
    'security',
    'data-governance',
    'reliability',
  ]),
  description: z.string(),
  likelihood: z.enum(['low', 'medium', 'high']),
  impact: z.enum(['low', 'medium', 'high']),
  affectedPersons: z.string(),
  mitigations: z.array(z.string()),
  residual: z.enum(['low', 'medium', 'high']),
  citations: z.array(Citation).default([]),
  evidence: z.array(NamedEvidence).default([]),
});
export type IdentifiedRisk = z.infer<typeof IdentifiedRisk>;

export const RiskAssessment = z.object({
  schemaVersion: z.literal('1'),
  systemName: z.string(),
  summary: z.string(),
  risks: z.array(IdentifiedRisk),
  /** What the assessment could not establish. Never silently omitted. */
  openQuestions: z.array(z.string()).default([]),
  methodology: z.string(),
  generatedAt: z.string(),
});
export type RiskAssessment = z.infer<typeof RiskAssessment>;

/** The Examiner's verdict on a draft. */
export const ExaminerReport = z.object({
  verdict: z.enum(['approve', 'revise']),
  issues: z
    .array(
      z.object({
        location: z.string(),
        claim: z.string(),
        problem: z.string(),
        severity: z.enum(['blocking', 'advisory']),
      }),
    )
    .default([]),
  note: z.string().optional(),
});
export type ExaminerReport = z.infer<typeof ExaminerReport>;
