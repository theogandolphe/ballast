import { z } from 'zod';
import { Confidence } from './surface.js';

/**
 * Answers to the `ballast init` questionnaire. The scanner can see which model
 * a repo calls; it cannot see who the system is for or what it decides. That
 * context is the difference between "minimal risk" and "Annex III high-risk",
 * so it must come from a human.
 */
export const SystemContext = z.object({
  name: z.string(),
  /** One paragraph: what the system does, in plain language. */
  purpose: z.string(),
  owner: z.string(),
  /** e.g. "hiring", "credit", "healthcare", "developer tooling". */
  domain: z.string(),
  /** Who is on the receiving end of the system's outputs. */
  affectedPersons: z.string(),
  /** Does output influence a decision about a person? The Annex III hinge. */
  decisionImpact: z.enum(['none', 'assists-human', 'automated-decision']),
  jurisdictions: z.array(z.string()),
  /** Whether end users interact with the system directly (Art. 50 hinge). */
  userFacing: z.boolean(),
  deploymentStage: z.enum(['prototype', 'internal', 'production']),
});
export type SystemContext = z.infer<typeof SystemContext>;

export const ManifestModel = z.object({
  id: z.string(),
  vendor: z.string().optional(),
  family: z.string().optional(),
  /** Where in the repo this model is referenced. */
  locations: z.array(z.string()),
  confidence: Confidence,
});
export type ManifestModel = z.infer<typeof ManifestModel>;

export const ManifestDependency = z.object({
  /** Known-SDK registry id. */
  sdk: z.string(),
  vendor: z.string(),
  packageName: z.string(),
  ecosystem: z.enum(['npm', 'pypi']),
  version: z.string().optional(),
  capabilities: z.array(z.string()),
});
export type ManifestDependency = z.infer<typeof ManifestDependency>;

export const ManifestArtifactRef = z.object({
  path: z.string(),
  confidence: Confidence,
});
export type ManifestArtifactRef = z.infer<typeof ManifestArtifactRef>;

/**
 * The AI Manifest: a ship's manifest for the AI cargo in a codebase.
 *
 * Committed to the repo at `ballast/manifest.yaml`. It is both documentation
 * and the baseline that `ballast check` diffs against — which is what stops it
 * from going stale the way hand-written compliance docs always do.
 */
export const AIManifest = z.object({
  schemaVersion: z.literal('1'),
  ballastVersion: z.string(),
  system: SystemContext,
  components: z.object({
    models: z.array(ManifestModel),
    dependencies: z.array(ManifestDependency),
    prompts: z.array(ManifestArtifactRef),
    tools: z.array(ManifestArtifactRef),
    credentials: z.array(z.object({ envVar: z.string(), sdk: z.string().optional() })),
  }),
  /** The scan hash this manifest describes. Drift = hash mismatch. */
  surfaceHash: z.string(),
  classification: z
    .object({
      file: z.string(),
      status: z.enum(['proposed', 'confirmed', 'rejected']),
      tier: z.string().optional(),
    })
    .optional(),
  provenance: z.object({
    scannedAt: z.string(),
    commit: z.string().optional(),
    sessionId: z.string().optional(),
  }),
});
export type AIManifest = z.infer<typeof AIManifest>;
