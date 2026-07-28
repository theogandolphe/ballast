import { randomUUID } from 'node:crypto';
import type { FileHandle } from 'node:fs/promises';
import { mkdir, open } from 'node:fs/promises';
import path from 'node:path';
import { type AgentRole, AuditLogEntry } from '../../schema/index.js';
import type { TransportKind } from './transport.js';

/**
 * The run's own paper trail: `<outputDir>/audit-log.jsonl`.
 *
 * The log records that a call happened, to which model, at what token cost, and
 * against which request hash. It never records the prompt or the response.
 * That is a deliberate limit, not an oversight: this file is written into the
 * customer's repository and is expected to be committed, and Ballast's prompts
 * quote the source code it just scanned. A log that embedded them would turn
 * every `ballast scan` into a slow leak of proprietary code into git history,
 * and into any CI artifact store the repository is mirrored to. Hashes let a
 * reviewer prove two runs asked the same question; they do not let a reader
 * reconstruct the question.
 */

export interface AuditLoggerOptions {
  outputDir: string;
  /** Supplied only by tests, which need a stable id to assert on. */
  sessionId?: string;
  now?: () => Date;
}

export class AuditLogger {
  private seq = 0;
  private tail: Promise<unknown> = Promise.resolve();

  private constructor(
    private readonly handle: FileHandle,
    readonly file: string,
    readonly sessionId: string,
    private readonly now: () => Date,
  ) {}

  static async open(options: AuditLoggerOptions): Promise<AuditLogger> {
    await mkdir(options.outputDir, { recursive: true });
    const file = path.join(options.outputDir, 'audit-log.jsonl');
    return new AuditLogger(
      await open(file, 'a'),
      file,
      options.sessionId ?? randomUUID(),
      options.now ?? (() => new Date()),
    );
  }

  /**
   * The audit log is written into the repository and meant to be committed, so
   * `repoPath` is recorded relative and never as the absolute path it was
   * invoked with. An absolute path bakes the author's home directory and
   * username into a public file and tells a reader nothing the checkout does
   * not already say. `surface.json` had the same defect.
   */
  start(detail?: { command?: string; repoPath?: string }): Promise<void> {
    return this.write({ event: 'pipeline-start', detail });
  }

  end(detail: { outcome: 'ok' | 'failed'; durationMs: number }): Promise<void> {
    return this.write({ event: 'pipeline-end', detail });
  }

  logModelCall(entry: {
    role: AgentRole;
    model: string;
    promptVersion: string;
    requestHash: string;
    inputTokens: number;
    outputTokens: number;
    stopReason: string | null;
    latencyMs: number;
    transport: TransportKind;
  }): Promise<void> {
    return this.write({
      event: 'model-call',
      role: entry.role,
      model: entry.model,
      promptVersion: entry.promptVersion,
      requestHash: entry.requestHash,
      inputTokens: entry.inputTokens,
      outputTokens: entry.outputTokens,
      stopReason: entry.stopReason ?? undefined,
      latencyMs: entry.latencyMs,
      transport: entry.transport,
    });
  }

  logToolCall(entry: {
    role: AgentRole;
    tool: string;
    ok: boolean;
    latencyMs: number;
  }): Promise<void> {
    return this.write({
      event: 'tool-call',
      role: entry.role,
      latencyMs: entry.latencyMs,
      detail: { tool: entry.tool, ok: entry.ok },
    });
  }

  /**
   * `payloadHash` is the hash of the payload the model sent, not the payload.
   * It is enough to tell two identical failures apart from two different ones,
   * which is what anyone reading this line actually needs.
   */
  logValidationRetry(entry: {
    role: AgentRole;
    promptVersion: string;
    requestHash: string;
    schemaName: string;
    attempt: number;
    issueCount: number;
    payloadHash: string;
  }): Promise<void> {
    return this.write({
      event: 'validation-retry',
      role: entry.role,
      promptVersion: entry.promptVersion,
      requestHash: entry.requestHash,
      detail: {
        schemaName: entry.schemaName,
        attempt: entry.attempt,
        issueCount: entry.issueCount,
        payloadHash: entry.payloadHash,
      },
    });
  }

  logCriticVerdict(entry: {
    verdict: 'approve' | 'revise';
    blockingIssues: number;
    advisoryIssues: number;
    iteration?: number;
  }): Promise<void> {
    return this.write({
      event: 'critic-verdict',
      role: 'examiner',
      detail: {
        verdict: entry.verdict,
        blockingIssues: entry.blockingIssues,
        advisoryIssues: entry.advisoryIssues,
        iteration: entry.iteration,
      },
    });
  }

  logHumanConfirmation(entry: { action: string; approved: boolean }): Promise<void> {
    return this.write({
      event: 'human-confirmation',
      detail: { action: entry.action, approved: entry.approved },
    });
  }

  /**
   * `message` must be Ballast's own error text. Runtime errors are written so
   * that they carry a code and a summary and keep model output in fields the
   * logger never sees — see `SchemaValidationError`.
   */
  logError(entry: { role?: AgentRole; code: string; message: string }): Promise<void> {
    return this.write({
      event: 'error',
      role: entry.role,
      detail: { code: entry.code, message: entry.message },
    });
  }

  async close(): Promise<void> {
    await this.tail;
    await this.handle.datasync();
    await this.handle.close();
  }

  /**
   * Writes are chained rather than fired in parallel so that `seq` matches the
   * order of the lines on disk. Two agents running concurrently would otherwise
   * produce a log whose sequence numbers do not read top to bottom.
   */
  private write(fields: Omit<AuditLogEntry, 'ts' | 'sessionId' | 'seq'>): Promise<void> {
    const entry = AuditLogEntry.parse({
      ts: this.now().toISOString(),
      sessionId: this.sessionId,
      seq: this.seq++,
      ...fields,
    });
    const next = this.tail.then(() => this.handle.write(`${JSON.stringify(entry)}\n`));
    this.tail = next.catch(() => undefined);
    return next.then(() => undefined);
  }
}
