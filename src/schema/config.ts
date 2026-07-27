import { z } from 'zod';
import { SystemContext } from './manifest.js';

/**
 * A user-supplied SDK definition. The registry ships with the SDKs we know
 * about; every team has one we do not, and nobody should have to fork a tool to
 * teach it about their internal inference client.
 */
export const CustomSdk = z.object({
  id: z.string(),
  vendor: z.string(),
  packages: z
    .object({
      npm: z.array(z.string()).default([]),
      pypi: z.array(z.string()).default([]),
    })
    .default({ npm: [], pypi: [] }),
  importPatterns: z
    .array(z.object({ lang: z.enum(['js', 'py']), pattern: z.string() }))
    .default([]),
  envVarPatterns: z.array(z.string()).default([]),
  capabilities: z.array(z.string()).default([]),
});
export type CustomSdk = z.infer<typeof CustomSdk>;

export const CustomModelPattern = z.object({
  pattern: z.string(),
  vendor: z.string(),
  family: z.string(),
});
export type CustomModelPattern = z.infer<typeof CustomModelPattern>;

/**
 * Suppressions are explicit config entries rather than magic source comments.
 * Silencing a governance finding should require an edit to a reviewed file, not
 * a comment someone can drop into a pull request unnoticed.
 */
export const Suppression = z.object({
  /** Finding id, or a `detector:file` glob. */
  match: z.string(),
  reason: z.string(),
});
export type Suppression = z.infer<typeof Suppression>;

export const BallastConfig = z.object({
  schemaVersion: z.literal('1'),
  system: SystemContext.partial().optional(),
  scan: z
    .object({
      include: z.array(z.string()).default([]),
      exclude: z.array(z.string()).default([]),
      maxFileSizeKb: z.number().int().positive().default(512),
      followSymlinks: z.boolean().default(false),
    })
    .default({ include: [], exclude: [], maxFileSizeKb: 512, followSymlinks: false }),
  customSdks: z.array(CustomSdk).default([]),
  customModelPatterns: z.array(CustomModelPattern).default([]),
  suppressions: z.array(Suppression).default([]),
  agents: z
    .object({
      /** Model ids churn; pinning this in config keeps old runs reproducible. */
      model: z.string().default('claude-sonnet-5'),
      maxTokenBudget: z.number().int().positive().default(400_000),
      maxSurveyorTurns: z.number().int().positive().default(12),
      maxCriticIterations: z.number().int().positive().default(2),
    })
    .default({
      model: 'claude-sonnet-5',
      maxTokenBudget: 400_000,
      maxSurveyorTurns: 12,
      maxCriticIterations: 2,
    }),
  output: z
    .object({
      dir: z.string().default('ballast'),
    })
    .default({ dir: 'ballast' }),
});
export type BallastConfig = z.infer<typeof BallastConfig>;

export const DEFAULT_CONFIG: BallastConfig = BallastConfig.parse({ schemaVersion: '1' });
