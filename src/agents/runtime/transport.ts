import Anthropic, { APIError } from '@anthropic-ai/sdk';
import type { AgentRole } from '../../schema/index.js';
import { canonicalize, sha256 } from '../../util/canonical.js';
import { type CassetteEntry, CassetteWriter, readCassette } from './cassette.js';
import { CassetteMismatchError, MissingApiKeyError, TransportError } from './errors.js';

/**
 * The single seam every model call in Ballast passes through.
 *
 * One interface, three implementations, and three otherwise-hard properties
 * fall out of it: the audit log gets a chokepoint where token counts and
 * request hashes are guaranteed to be recorded, `ballast demo --offline` gets a
 * mode that needs no API key, and the test suite gets to exercise the real
 * agent code paths without spending a token. Nothing above this file knows
 * whether an answer came from the API or from a JSONL file on disk.
 */

export interface NormalizedRequest {
  role: AgentRole;
  promptVersion: string;
  model: string;
  system: string;
  messages: Anthropic.MessageParam[];
  tools?: Anthropic.Tool[];
  toolChoice?: Anthropic.ToolChoice;
  maxTokens: number;
}

export interface NormalizedResponse {
  content: Anthropic.ContentBlock[];
  stopReason: string | null;
  usage: { inputTokens: number; outputTokens: number };
  model: string;
}

export interface ModelTransport {
  readonly kind: TransportKind;
  complete(req: NormalizedRequest): Promise<NormalizedResponse>;
  /**
   * Stable identity of a request. It lives on the transport rather than at the
   * call site because the cassette and the audit log must agree on it, and two
   * callers each holding their own `repoRoot` is how they would stop agreeing.
   */
  requestHash(req: NormalizedRequest): string;
}

export type TransportKind = 'live' | 'record' | 'replay';

/**
 * Rewrite absolute paths under `repoRoot` as repo-relative.
 *
 * Prompts quote file paths from the scanned repository, so the same run on two
 * machines produces two different request hashes and a cassette recorded on one
 * never replays on the other. Callers should pass a realpath-resolved root:
 * `/var` and `/private/var` name the same directory on macOS but not the same
 * string. Matching stops at whitespace, which is where a path in prose ends.
 *
 * The trailing lookahead keeps the root from being scrubbed out of the middle
 * of a longer name: with a root of `/work/proj`, `/work/project-notes` is a
 * different directory and rewriting it to `.ect-notes` would both corrupt the
 * text and make the hash depend on the machine again.
 */
export function scrubPaths(text: string, repoRoot: string): string {
  let out = text;
  for (const root of rootVariants(repoRoot)) {
    const pattern = new RegExp(`${escapeRegExp(root)}([\\\\/][^\\s"'\`)\\]]*)?(?![\\w-])`, 'g');
    out = out.replace(pattern, (_match, tail: string | undefined) =>
      tail === undefined ? '.' : tail.slice(1).split('\\').join('/') || '.',
    );
  }
  return out;
}

function rootVariants(repoRoot: string): string[] {
  const trimmed = repoRoot.replace(/[\\/]+$/, '');
  const posix = trimmed.split('\\').join('/');
  return posix === trimmed ? [trimmed] : [trimmed, posix];
}

function escapeRegExp(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Identity of a request, for cassette lookup and for the audit log.
 *
 * `maxTokens` is deliberately excluded: raising an output cap does not change
 * what the model was asked, and invalidating every cassette over it would make
 * the recordings needlessly brittle.
 */
export function computeRequestHash(req: NormalizedRequest, repoRoot: string): string {
  return sha256(
    canonicalize({
      role: req.role,
      promptVersion: req.promptVersion,
      model: req.model,
      system: scrubPaths(req.system, repoRoot),
      messages: scrubDeep(req.messages, repoRoot),
      tools: req.tools,
      toolChoice: req.toolChoice,
    }),
  );
}

/**
 * Scrub every string in the message tree rather than the handful of block types
 * that carry text today. Content blocks gain shapes with each SDK release, and
 * a scrubber that enumerates them silently stops covering the new ones.
 */
function scrubDeep(value: unknown, repoRoot: string): unknown {
  if (typeof value === 'string') return scrubPaths(value, repoRoot);
  if (Array.isArray(value)) return value.map((item) => scrubDeep(item, repoRoot));
  if (value === null || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).map(([key, item]) => [
      key,
      scrubDeep(item, repoRoot),
    ]),
  );
}

export interface LiveTransportOptions {
  client?: Anthropic;
  apiKey?: string;
  /** Realpath-resolved root of the repository under scan, for path scrubbing. */
  repoRoot?: string;
  /** Retries after the first attempt. Four calls at most. */
  maxRetries?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  sleep?: (ms: number) => Promise<void>;
  random?: () => number;
}

export class LiveTransport implements ModelTransport {
  readonly kind = 'live';
  private readonly client: Anthropic;
  private readonly repoRoot: string;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly random: () => number;

  constructor(options: LiveTransportOptions = {}) {
    if (options.client) {
      this.client = options.client;
    } else {
      const apiKey = options.apiKey ?? process.env.ANTHROPIC_API_KEY;
      if (!apiKey) throw new MissingApiKeyError();
      // The SDK retries 408/409/429/5xx twice by default. Left on, a single
      // logical call could hit the API nine times and the backoff below would
      // be measuring the wrong thing. Retry policy lives in one place.
      this.client = new Anthropic({ apiKey, maxRetries: 0 });
    }
    this.repoRoot = options.repoRoot ?? process.cwd();
    this.maxRetries = options.maxRetries ?? 3;
    this.baseDelayMs = options.baseDelayMs ?? 500;
    this.maxDelayMs = options.maxDelayMs ?? 30_000;
    this.sleep = options.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
    this.random = options.random ?? Math.random;
  }

  requestHash(req: NormalizedRequest): string {
    return computeRequestHash(req, this.repoRoot);
  }

  async complete(req: NormalizedRequest): Promise<NormalizedResponse> {
    for (let attempt = 0; ; attempt++) {
      try {
        const message = await this.client.messages.create({
          model: req.model,
          max_tokens: req.maxTokens,
          system: req.system,
          messages: req.messages,
          tools: req.tools,
          tool_choice: req.toolChoice,
        });
        return {
          content: message.content,
          stopReason: message.stop_reason,
          usage: {
            inputTokens: message.usage.input_tokens,
            outputTokens: message.usage.output_tokens,
          },
          model: message.model,
        };
      } catch (error) {
        const delayMs = this.retryDelayMs(error, attempt);
        if (delayMs === null) throw toTransportError(error, req.role, attempt + 1);
        await this.sleep(delayMs);
      }
    }
  }

  /** Milliseconds to wait before retrying, or null if this error is terminal. */
  private retryDelayMs(error: unknown, attempt: number): number | null {
    if (attempt >= this.maxRetries) return null;
    if (!(error instanceof APIError)) return null;
    // A connection error has no status: the request never reached the API.
    // Everything else in the 4xx range is our bug and will fail identically.
    if (error.status !== undefined && error.status !== 429 && error.status < 500) return null;

    const advertised = retryAfterMs(error.headers);
    if (advertised !== null) return Math.min(advertised, this.maxDelayMs);

    const ceiling = Math.min(this.baseDelayMs * 2 ** attempt, this.maxDelayMs);
    // Half the wait is fixed so a retry storm still backs off, half is random
    // so concurrent clients do not all come back on the same tick.
    return ceiling / 2 + this.random() * (ceiling / 2);
  }
}

function retryAfterMs(headers: Headers | undefined): number | null {
  const value = headers?.get('retry-after');
  if (!value) return null;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
  const date = Date.parse(value);
  return Number.isNaN(date) ? null : Math.max(0, date - Date.now());
}

function toTransportError(error: unknown, role: AgentRole, attempts: number): Error {
  if (!(error instanceof APIError)) {
    return error instanceof Error
      ? error
      : new TransportError(
          `The ${role} agent's model call failed.`,
          { role, attempts },
          {
            cause: error,
          },
        );
  }
  const status = error.status === undefined ? 'no response' : `HTTP ${error.status}`;
  return new TransportError(
    `The ${role} agent's model call failed after ${attempts} attempt(s) (${status}): ${error.message}`,
    { role, attempts, status: error.status },
    { cause: error },
  );
}

/**
 * Delegates to the live API and writes what came back to a cassette.
 *
 * One session per file, appended in call order. A pipeline drives its agents
 * sequentially; calling this concurrently would interleave the recording.
 */
export class RecordingTransport implements ModelTransport {
  readonly kind = 'record';
  private seq = 0;

  constructor(
    private readonly inner: ModelTransport,
    private readonly writer: CassetteWriter,
    private readonly now: () => Date = () => new Date(),
  ) {}

  requestHash(req: NormalizedRequest): string {
    return this.inner.requestHash(req);
  }

  async complete(req: NormalizedRequest): Promise<NormalizedResponse> {
    const seq = this.seq++;
    const response = await this.inner.complete(req);
    await this.writer.append({
      seq,
      role: req.role,
      promptVersion: req.promptVersion,
      requestHash: this.inner.requestHash(req),
      model: req.model,
      response,
      recordedAt: this.now().toISOString(),
    });
    return response;
  }

  async close(): Promise<void> {
    await this.writer.close();
  }
}

export interface ReplayTransportOptions {
  /**
   * Strict replay matches `(seq, role, requestHash)`, so any prompt edit fails
   * the run. That is what tests want: a cassette should stop being trusted the
   * moment the prompt it was recorded against changes.
   *
   * The demo cassettes ship with `strict: false`, matching `(seq, role)` only,
   * so that tuning a prompt does not break `ballast demo --offline` for someone
   * who just cloned the repo. The tradeoff is real and worth stating: a
   * non-strict cassette will happily answer a question it was never asked, so
   * it demonstrates the plumbing, not that the prompt earns the answer.
   */
  strict?: boolean;
}

export class ReplayTransport implements ModelTransport {
  readonly kind = 'replay';
  private seq = 0;

  constructor(
    private readonly entries: CassetteEntry[],
    private readonly file: string,
    private readonly repoRoot: string,
    private readonly strict = true,
  ) {}

  static async fromFile(
    file: string,
    repoRoot: string,
    options: ReplayTransportOptions = {},
  ): Promise<ReplayTransport> {
    return new ReplayTransport(await readCassette(file), file, repoRoot, options.strict ?? true);
  }

  requestHash(req: NormalizedRequest): string {
    return computeRequestHash(req, this.repoRoot);
  }

  async complete(req: NormalizedRequest): Promise<NormalizedResponse> {
    const seq = this.seq++;
    const entry = this.entries[seq];
    if (entry === undefined) {
      throw this.mismatch(
        seq,
        req.role,
        `the cassette holds ${this.entries.length} exchange(s) and the pipeline asked for one more`,
      );
    }
    if (entry.role !== req.role) {
      throw this.mismatch(
        seq,
        req.role,
        `the cassette has role \`${entry.role}\` at this position`,
      );
    }
    if (this.strict) {
      const actual = this.requestHash(req);
      if (actual !== entry.requestHash) {
        throw this.mismatch(
          seq,
          req.role,
          `expected request hash ${entry.requestHash}, got ${actual}`,
        );
      }
    }
    return entry.response;
  }

  /**
   * Loud on purpose. Falling through to the nearest recording would produce a
   * green test run against an answer to a different question, which is a worse
   * outcome than a crash with a one-line fix in it.
   */
  private mismatch(seq: number, role: AgentRole, reason: string): CassetteMismatchError {
    return new CassetteMismatchError(
      `Cassette mismatch at seq ${seq} for the ${role} agent: ${reason}.\n` +
        `Cassette: ${this.file}\n` +
        'Re-record it with `pnpm cassettes:record`.',
    );
  }
}

export interface CreateTransportOptions {
  /** Realpath-resolved root of the repository under scan. */
  repoRoot: string;
  /** Explicit mode. Omit to resolve from the environment. */
  mode?: TransportKind;
  /** Cassette file. Required for `record` and `replay`. */
  cassette?: string;
  strict?: boolean;
  env?: Record<string, string | undefined>;
  live?: LiveTransportOptions;
}

/**
 * Resolution order is explicit mode, then `BALLAST_RECORD=1`, then live.
 * Replay is never inferred: an offline run is something the user asked for, not
 * something they should discover from a stale cassette.
 */
export async function createTransport(options: CreateTransportOptions): Promise<ModelTransport> {
  const env = options.env ?? process.env;
  const mode = options.mode ?? (env.BALLAST_RECORD === '1' ? 'record' : 'live');

  if (mode === 'live') return new LiveTransport(options.live);

  if (!options.cassette) {
    throw new TypeError(`createTransport({ mode: '${mode}' }) requires a cassette path.`);
  }
  if (mode === 'replay') {
    return ReplayTransport.fromFile(options.cassette, options.repoRoot, {
      strict: options.strict ?? true,
    });
  }
  // Path scrubbing and request hashing belong to the inner live transport, which
  // already holds the repo root; the recorder only needs the clock, and its
  // default is correct outside tests.
  return new RecordingTransport(
    new LiveTransport(options.live),
    await CassetteWriter.create(options.cassette),
  );
}
