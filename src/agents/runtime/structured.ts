import type Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import type { AgentRole } from '../../schema/index.js';
import { contentHash } from '../../util/canonical.js';
import type { AuditLogger } from './audit.js';
import { SchemaValidationError } from './errors.js';
import type { ModelTransport, NormalizedRequest } from './transport.js';

/**
 * How Ballast gets a well-formed artifact out of a model, every time.
 *
 * A zod schema is converted to JSON Schema, exposed as a single tool, and that
 * tool is forced with `tool_choice`, so the only move available to the model is
 * to fill in the shape. What comes back is parsed by the same zod schema that
 * generated the JSON Schema, which closes the gap between what the model was
 * told and what we accept. When the parse fails anyway, the zod issues go back
 * to the model as a tool error and it tries again — the model is better placed
 * to fix its own output than any repair heuristic we could write.
 */

export const SUBMIT_TOOL_NAME = 'submit_result';

export interface StructuredUsage {
  inputTokens: number;
  outputTokens: number;
  calls: number;
}

export interface CallStructuredOptions<T> {
  role: AgentRole;
  promptVersion: string;
  model: string;
  system: string;
  messages: Anthropic.MessageParam[];
  schema: z.ZodType<T>;
  /** Names the shape in the tool description and in errors. */
  schemaName?: string;
  /** A ceiling, not a spend. Raise it for agents that emit large artifacts. */
  maxTokens?: number;
  /** Repair attempts after the first failure. */
  maxRetries?: number;
}

export async function callStructured<T>(
  transport: ModelTransport,
  audit: AuditLogger,
  opts: CallStructuredOptions<T>,
): Promise<{ value: T; usage: StructuredUsage }> {
  const schemaName = opts.schemaName ?? 'result';
  const maxRetries = opts.maxRetries ?? 2;
  const inputSchema = toToolInputSchema(opts.schema);
  assertToolSchemaCompatible(inputSchema);

  const tool: Anthropic.Tool = {
    name: SUBMIT_TOOL_NAME,
    description: `Submit the ${schemaName}. This is the only way to answer; call it exactly once.`,
    input_schema: inputSchema,
  };
  const messages: Anthropic.MessageParam[] = [...opts.messages];
  const usage: StructuredUsage = { inputTokens: 0, outputTokens: 0, calls: 0 };

  for (let attempt = 0; ; attempt++) {
    const request: NormalizedRequest = {
      role: opts.role,
      promptVersion: opts.promptVersion,
      model: opts.model,
      system: opts.system,
      messages,
      tools: [tool],
      toolChoice: { type: 'tool', name: SUBMIT_TOOL_NAME },
      maxTokens: opts.maxTokens ?? 8192,
    };
    const requestHash = transport.requestHash(request);
    const startedAt = Date.now();
    const response = await transport.complete(request);

    usage.inputTokens += response.usage.inputTokens;
    usage.outputTokens += response.usage.outputTokens;
    usage.calls += 1;

    // Logged before anything below can throw, so a run that ends in a schema
    // failure still accounts for the tokens it spent getting there.
    await audit.logModelCall({
      role: opts.role,
      model: response.model,
      promptVersion: opts.promptVersion,
      requestHash,
      inputTokens: response.usage.inputTokens,
      outputTokens: response.usage.outputTokens,
      stopReason: response.stopReason,
      latencyMs: Date.now() - startedAt,
      transport: transport.kind,
    });

    const submission = response.content.find(isSubmission);
    if (submission === undefined) {
      // A forced tool_choice makes this a protocol violation, and the usual
      // cause — the output cap cutting the tool call in half — will reproduce
      // on a retry. Fail with the stop reason, which names the fix.
      throw await reject(audit, opts.role, {
        message:
          `The ${opts.role} agent did not call ${SUBMIT_TOOL_NAME} ` +
          `(stop reason: ${response.stopReason ?? 'none'}).`,
        schemaName,
        attempts: attempt + 1,
        issues: 'no tool_use block in the response',
        payload: undefined,
      });
    }

    const parsed = opts.schema.safeParse(submission.input);
    if (parsed.success) return { value: parsed.data, usage };

    const issues = z.prettifyError(parsed.error);
    if (attempt >= maxRetries) {
      throw await reject(audit, opts.role, {
        message:
          `The ${opts.role} agent returned a ${schemaName} that failed validation ` +
          `${attempt + 1} time(s).`,
        schemaName,
        attempts: attempt + 1,
        issues,
        payload: submission.input,
      });
    }

    await audit.logValidationRetry({
      role: opts.role,
      promptVersion: opts.promptVersion,
      requestHash,
      schemaName,
      attempt: attempt + 1,
      issueCount: parsed.error.issues.length,
      payloadHash: contentHash(submission.input),
    });

    messages.push(
      { role: 'assistant', content: response.content as Anthropic.ContentBlockParam[] },
      {
        role: 'user',
        content: [
          {
            type: 'tool_result',
            tool_use_id: submission.id,
            is_error: true,
            content: `That value did not match the ${schemaName} schema:\n\n${issues}\n\nCall ${SUBMIT_TOOL_NAME} again with a corrected value.`,
          },
        ],
      },
    );
  }
}

function isSubmission(block: Anthropic.ContentBlock): block is Anthropic.ToolUseBlock {
  return block.type === 'tool_use' && block.name === SUBMIT_TOOL_NAME;
}

/**
 * Records the failure, then builds the error. The audit line is written first
 * so the payload hash and the token cost survive even if the caller swallows
 * the throw; the payload itself rides on the error and never on disk.
 */
async function reject(
  audit: AuditLogger,
  role: AgentRole,
  detail: {
    message: string;
    schemaName: string;
    attempts: number;
    issues: string;
    payload: unknown;
  },
): Promise<SchemaValidationError> {
  await audit.logError({ role, code: 'schema-validation', message: detail.message });
  return new SchemaValidationError(detail.message, {
    role,
    schemaName: detail.schemaName,
    attempts: detail.attempts,
    issues: detail.issues,
    payload: detail.payload,
  });
}

/**
 * `io: 'input'` describes what the model has to produce rather than what we end
 * up with: a field carrying a zod default is optional for the model and filled
 * in on our side, and marking it required would be a lie the model has to obey.
 */
export function toToolInputSchema(schema: z.ZodType): Record<string, unknown> {
  const { $schema: _dialect, ...jsonSchema } = z.toJSONSchema(schema, {
    target: 'draft-2020-12',
    io: 'input',
  });
  return jsonSchema;
}

/**
 * Constructs the tool API rejects, caught at development time.
 *
 * The list is deliberately short. Anthropic does not publish an exhaustive
 * keyword allowlist, so guessing at one would reject valid schemas — zod emits
 * `maximum` for every `.int()`, for instance, and those are fine. What is here
 * is what the schema compiler cannot represent at all: a non-object root, a
 * reference it cannot resolve, and recursion. Without this, a bad schema
 * surfaces as a 400 from the API on someone's first real run; with it, it
 * surfaces as a failing unit test.
 */
const UNSUPPORTED_KEYWORDS = [
  '$dynamicRef',
  '$dynamicAnchor',
  'unevaluatedProperties',
  'unevaluatedItems',
  'patternProperties',
];

export function assertToolSchemaCompatible(
  jsonSchema: Record<string, unknown>,
): asserts jsonSchema is Anthropic.Tool.InputSchema {
  if (jsonSchema.type !== 'object') {
    throw new TypeError(
      `A tool input schema must be object-rooted, got \`${String(jsonSchema.type)}\`. ` +
        'Wrap the value in a z.object({ ... }) with a named field.',
    );
  }
  walk(jsonSchema, jsonSchema, [], '#');
}

function walk(
  node: unknown,
  root: Record<string, unknown>,
  refStack: string[],
  path: string,
): void {
  if (Array.isArray(node)) {
    node.forEach((item, index) => {
      walk(item, root, refStack, `${path}/${index}`);
    });
    return;
  }
  if (node === null || typeof node !== 'object') return;
  const object = node as Record<string, unknown>;

  for (const keyword of UNSUPPORTED_KEYWORDS) {
    if (keyword in object) {
      throw new TypeError(`Tool input schema uses unsupported keyword \`${keyword}\` at ${path}.`);
    }
  }

  const ref = object.$ref;
  if (typeof ref === 'string') {
    if (!ref.startsWith('#')) {
      throw new TypeError(`Tool input schema has an external $ref \`${ref}\` at ${path}.`);
    }
    if (refStack.includes(ref)) {
      throw new TypeError(
        `Tool input schema is recursive: \`${ref}\` refers back to itself at ${path}. ` +
          'Flatten the type to a fixed depth.',
      );
    }
    const target = resolvePointer(root, ref);
    if (target === undefined) {
      throw new TypeError(`Tool input schema has an unresolvable $ref \`${ref}\` at ${path}.`);
    }
    walk(target, root, [...refStack, ref], `${path} -> ${ref}`);
  }

  for (const [key, value] of Object.entries(object)) {
    if (key === '$ref') continue;
    walk(value, root, refStack, `${path}/${key}`);
  }
}

function resolvePointer(root: Record<string, unknown>, ref: string): unknown {
  const segments = ref.slice(1).split('/').filter(Boolean);
  let current: unknown = root;
  for (const segment of segments) {
    if (current === null || typeof current !== 'object') return undefined;
    current = (current as Record<string, unknown>)[segment.replace(/~1/g, '/').replace(/~0/g, '~')];
  }
  return current;
}
