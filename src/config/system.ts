import { SystemContext } from '../schema/manifest.js';

/**
 * A questionnaire may be half-answered — someone edits `ballast.config.yaml` by
 * hand and forgets a field. That is fine for `scan`, which only inventories
 * code, and not fine for `classify`, whose entire output depends on these
 * answers being present.
 *
 * Rather than each command inventing its own notion of "complete enough", both
 * ask here and get either a fully valid context or the list of what is missing.
 */
export type SystemContextResult =
  | { ok: true; system: SystemContext }
  | { ok: false; missing: string[] };

export function resolveSystemContext(candidate: unknown): SystemContextResult {
  const parsed = SystemContext.safeParse(candidate);
  if (parsed.success) return { ok: true, system: parsed.data };

  return {
    ok: false,
    missing: [...new Set(parsed.error.issues.map((issue) => issue.path.join('.') || '(root)'))],
  };
}
