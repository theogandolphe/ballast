import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type Anthropic from '@anthropic-ai/sdk';
import { APIError } from '@anthropic-ai/sdk';
import { afterEach, describe, expect, it } from 'vitest';
import { type CassetteEntry, CassetteWriter, readCassette } from './cassette.js';
import { CassetteMismatchError, MissingApiKeyError, TransportError } from './errors.js';
import {
  computeRequestHash,
  createTransport,
  LiveTransport,
  type ModelTransport,
  type NormalizedRequest,
  type NormalizedResponse,
  RecordingTransport,
  ReplayTransport,
  scrubPaths,
} from './transport.js';

const CASSETTES = fileURLToPath(new URL('../../../test/cassettes/', import.meta.url));

let scratch: string[] = [];

afterEach(async () => {
  await Promise.all(scratch.map((dir) => rm(dir, { recursive: true, force: true })));
  scratch = [];
});

async function tempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'ballast-transport-'));
  scratch.push(dir);
  return dir;
}

function textBlock(text: string): Anthropic.ContentBlock {
  return { type: 'text', text, citations: null };
}

function response(overrides: Partial<NormalizedResponse> = {}): NormalizedResponse {
  return {
    content: [textBlock('recorded')],
    stopReason: 'end_turn',
    usage: { inputTokens: 120, outputTokens: 30 },
    model: 'claude-sonnet-5',
    ...overrides,
  };
}

function request(overrides: Partial<NormalizedRequest> = {}): NormalizedRequest {
  return {
    role: 'surveyor',
    promptVersion: 'surveyor@1',
    model: 'claude-sonnet-5',
    system: 'You are the Surveyor.',
    messages: [{ role: 'user', content: 'Report on the AI surface.' }],
    maxTokens: 4096,
    ...overrides,
  };
}

/** The same request as seen from two different checkouts of the same repository. */
function portableRequest(root: string): NormalizedRequest {
  return request({
    system: `Audit this repository. Its entry point is ${root}/src/index.ts.`,
    messages: [
      { role: 'user', content: [{ type: 'text', text: `Read ${root}/src/agent.ts and report.` }] },
    ],
  });
}

async function captured(promise: Promise<unknown>): Promise<unknown> {
  return promise.then(
    () => {
      throw new Error('expected the call to reject');
    },
    (error: unknown) => error,
  );
}

describe('scrubPaths', () => {
  it('rewrites absolute paths under the root as repo-relative', () => {
    const root = '/Users/alice/ballast';

    expect(scrubPaths(`open ${root}/src/agents/runtime/transport.ts now`, root)).toBe(
      'open src/agents/runtime/transport.ts now',
    );
    expect(scrubPaths(`the repository lives at ${root}`, root)).toBe('the repository lives at .');
    expect(scrubPaths(`quoted "${root}/src/a.ts" and (${root}/src/b.ts)`, root)).toBe(
      'quoted "src/a.ts" and (src/b.ts)',
    );
  });

  it('leaves a sibling directory that merely shares the root prefix alone', () => {
    // `/work/proj` and `/work/project-notes` are different directories. Scrubbing
    // the shorter one out of the longer one would corrupt the text, and would do
    // it differently on a machine whose root is not a prefix of anything, which
    // is exactly the hash instability the scrubber exists to prevent.
    expect(scrubPaths('see /work/project-notes/README.md', '/work/proj')).toBe(
      'see /work/project-notes/README.md',
    );
    expect(scrubPaths('and /work/proj-old/x.ts', '/work/proj')).toBe('and /work/proj-old/x.ts');
  });

  it('ignores paths outside the root', () => {
    expect(scrubPaths('/etc/hosts and /Users/bob/other/x.ts', '/Users/alice/ballast')).toBe(
      '/etc/hosts and /Users/bob/other/x.ts',
    );
  });
});

describe('computeRequestHash', () => {
  it('is identical for the same request seen from two different checkouts', () => {
    // The property that makes a committed cassette replayable on someone else's
    // laptop and in CI. If this ever stops holding, every cassette in the repo
    // becomes machine-specific and `ballast demo --offline` breaks on clone.
    const alice = '/Users/alice/ballast';
    const ci = '/home/runner/work/ballast/ballast';

    expect(computeRequestHash(portableRequest(alice), alice)).toBe(
      computeRequestHash(portableRequest(ci), ci),
    );
  });

  it('still distinguishes requests that differ in more than their paths', () => {
    const root = '/Users/alice/ballast';
    const other = request({ system: 'A different system prompt.' });

    expect(computeRequestHash(portableRequest(root), root)).not.toBe(
      computeRequestHash(other, root),
    );
  });

  it('does not depend on the key order of the request object', () => {
    const root = '/repo';
    const ordered: NormalizedRequest = {
      role: 'pilot',
      promptVersion: 'pilot@1',
      model: 'claude-sonnet-5',
      system: 'system',
      messages: [{ role: 'user', content: 'hello' }],
      tools: [{ name: 't', description: 'd', input_schema: { type: 'object' } }],
      toolChoice: { type: 'auto' },
      maxTokens: 512,
    };
    const shuffled: NormalizedRequest = {
      maxTokens: 512,
      toolChoice: { type: 'auto' },
      tools: [{ input_schema: { type: 'object' }, description: 'd', name: 't' }],
      messages: [{ content: 'hello', role: 'user' }],
      system: 'system',
      model: 'claude-sonnet-5',
      promptVersion: 'pilot@1',
      role: 'pilot',
    };

    expect(computeRequestHash(ordered, root)).toBe(computeRequestHash(shuffled, root));
  });

  it('excludes maxTokens, so raising an output cap does not invalidate a cassette', () => {
    const root = '/repo';

    expect(computeRequestHash(request({ maxTokens: 1024 }), root)).toBe(
      computeRequestHash(request({ maxTokens: 64_000 }), root),
    );
  });
});

describe('ReplayTransport', () => {
  function entry(overrides: Partial<CassetteEntry> = {}): CassetteEntry {
    return {
      seq: 0,
      role: 'surveyor',
      promptVersion: 'surveyor@1',
      requestHash: computeRequestHash(request(), '/repo'),
      model: 'claude-sonnet-5',
      response: response(),
      recordedAt: '2026-07-01T00:00:00.000Z',
      ...overrides,
    };
  }

  it('serves recorded responses in order', async () => {
    const transport = new ReplayTransport(
      [
        entry({ seq: 0, response: response({ content: [textBlock('first')] }) }),
        entry({ seq: 1, response: response({ content: [textBlock('second')] }) }),
      ],
      'cassette.jsonl',
      '/repo',
    );

    expect((await transport.complete(request())).content).toEqual([textBlock('first')]);
    expect((await transport.complete(request())).content).toEqual([textBlock('second')]);
  });

  it('names the cassette and the re-record command when a hash no longer matches', async () => {
    // A silent fallback here would produce a green test run against the model's
    // answer to a question nobody asked any more, so the message has to carry
    // the whole fix with it.
    const transport = new ReplayTransport(
      [entry({ requestHash: 'stale-hash' })],
      '/repo/test/cassettes/classify.jsonl',
      '/repo',
    );

    const error = await captured(transport.complete(request()));

    expect(error).toBeInstanceOf(CassetteMismatchError);
    expect((error as CassetteMismatchError).code).toBe('cassette-mismatch');
    expect((error as Error).message).toContain('/repo/test/cassettes/classify.jsonl');
    expect((error as Error).message).toContain('pnpm cassettes:record');
    expect((error as Error).message).toContain('stale-hash');
    expect((error as Error).message).toContain('seq 0');
  });

  it('matches on (seq, role) only when strict replay is off', async () => {
    const transport = new ReplayTransport(
      [entry({ requestHash: 'recorded-against-an-older-prompt' })],
      'demo.jsonl',
      '/repo',
      false,
    );

    const served = await transport.complete(request({ system: 'An edited system prompt.' }));

    expect(served.content).toEqual([textBlock('recorded')]);
  });

  it('still rejects a role mismatch when strict replay is off', async () => {
    const transport = new ReplayTransport(
      [entry({ role: 'examiner' })],
      'demo.jsonl',
      '/repo',
      false,
    );

    const error = await captured(transport.complete(request({ role: 'surveyor' })));

    expect(error).toBeInstanceOf(CassetteMismatchError);
    expect((error as Error).message).toContain('role `examiner`');
  });

  it('reports running off the end of the cassette rather than hanging or returning undefined', async () => {
    const transport = new ReplayTransport([entry()], 'demo.jsonl', '/repo');
    await transport.complete(request());

    const error = await captured(transport.complete(request()));

    expect(error).toBeInstanceOf(CassetteMismatchError);
    expect((error as Error).message).toContain('asked for one more');
  });

  it('replays a cassette recorded on a machine it has never seen', async () => {
    // The fixture's `requestHash` was computed against `/Users/ci-runner/checkout`.
    // Nothing here shares a path with that machine, so a green assertion is the
    // portability guarantee holding across a file boundary, not just in memory.
    const root = '/opt/build/ballast';
    const file = path.join(CASSETTES, 'portable-surveyor.jsonl');
    const transport = await ReplayTransport.fromFile(file, root);

    const served = await transport.complete(portableRequest(root));

    expect(served.model).toBe('claude-sonnet-5');
    expect(served.content).toEqual([textBlock('The surface is one model call behind one route.')]);
  });
});

describe('RecordingTransport', () => {
  function inner(served: NormalizedResponse): ModelTransport & { seen: NormalizedRequest[] } {
    const seen: NormalizedRequest[] = [];
    return {
      kind: 'live',
      seen,
      requestHash: (req) => computeRequestHash(req, '/repo'),
      complete: async (req) => {
        seen.push(req);
        return served;
      },
    };
  }

  it('delegates to the inner transport and appends entries the reader accepts back', async () => {
    const dir = await tempDir();
    const file = path.join(dir, 'nested', 'classify.jsonl');
    const served = response({ content: [textBlock('inner answer')] });
    const delegate = inner(served);
    const transport = new RecordingTransport(
      delegate,
      await CassetteWriter.create(file),
      () => new Date('2026-07-01T12:00:00.000Z'),
    );

    expect(await transport.complete(request())).toBe(served);
    expect(await transport.complete(request({ role: 'pilot' }))).toBe(served);
    await transport.close();

    expect(delegate.seen.map((req) => req.role)).toEqual(['surveyor', 'pilot']);

    const entries = await readCassette(file);
    expect(entries.map((e) => e.seq)).toEqual([0, 1]);
    expect(entries.map((e) => e.role)).toEqual(['surveyor', 'pilot']);
    expect(entries[0]?.requestHash).toBe(computeRequestHash(request(), '/repo'));
    expect(entries[0]?.recordedAt).toBe('2026-07-01T12:00:00.000Z');
    expect(entries[0]?.response).toEqual(served);
  });

  it('delegates request hashing rather than computing its own', async () => {
    const dir = await tempDir();
    const transport = new RecordingTransport(
      inner(response()),
      await CassetteWriter.create(path.join(dir, 'c.jsonl')),
    );

    expect(transport.requestHash(request())).toBe(computeRequestHash(request(), '/repo'));
    await transport.close();
  });

  it('records what a replay transport can then serve back unchanged', async () => {
    const dir = await tempDir();
    const file = path.join(dir, 'roundtrip.jsonl');
    const served = response({ content: [textBlock('round trip')] });
    const recorder = new RecordingTransport(inner(served), await CassetteWriter.create(file));

    await recorder.complete(request());
    await recorder.close();

    const replay = await ReplayTransport.fromFile(file, '/repo');
    expect(await replay.complete(request())).toEqual(served);
  });
});

interface FakeMessage {
  content: Anthropic.ContentBlock[];
  stop_reason: string | null;
  model: string;
  usage: { input_tokens: number; output_tokens: number };
}

function apiMessage(overrides: Partial<FakeMessage> = {}): FakeMessage {
  return {
    content: [textBlock('live answer')],
    stop_reason: 'end_turn',
    model: 'claude-sonnet-5-20260101',
    usage: { input_tokens: 700, output_tokens: 90 },
    ...overrides,
  };
}

/**
 * A stand-in for `Anthropic` that serves one outcome per attempt, repeating the
 * last one forever so a "never recovers" case can be written without listing an
 * outcome per retry.
 */
function fakeClient(outcomes: Array<FakeMessage | Error>): {
  client: Anthropic;
  calls: () => number;
} {
  let calls = 0;
  const client = {
    messages: {
      create: async (): Promise<FakeMessage> => {
        const outcome = outcomes[calls] ?? outcomes.at(-1);
        calls += 1;
        if (outcome instanceof Error) throw outcome;
        if (outcome === undefined) throw new Error('fake client was given no outcomes');
        return outcome;
      },
    },
  };
  return { client: client as unknown as Anthropic, calls: () => calls };
}

function apiError(status: number | undefined, message: string, headers?: Headers): APIError {
  return new APIError(status, undefined, message, headers);
}

describe('LiveTransport', () => {
  const drafterRequest = request({ role: 'drafter', promptVersion: 'drafter@1' });

  function transportFor(
    outcomes: Array<FakeMessage | Error>,
    options: { maxRetries?: number; maxDelayMs?: number; random?: () => number } = {},
  ): { transport: LiveTransport; delays: number[]; calls: () => number } {
    const { client, calls } = fakeClient(outcomes);
    const delays: number[] = [];
    const transport = new LiveTransport({
      client,
      repoRoot: '/repo',
      baseDelayMs: 100,
      maxRetries: options.maxRetries ?? 3,
      maxDelayMs: options.maxDelayMs ?? 30_000,
      random: options.random ?? (() => 0),
      sleep: async (ms) => {
        delays.push(ms);
      },
    });
    return { transport, delays, calls };
  }

  it('retries a 429 and returns the answer the retry earned', async () => {
    const { transport, delays, calls } = transportFor([
      apiError(429, 'rate limited'),
      apiMessage(),
    ]);

    const result = await transport.complete(drafterRequest);

    expect(calls()).toBe(2);
    expect(delays).toHaveLength(1);
    expect(result.usage).toEqual({ inputTokens: 700, outputTokens: 90 });
    // The model id comes from the response, not the request: a request for an
    // alias must be logged against the dated snapshot that actually answered.
    expect(result.model).toBe('claude-sonnet-5-20260101');
  });

  it('retries a 5xx and a connection error that never reached the API', async () => {
    const { transport, calls } = transportFor([
      apiError(503, 'overloaded'),
      apiError(undefined, 'socket hang up'),
      apiMessage(),
    ]);

    await transport.complete(drafterRequest);

    expect(calls()).toBe(3);
  });

  it('does not retry a 400, which would fail identically every time', async () => {
    const { transport, delays, calls } = transportFor([apiError(400, 'tools.0: unknown keyword')]);

    const error = await captured(transport.complete(drafterRequest));

    expect(calls()).toBe(1);
    expect(delays).toEqual([]);
    expect(error).toBeInstanceOf(TransportError);
    expect((error as TransportError).detail).toMatchObject({
      role: 'drafter',
      attempts: 1,
      status: 400,
    });
    expect((error as Error).message).toContain('tools.0: unknown keyword');
  });

  it('gives up after maxRetries and names the role, the attempts and the status', async () => {
    const { transport, delays, calls } = transportFor([apiError(529, 'overloaded')], {
      maxRetries: 2,
    });

    const error = await captured(transport.complete(drafterRequest));

    expect(calls()).toBe(3);
    expect(delays).toHaveLength(2);
    expect(error).toBeInstanceOf(TransportError);
    expect((error as TransportError).detail).toMatchObject({ role: 'drafter', attempts: 3 });
    expect((error as Error).message).toContain('drafter');
    expect((error as Error).message).toContain('HTTP 529');
    expect((error as Error).cause).toBeInstanceOf(APIError);
  });

  it('backs off exponentially with half the wait fixed and half jittered', async () => {
    const floor = transportFor([apiError(429, 'slow down')], { maxRetries: 3, random: () => 0 });
    await captured(floor.transport.complete(drafterRequest));
    expect(floor.delays).toEqual([50, 100, 200]);

    const ceiling = transportFor([apiError(429, 'slow down')], { maxRetries: 3, random: () => 1 });
    await captured(ceiling.transport.complete(drafterRequest));
    expect(ceiling.delays).toEqual([100, 200, 400]);
  });

  it('honours a retry-after header but never waits longer than maxDelayMs', async () => {
    const headers = new Headers({ 'retry-after': '120' });
    const { transport, delays } = transportFor(
      [apiError(429, 'rate limited', headers), apiMessage()],
      { maxDelayMs: 5_000 },
    );

    await transport.complete(drafterRequest);

    expect(delays).toEqual([5_000]);
  });

  it('refuses to construct without a key, naming both ways forward', () => {
    const saved = process.env.ANTHROPIC_API_KEY;
    delete process.env.ANTHROPIC_API_KEY;
    try {
      const construct = (): LiveTransport => new LiveTransport();

      // Both routes out have to be in the message. A user who hits this is
      // deciding whether to go and find a key, and the answer depends on which
      // command they were actually trying to run.
      expect(construct).toThrow(MissingApiKeyError);
      expect(construct).toThrow('ANTHROPIC_API_KEY is not set');
      expect(construct).toThrow('--offline');
      expect(construct).toThrow('need no key at all');
    } finally {
      if (saved !== undefined) process.env.ANTHROPIC_API_KEY = saved;
    }
  });
});

describe('createTransport', () => {
  it('replays from a cassette without needing a key', async () => {
    const saved = process.env.ANTHROPIC_API_KEY;
    delete process.env.ANTHROPIC_API_KEY;
    try {
      const transport = await createTransport({
        mode: 'replay',
        cassette: path.join(CASSETTES, 'portable-surveyor.jsonl'),
        repoRoot: '/opt/build/ballast',
      });

      expect(transport.kind).toBe('replay');
      expect(transport).toBeInstanceOf(ReplayTransport);
    } finally {
      if (saved !== undefined) process.env.ANTHROPIC_API_KEY = saved;
    }
  });

  it('resolves BALLAST_RECORD=1 to record mode', async () => {
    // Asserted through the missing-cassette failure so the test never has to
    // build a live client, and never has to care whether a key is exported.
    await expect(
      createTransport({ repoRoot: '/repo', env: { BALLAST_RECORD: '1' } }),
    ).rejects.toThrow(/mode: 'record'/);
  });

  it('will not replay without being told which cassette', async () => {
    await expect(createTransport({ mode: 'replay', repoRoot: '/repo' })).rejects.toThrow(
      /mode: 'replay'.*requires a cassette/,
    );
  });
});
