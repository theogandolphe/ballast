import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type Anthropic from '@anthropic-ai/sdk';
import { afterEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { ExaminerReport } from '../../schema/documents.js';
import { AuditLogEntry } from '../../schema/index.js';
import { SurveyorReport } from '../roles/surveyor.js';
import { AuditLogger } from './audit.js';
import { SchemaValidationError } from './errors.js';
import {
  assertToolSchemaCompatible,
  type CallStructuredOptions,
  callStructured,
  SUBMIT_TOOL_NAME,
  toToolInputSchema,
} from './structured.js';
import {
  computeRequestHash,
  type ModelTransport,
  type NormalizedRequest,
  type NormalizedResponse,
} from './transport.js';

const Verdict = z.object({
  verdict: z.enum(['approve', 'revise']),
  blockingIssues: z.number().int().nonnegative(),
  note: z.string().optional(),
});

let scratch: string[] = [];

afterEach(async () => {
  await Promise.all(scratch.map((dir) => rm(dir, { recursive: true, force: true })));
  scratch = [];
});

async function auditLogger(): Promise<AuditLogger> {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'ballast-structured-'));
  scratch.push(dir);
  return AuditLogger.open({ outputDir: dir, sessionId: 'test-session' });
}

async function auditEntries(logger: AuditLogger): Promise<AuditLogEntry[]> {
  await logger.close();
  const raw = await readFile(logger.file, 'utf8');
  return raw
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => AuditLogEntry.parse(JSON.parse(line)));
}

interface StubTransport extends ModelTransport {
  /**
   * One snapshot per attempt. `callStructured` appends the repair turns to the
   * array it hands the transport, so holding the request itself would show every
   * attempt the final state of the conversation.
   */
  readonly requests: NormalizedRequest[];
}

function stubTransport(responses: NormalizedResponse[]): StubTransport {
  const requests: NormalizedRequest[] = [];
  let calls = 0;
  return {
    kind: 'replay',
    requests,
    requestHash: (req) => computeRequestHash(req, '/repo'),
    complete: async (req) => {
      requests.push({ ...req, messages: [...req.messages] });
      const next = responses[calls];
      calls += 1;
      if (next === undefined) throw new Error(`stub transport has no response for call ${calls}`);
      return next;
    },
  };
}

function submits(input: unknown, overrides: Partial<NormalizedResponse> = {}): NormalizedResponse {
  return {
    content: [
      {
        type: 'tool_use',
        id: 'toolu_1',
        name: SUBMIT_TOOL_NAME,
        caller: { type: 'direct' },
        input,
      },
    ],
    stopReason: 'tool_use',
    usage: { inputTokens: 500, outputTokens: 40 },
    model: 'claude-sonnet-5',
    ...overrides,
  };
}

function options<T>(
  schema: z.ZodType<T>,
  overrides: Partial<CallStructuredOptions<T>> = {},
): CallStructuredOptions<T> {
  return {
    role: 'examiner',
    promptVersion: 'examiner@1',
    model: 'claude-sonnet-5',
    system: 'You are the Examiner.',
    messages: [{ role: 'user', content: 'Review the draft.' }],
    schema,
    schemaName: 'examiner_report',
    ...overrides,
  };
}

describe('callStructured', () => {
  it('returns the typed value from a submit_result payload', async () => {
    const transport = stubTransport([submits({ verdict: 'approve', blockingIssues: 0 })]);
    const audit = await auditLogger();

    const { value, usage } = await callStructured(transport, audit, options(Verdict));

    expect(value).toEqual({ verdict: 'approve', blockingIssues: 0 });
    expect(usage).toEqual({ inputTokens: 500, outputTokens: 40, calls: 1 });
  });

  it('offers exactly one tool and forces it', async () => {
    // The forcing is what makes the schema a contract rather than a suggestion,
    // so it is worth pinning: without `tool_choice` the model may answer in prose
    // and every downstream parse becomes best-effort.
    const transport = stubTransport([submits({ verdict: 'revise', blockingIssues: 2 })]);

    await callStructured(transport, await auditLogger(), options(Verdict));

    const request = transport.requests[0];
    expect(request?.tools?.map((tool) => tool.name)).toEqual([SUBMIT_TOOL_NAME]);
    expect(request?.toolChoice).toEqual({ type: 'tool', name: SUBMIT_TOOL_NAME });
    expect(request?.tools?.[0]?.description).toContain('examiner_report');
  });

  it('recovers from one schema-invalid response and records a single retry', async () => {
    const transport = stubTransport([
      submits({ verdict: 'maybe', blockingIssues: 0 }),
      submits({ verdict: 'revise', blockingIssues: 3 }),
    ]);
    const audit = await auditLogger();

    const { value, usage } = await callStructured(transport, audit, options(Verdict));

    expect(value).toEqual({ verdict: 'revise', blockingIssues: 3 });
    expect(usage.calls).toBe(2);
    expect(usage.inputTokens).toBe(1000);

    const retries = (await auditEntries(audit)).filter((e) => e.event === 'validation-retry');
    expect(retries).toHaveLength(1);
    expect(retries[0]?.detail).toMatchObject({
      schemaName: 'examiner_report',
      attempt: 1,
      issueCount: 1,
    });
  });

  it('feeds the zod issues back as a tool error naming the offending field', async () => {
    // A retry that does not tell the model what was wrong is just a second roll
    // of the same dice. The repair turn is the whole reason the retry works.
    const transport = stubTransport([
      submits({ verdict: 'maybe', blockingIssues: 0 }),
      submits({ verdict: 'approve', blockingIssues: 0 }),
    ]);

    await callStructured(transport, await auditLogger(), options(Verdict));

    const repair = transport.requests[1]?.messages;
    expect(repair).toHaveLength(3);
    expect(repair?.[1]?.role).toBe('assistant');

    const followUp = repair?.[2];
    const blocks = followUp?.content as Anthropic.ContentBlockParam[];
    expect(followUp?.role).toBe('user');
    expect(blocks[0]).toMatchObject({
      type: 'tool_result',
      tool_use_id: 'toolu_1',
      is_error: true,
    });
    expect(JSON.stringify(blocks[0])).toContain('verdict');
    expect(JSON.stringify(blocks[0])).toContain(SUBMIT_TOOL_NAME);
  });

  it('gives up after the retry budget and carries the rejected payload on the error', async () => {
    const payload = { verdict: 'maybe', blockingIssues: -1 };
    const transport = stubTransport([submits(payload), submits(payload)]);
    const audit = await auditLogger();

    const error = await callStructured(transport, audit, options(Verdict, { maxRetries: 1 })).then(
      () => {
        throw new Error('expected the call to reject');
      },
      (thrown: unknown) => thrown,
    );

    expect(error).toBeInstanceOf(SchemaValidationError);
    const failure = error as SchemaValidationError;
    expect(failure.code).toBe('schema-validation');
    expect(failure.detail.attempts).toBe(2);
    // The payload rides on the error so `--debug` can dump it; it must never be
    // reachable from the audit log, which is committed to the customer's repo.
    expect(failure.detail.payload).toEqual(payload);
    expect(failure.detail.issues).toContain('verdict');

    const entries = await auditEntries(audit);
    expect(entries.filter((e) => e.event === 'model-call')).toHaveLength(2);
    expect(entries.filter((e) => e.event === 'validation-retry')).toHaveLength(1);
    expect(entries.at(-1)).toMatchObject({
      event: 'error',
      detail: { code: 'schema-validation' },
    });
  });

  it('fails cleanly when the model answers in prose instead of calling the tool', async () => {
    // The usual cause is the output cap cutting the tool call in half, so the
    // stop reason is the fix and belongs in the message. Reading `.input` off an
    // absent block would instead surface as a TypeError from inside the runtime.
    const transport = stubTransport([
      {
        content: [{ type: 'text', text: 'Here is my review in prose.', citations: null }],
        stopReason: 'max_tokens',
        usage: { inputTokens: 500, outputTokens: 8192 },
        model: 'claude-sonnet-5',
      },
    ]);
    const audit = await auditLogger();

    const error = await callStructured(transport, audit, options(Verdict)).then(
      () => {
        throw new Error('expected the call to reject');
      },
      (thrown: unknown) => thrown,
    );

    expect(error).toBeInstanceOf(SchemaValidationError);
    expect(error).not.toBeInstanceOf(TypeError);
    expect((error as Error).message).toContain(SUBMIT_TOOL_NAME);
    expect((error as Error).message).toContain('max_tokens');
    expect((error as SchemaValidationError).detail.payload).toBeUndefined();

    // The tokens the failed attempt burned are still accounted for.
    expect((await auditEntries(audit)).filter((e) => e.event === 'model-call')).toHaveLength(1);
  });

  it('ignores a tool_use block that is not the submission', async () => {
    const transport = stubTransport([
      {
        content: [
          {
            type: 'tool_use',
            id: 'toolu_9',
            name: 'read_file',
            caller: { type: 'direct' },
            input: { file: 'a.ts' },
          },
        ],
        stopReason: 'tool_use',
        usage: { inputTokens: 10, outputTokens: 10 },
        model: 'claude-sonnet-5',
      },
    ]);

    await expect(
      callStructured(transport, await auditLogger(), options(Verdict)),
    ).rejects.toBeInstanceOf(SchemaValidationError);
  });
});

describe('assertToolSchemaCompatible', () => {
  it('rejects a schema that is not object-rooted', () => {
    const check = (): void => {
      assertToolSchemaCompatible(toToolInputSchema(z.string()));
    };

    expect(check).toThrow(TypeError);
    expect(check).toThrow('must be object-rooted');
    expect(check).toThrow('z.object(');
  });

  it('accepts an ordinary object schema', () => {
    expect(() => {
      assertToolSchemaCompatible(toToolInputSchema(Verdict));
    }).not.toThrow();
  });

  it('rejects the constructs the tool schema compiler cannot represent', () => {
    expect(() => {
      assertToolSchemaCompatible({
        type: 'object',
        properties: { self: { $ref: '#' } },
      });
    }).toThrow(/recursive/);

    expect(() => {
      assertToolSchemaCompatible({
        type: 'object',
        properties: { x: { $ref: 'https://example.com/schema.json' } },
      });
    }).toThrow(/external \$ref/);

    expect(() => {
      assertToolSchemaCompatible({
        type: 'object',
        properties: { x: { $ref: '#/$defs/gone' } },
      });
    }).toThrow(/unresolvable \$ref/);

    expect(() => {
      assertToolSchemaCompatible({
        type: 'object',
        patternProperties: { '^x-': { type: 'string' } },
      });
    }).toThrow(/patternProperties/);
  });

  it('accepts every schema a role actually asks the model to fill in', () => {
    // This is the test that turns "the API rejected our tool on someone's first
    // real run" into a failing unit test at the moment the role schema changes.
    for (const [name, schema] of [
      ['surveyor_report', SurveyorReport],
      ['examiner_report', ExaminerReport],
    ] as const) {
      const jsonSchema = toToolInputSchema(schema);

      expect(jsonSchema.type, name).toBe('object');
      expect(() => {
        assertToolSchemaCompatible(jsonSchema);
      }, name).not.toThrow();
    }
  });

  it('does not ask the model for fields that carry a zod default', () => {
    // `io: 'input'` is what makes a defaulted field optional for the model.
    // Marking it required would be an instruction the model has to obey and a
    // retry loop for a value we were always going to fill in ourselves.
    const jsonSchema = toToolInputSchema(SurveyorReport);

    expect(jsonSchema.required).toEqual(['personalDataInPrompts']);
    expect(jsonSchema).not.toHaveProperty('$schema');
  });
});
