import { z } from 'zod';

export const Framework = z.enum(['eu-ai-act', 'nist-ai-rmf']);
export type Framework = z.infer<typeof Framework>;

/**
 * A pointer into the bundled knowledge base — never free text invented by a model.
 *
 * The classification agent receives `ref` as a closed enum built from
 * `src/knowledge`, so it is structurally incapable of citing an article that
 * does not exist. This is the difference between a compliance tool and a
 * plausible-sounding liability.
 */
export const Citation = z.object({
  framework: Framework,
  /** Stable knowledge-base id, e.g. `eu-ai-act:art-50-1` or `nist:GOVERN-1.1`. */
  ref: z.string(),
  /** Human label for display, e.g. "AI Act Art. 50(1)". */
  label: z.string(),
  /** Why this provision is being cited here. Written by the agent. */
  relevance: z.string(),
});
export type Citation = z.infer<typeof Citation>;

export const RiskTier = z.enum(['prohibited', 'high-risk', 'limited', 'minimal']);
export type RiskTier = z.infer<typeof RiskTier>;

export const ClassificationStatus = z.enum(['proposed', 'confirmed', 'rejected']);
export type ClassificationStatus = z.infer<typeof ClassificationStatus>;

export const GpaiAssessment = z.object({
  /** True when the system places a general-purpose AI model on the market. */
  applies: z.boolean(),
  /** Systemic-risk tier under the AI Act's GPAI chapter. */
  systemic: z.boolean().default(false),
  rationale: z.string(),
});
export type GpaiAssessment = z.infer<typeof GpaiAssessment>;

export const RoleAssessment = z.object({
  /** The AI Act assigns obligations by role, not just by risk tier. */
  role: z.enum(['provider', 'deployer', 'importer', 'distributor', 'unclear']),
  rationale: z.string(),
});
export type RoleAssessment = z.infer<typeof RoleAssessment>;

export const EuAiActAssessment = z.object({
  tier: RiskTier,
  /** Annex III category id when the tier is high-risk, e.g. `annex-iii-4a`. */
  annexIiiCategory: z.string().optional(),
  rationale: z.string(),
  citations: z.array(Citation).min(1),
  gpai: GpaiAssessment,
  actorRole: RoleAssessment,
});
export type EuAiActAssessment = z.infer<typeof EuAiActAssessment>;

export const NistMapping = z.object({
  /** NIST AI RMF core function. */
  function: z.enum(['govern', 'map', 'measure', 'manage']),
  /** Subcategory id, e.g. `GOVERN-1.1`. */
  ref: z.string(),
  label: z.string(),
  /** What this system should do to satisfy the subcategory. */
  guidance: z.string(),
});
export type NistMapping = z.infer<typeof NistMapping>;

export const NamedEvidence = z.object({
  kind: z.enum(['finding', 'config', 'artifact']),
  /** Finding id, config question id, or artifact path. */
  ref: z.string(),
});
export type NamedEvidence = z.infer<typeof NamedEvidence>;

/**
 * The Pilot's proposed reading of the system, pending human confirmation.
 *
 * Nothing downstream may treat this as settled until `status` is `confirmed`
 * and `confirmation` is populated. That gate is deliberate: a machine may
 * propose a legal classification, but a person accepts it.
 */
export const RiskClassification = z.object({
  schemaVersion: z.literal('1'),
  status: ClassificationStatus,
  /** Hash of the surface this classification was derived from. */
  surfaceHash: z.string(),
  euAiAct: EuAiActAssessment,
  nist: z.array(NistMapping),
  /** Facts the agent had to assume because the repo could not tell it. */
  assumptions: z.array(z.string()),
  /** Questions a human must answer before this is trustworthy. */
  openQuestions: z.array(z.string()),
  /** Findings and config answers that drove the conclusion. */
  evidence: z.array(NamedEvidence),
  confirmation: z
    .object({
      by: z.string(),
      at: z.string(),
      note: z.string().optional(),
    })
    .optional(),
  provenance: z
    .object({
      sessionId: z.string(),
      model: z.string(),
      generatedAt: z.string(),
    })
    .optional(),
});
export type RiskClassification = z.infer<typeof RiskClassification>;
