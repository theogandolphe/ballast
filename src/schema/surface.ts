import { z } from 'zod';

/**
 * How much we trust a finding. Detection ranges from reading an exact package
 * name out of a dependency manifest (high) to guessing that a long string
 * literal is a prompt (low). Every finding carries its tier so that downstream
 * consumers — and the classification agents — can weight evidence honestly.
 */
export const Confidence = z.enum(['high', 'medium', 'low']);
export type Confidence = z.infer<typeof Confidence>;

export const FindingCategory = z.enum([
  'sdk-dependency',
  'import',
  'model-id',
  'env-var',
  'prompt',
  'tool-definition',
]);
export type FindingCategory = z.infer<typeof FindingCategory>;

export const ModelRef = z.object({
  id: z.string(),
  vendor: z.string().optional(),
  family: z.string().optional(),
});
export type ModelRef = z.infer<typeof ModelRef>;

/**
 * One piece of observed evidence about a repository's AI surface.
 *
 * `id` is a content hash rather than a counter: two scans of the same tree
 * produce identical ids, which is what lets `ballast check` diff surfaces
 * across commits and machines.
 */
export const Finding = z.object({
  id: z.string(),
  detector: z.string(),
  category: FindingCategory,
  /** Always repo-relative, POSIX separators. Absolute paths would break diffing. */
  file: z.string(),
  line: z.number().int().positive().optional(),
  /** The matched source text, trimmed and truncated. Human-readable proof. */
  evidence: z.string(),
  /** Identifier from the known-SDK registry, when the finding maps to one. */
  sdk: z.string().optional(),
  model: ModelRef.optional(),
  confidence: Confidence,
  /** Free-form detector notes, e.g. which dependency file declared a package. */
  note: z.string().optional(),
});
export type Finding = z.infer<typeof Finding>;

export const RepoInfo = z.object({
  root: z.string(),
  commit: z.string().optional(),
  branch: z.string().optional(),
});
export type RepoInfo = z.infer<typeof RepoInfo>;

/**
 * The raw output of a scan: everything Ballast can see without running the code.
 *
 * `surfaceHash` is the anchor for drift detection — it covers the findings and
 * nothing else, so re-scanning an unchanged tree on a different day, machine,
 * or Ballast version yields the same hash.
 */
export const AISurface = z.object({
  ballastVersion: z.string(),
  repo: RepoInfo,
  findings: z.array(Finding),
  surfaceHash: z.string(),
  /** Files the scanner skipped and why — keeps coverage claims honest. */
  skipped: z.array(z.object({ path: z.string(), reason: z.string() })).default([]),
  stats: z
    .object({
      filesScanned: z.number().int().nonnegative(),
      durationMs: z.number().nonnegative(),
    })
    .optional(),
});
export type AISurface = z.infer<typeof AISurface>;
