import { z } from 'zod';

export const AgentRole = z.enum(['surveyor', 'pilot', 'drafter', 'examiner']);
export type AgentRole = z.infer<typeof AgentRole>;

export const AuditEvent = z.enum([
  'pipeline-start',
  'pipeline-end',
  'model-call',
  'tool-call',
  'validation-retry',
  'critic-verdict',
  'human-confirmation',
  'error',
]);
export type AuditEvent = z.infer<typeof AuditEvent>;

/**
 * One line of `ballast/audit-log.jsonl`.
 *
 * Ballast tells other teams to keep records of what their AI systems did. It
 * would be indefensible not to keep its own. Every model call, tool call,
 * schema-validation retry and human sign-off lands here, with the model version
 * and token counts, so a run can be reconstructed and questioned after the fact.
 */
export const AuditLogEntry = z.object({
  ts: z.string(),
  sessionId: z.string(),
  seq: z.number().int().nonnegative(),
  event: AuditEvent,
  role: AgentRole.optional(),
  model: z.string().optional(),
  /** Hash of the canonicalized request, not the request itself: logs stay small
   *  and free of prompt content that may embed customer source code. */
  requestHash: z.string().optional(),
  promptVersion: z.string().optional(),
  inputTokens: z.number().int().nonnegative().optional(),
  outputTokens: z.number().int().nonnegative().optional(),
  stopReason: z.string().optional(),
  latencyMs: z.number().nonnegative().optional(),
  /** Which side of the transport seam served this call. */
  transport: z.enum(['live', 'record', 'replay']).optional(),
  detail: z.record(z.string(), z.unknown()).optional(),
});
export type AuditLogEntry = z.infer<typeof AuditLogEntry>;
