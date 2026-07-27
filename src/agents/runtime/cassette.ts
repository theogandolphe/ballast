import type { FileHandle } from 'node:fs/promises';
import { mkdir, open, readFile } from 'node:fs/promises';
import path from 'node:path';
import type Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import { AgentRole } from '../../schema/index.js';
import { BallastError } from './errors.js';
import type { NormalizedResponse } from './transport.js';

/**
 * A cassette is one pipeline session's model exchanges, as JSONL.
 *
 * Recorded once against the live API, replayed forever after: the demo runs
 * without an API key, and the test suite exercises the real agent code paths
 * without spending tokens. Because they are committed, they are also a diff —
 * a reviewer can see exactly what the model was asked and what it answered.
 */

/**
 * Content blocks are validated as objects carrying a `type`, not re-modelled.
 * The SDK owns that union and it grows every release; a hand-copy here would be
 * stale within a month and would reject cassettes recorded by a newer client.
 */
const ContentBlock = z.custom<Anthropic.ContentBlock>(
  (value) =>
    typeof value === 'object' &&
    value !== null &&
    typeof (value as { type?: unknown }).type === 'string',
  { message: 'expected a content block object with a string `type`' },
);

export const CassetteResponse = z.object({
  content: z.array(ContentBlock),
  stopReason: z.string().nullable(),
  usage: z.object({
    inputTokens: z.number().int().nonnegative(),
    outputTokens: z.number().int().nonnegative(),
  }),
  model: z.string(),
}) satisfies z.ZodType<NormalizedResponse>;

export const CassetteEntry = z.object({
  /** Position in the session. Replay is ordered; a skipped call is a mismatch. */
  seq: z.number().int().nonnegative(),
  role: AgentRole,
  promptVersion: z.string(),
  requestHash: z.string(),
  model: z.string(),
  response: CassetteResponse,
  recordedAt: z.string(),
});
export type CassetteEntry = z.infer<typeof CassetteEntry>;

export async function readCassette(file: string): Promise<CassetteEntry[]> {
  let raw: string;
  try {
    raw = await readFile(file, 'utf8');
  } catch (cause) {
    throw new BallastError(
      'cassette-invalid',
      `Cannot read cassette ${file}. Record it with \`pnpm cassettes:record\`.`,
      { cause },
    );
  }

  const entries: CassetteEntry[] = [];
  const lines = raw.split('\n');
  for (const [index, line] of lines.entries()) {
    if (line.trim() === '') continue;
    entries.push(parseLine(file, index + 1, line));
  }
  return entries;
}

function parseLine(file: string, lineNumber: number, line: string): CassetteEntry {
  let json: unknown;
  try {
    json = JSON.parse(line);
  } catch (cause) {
    throw new BallastError('cassette-invalid', `${file}:${lineNumber} is not valid JSON.`, {
      cause,
    });
  }

  const parsed = CassetteEntry.safeParse(json);
  if (!parsed.success) {
    throw new BallastError(
      'cassette-invalid',
      `${file}:${lineNumber} does not match the cassette schema:\n${z.prettifyError(parsed.error)}`,
    );
  }
  return parsed.data;
}

/**
 * Append-only writer. Entries land as they are recorded rather than being held
 * until the end, so a run that crashes halfway still leaves a usable prefix.
 */
export class CassetteWriter {
  private constructor(
    private readonly handle: FileHandle,
    readonly file: string,
  ) {}

  static async create(file: string): Promise<CassetteWriter> {
    await mkdir(path.dirname(file), { recursive: true });
    return new CassetteWriter(await open(file, 'a'), file);
  }

  async append(entry: CassetteEntry): Promise<void> {
    await this.handle.write(`${JSON.stringify(CassetteEntry.parse(entry))}\n`);
  }

  async close(): Promise<void> {
    await this.handle.datasync();
    await this.handle.close();
  }
}
