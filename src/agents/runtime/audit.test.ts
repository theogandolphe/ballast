import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { AuditLogEntry } from '../../schema/index.js';
import { AuditLogger } from './audit.js';
import { callStructured } from './structured.js';
import { computeRequestHash, type ModelTransport, type NormalizedResponse } from './transport.js';

let scratch: string[] = [];

afterEach(async () => {
  await Promise.all(scratch.map((dir) => rm(dir, { recursive: true, force: true })));
  scratch = [];
});

async function openLogger(
  options: { sessionId?: string; now?: () => Date } = {},
): Promise<AuditLogger> {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'ballast-audit-'));
  scratch.push(dir);
  // A nested directory the caller has not created: `ballast/` is made on demand.
  return AuditLogger.open({ outputDir: path.join(dir, 'ballast'), ...options });
}

async function lines(logger: AuditLogger): Promise<string[]> {
  await logger.close();
  const raw = await readFile(logger.file, 'utf8');
  expect(raw.endsWith('\n')).toBe(true);
  return raw.split('\n').filter((line) => line !== '');
}

async function entries(logger: AuditLogger): Promise<AuditLogEntry[]> {
  return (await lines(logger)).map((line) => AuditLogEntry.parse(JSON.parse(line)));
}

describe('AuditLogger', () => {
  it('writes JSONL whose every line round-trips through the published schema', async () => {
    const logger = await openLogger({
      sessionId: 'sess-1',
      now: () => new Date('2026-07-01T00:00:00.000Z'),
    });

    await logger.start({ command: 'ballast classify', repoPath: '.' });
    await logger.logModelCall({
      role: 'surveyor',
      model: 'claude-sonnet-5-20260101',
      promptVersion: 'surveyor@1',
      requestHash: 'abc123',
      inputTokens: 812,
      outputTokens: 64,
      stopReason: 'tool_use',
      latencyMs: 4210,
      transport: 'replay',
    });

    expect(path.basename(logger.file)).toBe('audit-log.jsonl');
    for (const line of await lines(logger)) {
      expect(() => AuditLogEntry.parse(JSON.parse(line))).not.toThrow();
      expect(line).not.toContain('\n');
    }
  });

  it('numbers entries monotonically when writes are fired concurrently', async () => {
    // Two agents running in parallel must not produce a log whose sequence
    // numbers disagree with the order of the lines on disk; a reader who cannot
    // trust the order cannot reconstruct the run.
    const logger = await openLogger();
    const tools = Array.from({ length: 40 }, (_, i) => `tool-${i}`);

    await Promise.all(
      tools.map((tool) => logger.logToolCall({ role: 'surveyor', tool, ok: true, latencyMs: 1 })),
    );

    const written = await entries(logger);
    expect(written.map((entry) => entry.seq)).toEqual(tools.map((_, i) => i));
    expect(written.map((entry) => entry.detail?.tool)).toEqual(tools);
  });

  it('never writes prompt or response content', async () => {
    // The README promises this file is safe to commit. Ballast's prompts quote
    // the source code it just scanned, so a log that echoed them would turn
    // every scan into a slow leak of proprietary code into git history.
    const secret = 'RIPCORD-9f2b-customer-source-do-not-log';
    const logger = await openLogger({ sessionId: 'sess-2' });
    const response: NormalizedResponse = {
      content: [
        {
          type: 'tool_use',
          id: 'toolu_1',
          name: 'submit_result',
          caller: { type: 'direct' },
          input: { evidence: secret },
        },
      ],
      stopReason: 'tool_use',
      usage: { inputTokens: 900, outputTokens: 120 },
      model: 'claude-sonnet-5',
    };
    const transport: ModelTransport = {
      kind: 'replay',
      requestHash: (req) => computeRequestHash(req, '/repo'),
      complete: async () => response,
    };

    await expect(
      callStructured(transport, logger, {
        role: 'surveyor',
        promptVersion: 'surveyor@1',
        model: 'claude-sonnet-5',
        system: `You are the Surveyor. The repository contains ${secret}.`,
        messages: [{ role: 'user', content: `Explain this line: ${secret}` }],
        schema: z.object({ verdict: z.literal('approve') }),
        schemaName: 'surveyor_report',
        maxRetries: 1,
      }),
    ).rejects.toThrow();

    const raw = await readFile(logger.file, 'utf8');
    await logger.close();

    expect(raw).not.toContain(secret);
    expect(raw).not.toContain('RIPCORD');
    // Not vacuous: the calls really were logged, hashes and all.
    expect(raw).toContain('"event":"validation-retry"');
    expect(raw).toContain('"requestHash"');
    expect(raw.split('\n').filter((line) => line !== '')).toHaveLength(4);
  });

  it('keeps one session id for the run and takes an injected one', async () => {
    const injected = await openLogger({ sessionId: 'sess-fixed' });
    await injected.logHumanConfirmation({ action: 'write artifacts', approved: true });
    await injected.logHumanConfirmation({ action: 'overwrite manifest', approved: false });

    expect(injected.sessionId).toBe('sess-fixed');
    expect((await entries(injected)).map((entry) => entry.sessionId)).toEqual([
      'sess-fixed',
      'sess-fixed',
    ]);

    const generated = await openLogger();
    await generated.start();
    expect(generated.sessionId).toMatch(/^[0-9a-f-]{36}$/);
    expect((await entries(generated))[0]?.sessionId).toBe(generated.sessionId);
  });

  it('records every event kind the pipeline can produce', async () => {
    const logger = await openLogger({
      sessionId: 'sess-3',
      now: () => new Date('2026-07-01T10:00:00.000Z'),
    });

    await logger.start({ command: 'ballast generate' });
    await logger.logModelCall({
      role: 'drafter',
      model: 'claude-sonnet-5',
      promptVersion: 'drafter@1',
      requestHash: 'hash-1',
      inputTokens: 10,
      outputTokens: 2,
      stopReason: null,
      latencyMs: 12,
      transport: 'record',
    });
    await logger.logToolCall({ role: 'surveyor', tool: 'grep', ok: false, latencyMs: 3 });
    await logger.logValidationRetry({
      role: 'examiner',
      promptVersion: 'examiner@1',
      requestHash: 'hash-2',
      schemaName: 'examiner_report',
      attempt: 1,
      issueCount: 2,
      payloadHash: 'deadbeefdeadbeef',
    });
    await logger.logCriticVerdict({ verdict: 'revise', blockingIssues: 1, advisoryIssues: 4 });
    await logger.logHumanConfirmation({ action: 'write artifacts', approved: true });
    await logger.logError({ role: 'pilot', code: 'budget-exceeded', message: 'over the cap' });
    await logger.end({ outcome: 'failed', durationMs: 9000 });

    const written = await entries(logger);
    expect(written.map((entry) => entry.event)).toEqual([
      'pipeline-start',
      'model-call',
      'tool-call',
      'validation-retry',
      'critic-verdict',
      'human-confirmation',
      'error',
      'pipeline-end',
    ]);
    expect(written.every((entry) => entry.ts === '2026-07-01T10:00:00.000Z')).toBe(true);

    expect(written[1]).toMatchObject({ model: 'claude-sonnet-5', transport: 'record' });
    // A null stop reason is an absent field, not the string "null".
    expect(written[1]?.stopReason).toBeUndefined();
    expect(written[2]?.detail).toEqual({ tool: 'grep', ok: false });
    expect(written[3]?.detail).toMatchObject({ payloadHash: 'deadbeefdeadbeef', issueCount: 2 });
    // The verdict is always the Examiner's, so the role is not the caller's to get wrong.
    expect(written[4]?.role).toBe('examiner');
    expect(written[5]?.role).toBeUndefined();
    expect(written[6]?.detail).toEqual({ code: 'budget-exceeded', message: 'over the cap' });
    expect(written[7]?.detail).toEqual({ outcome: 'failed', durationMs: 9000 });
  });
});

describe('the committed audit log', () => {
  it('never records an absolute path', async () => {
    // The log is written into the repository and cited by the landing page as
    // the source of its retry count, so it gets committed. An absolute path
    // would put the author's home directory in a public file — the same defect
    // surface.json shipped with once.
    const dir = await mkdtemp(path.join(os.tmpdir(), 'ballast-audit-abs-'));
    const logger = await AuditLogger.open({ outputDir: dir, sessionId: 's' });
    await logger.start({ command: 'classify', repoPath: '.' });
    await logger.close();

    const raw = await readFile(path.join(dir, 'audit-log.jsonl'), 'utf8');
    expect(raw).not.toContain(os.homedir());
    expect(raw).toContain('"repoPath":"."');

    await rm(dir, { recursive: true, force: true });
  });
});
