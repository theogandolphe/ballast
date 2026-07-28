import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type Anthropic from '@anthropic-ai/sdk';
import { afterEach, describe, expect, it } from 'vitest';
import type { AISurface } from '../../schema/surface.js';
import { AuditLogger } from '../runtime/audit.js';
import { SUBMIT_TOOL_NAME } from '../runtime/structured.js';
import {
  computeRequestHash,
  type ModelTransport,
  type NormalizedRequest,
  type NormalizedResponse,
} from '../runtime/transport.js';
import { runSurveyor } from './surveyor.js';

const CANARY = 'surveyor-sandbox-canary-must-never-be-read';

let scratch: string[] = [];

afterEach(async () => {
  await Promise.all(scratch.map((dir) => rm(dir, { recursive: true, force: true })));
  scratch = [];
});

async function tempDir(prefix: string): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), prefix));
  scratch.push(dir);
  return dir;
}

/**
 * A repository holding a symlink that points at a secret outside it — the
 * arrangement a `..` check cannot see, because `path.resolve` collapses the
 * traversal without ever asking the filesystem where the link leads.
 */
async function repoWithEscapingSymlink(): Promise<{ root: string; outside: string }> {
  const enclosing = await tempDir('ballast-surveyor-');
  const outside = path.join(enclosing, 'secrets.txt');
  await writeFile(outside, `${CANARY}\n`);

  const root = path.join(enclosing, 'repo');
  await mkdir(root);
  await writeFile(path.join(root, 'app.ts'), 'export const answer = 42;\n');
  await symlink(outside, path.join(root, 'notes.txt'));
  await symlink(path.dirname(outside), path.join(root, 'elsewhere'));

  return { root, outside };
}

function toolUse(name: string, input: Record<string, unknown>, id: string): NormalizedResponse {
  return {
    content: [{ type: 'tool_use', id, name, input } as Anthropic.ContentBlock],
    stopReason: 'tool_use',
    usage: { inputTokens: 10, outputTokens: 10 },
    model: 'claude-sonnet-5',
  };
}

const EMPTY_REPORT = {
  dataFlows: [],
  decisionPaths: [],
  personalDataInPrompts: { present: false, kinds: [], evidence: [] },
  toolCapabilities: [],
  safeguards: [],
  unknowns: [],
  filesRead: [],
};

function scriptedTransport(toolCalls: NormalizedResponse[]): {
  transport: ModelTransport;
  requests: NormalizedRequest[];
} {
  const requests: NormalizedRequest[] = [];
  const responses: NormalizedResponse[] = [
    ...toolCalls,
    {
      content: [
        { type: 'text', text: 'Done exploring.', citations: null } as Anthropic.ContentBlock,
      ],
      stopReason: 'end_turn',
      usage: { inputTokens: 5, outputTokens: 5 },
      model: 'claude-sonnet-5',
    },
    toolUse(SUBMIT_TOOL_NAME, EMPTY_REPORT, 'submit'),
  ];
  let calls = 0;

  return {
    requests,
    transport: {
      kind: 'replay',
      requestHash: (req) => computeRequestHash(req, '/repo'),
      complete: async (req) => {
        requests.push({ ...req, messages: [...req.messages] });
        const next = responses[calls];
        calls += 1;
        if (next === undefined) throw new Error(`no scripted response for call ${calls}`);
        return next;
      },
    },
  };
}

const SURFACE: AISurface = {
  ballastVersion: 'test',
  repo: { root: '/repo' },
  findings: [],
  surfaceHash: 'hash',
  skipped: [],
};

async function survey(root: string, toolCalls: NormalizedResponse[]): Promise<string> {
  const audit = await AuditLogger.open({ outputDir: await tempDir('ballast-audit-') });
  const { transport, requests } = scriptedTransport(toolCalls);

  await runSurveyor({
    root,
    surface: SURFACE,
    transport,
    audit,
    model: 'claude-sonnet-5',
    maxTurns: 4,
  });
  await audit.close();

  return JSON.stringify(requests.at(-1)?.messages ?? []);
}

describe('the Surveyor path sandbox', () => {
  it('refuses to read a symlink that leaves the repository', async () => {
    const { root } = await repoWithEscapingSymlink();

    const transcript = await survey(root, [toolUse('read_file', { file: 'notes.txt' }, 'read-1')]);

    expect(transcript).not.toContain(CANARY);
    expect(transcript).toContain('outside the repository');
  });

  it('refuses to read through a symlinked directory', async () => {
    const { root } = await repoWithEscapingSymlink();

    const transcript = await survey(root, [
      toolUse('read_file', { file: 'elsewhere/secrets.txt' }, 'read-2'),
    ]);

    expect(transcript).not.toContain(CANARY);
    expect(transcript).toContain('outside the repository');
  });

  it('does not grep through a symlink out of the tree', async () => {
    const { root } = await repoWithEscapingSymlink();

    const transcript = await survey(root, [toolUse('grep', { pattern: 'canary' }, 'grep-1')]);

    expect(transcript).not.toContain(CANARY);
    expect(transcript).toContain('No matches.');
  });

  it('still reads an ordinary file inside the repository', async () => {
    const { root } = await repoWithEscapingSymlink();

    const transcript = await survey(root, [toolUse('read_file', { file: 'app.ts' }, 'read-3')]);

    expect(transcript).toContain('export const answer = 42;');
  });

  it('rejects a plain `..` traversal', async () => {
    const { root } = await repoWithEscapingSymlink();

    const transcript = await survey(root, [
      toolUse('read_file', { file: '../secrets.txt' }, 'read-4'),
    ]);

    expect(transcript).not.toContain(CANARY);
    expect(transcript).toContain('outside the repository');
  });
});

describe('the Surveyor grep bound', () => {
  it('rejects an absurdly long pattern rather than compiling it', async () => {
    const root = await tempDir('ballast-grep-');
    await writeFile(path.join(root, 'app.ts'), 'export const answer = 42;\n');

    const transcript = await survey(root, [
      toolUse('grep', { pattern: 'a'.repeat(500) }, 'grep-long'),
    ]);

    expect(transcript).toContain('too long');
  });

  it('does not hang on a catastrophic pattern against a long line', async () => {
    // JavaScript cannot time out a regular expression, so the only defence is
    // the length of the subject. `(a+)+$` against 50KB of "a" would run past
    // the heat death of the universe; bounded to 2KB it returns immediately.
    // The suite timeout is the assertion — remove the slice and this hangs.
    const root = await tempDir('ballast-grep-');
    await writeFile(path.join(root, 'bundle.js'), `${'a'.repeat(50_000)}b\n`);

    const transcript = await survey(root, [toolUse('grep', { pattern: '(a+)+$' }, 'grep-evil')]);

    expect(transcript.length).toBeGreaterThan(0);
  });
});

describe("the Surveyor and Ballast's own output", () => {
  it('hides the output directory from list_files', async () => {
    // A repo that has run Ballast before holds a risk assessment about the very
    // system being surveyed. An agent that reads it stops observing the code and
    // starts recycling an earlier model's conclusions as fresh evidence, which
    // the Examiner downstream cannot distinguish from an observation.
    const root = await tempDir('ballast-selfout-');
    await mkdir(path.join(root, 'ballast'));
    await writeFile(path.join(root, 'ballast', 'risk-assessment.md'), '# Prior conclusions\n');
    await writeFile(path.join(root, 'app.ts'), 'export const answer = 42;\n');

    const audit = await AuditLogger.open({ outputDir: await tempDir('ballast-audit-') });
    const { transport, requests } = scriptedTransport([
      toolUse('list_files', { dir: '.' }, 'ls-1'),
    ]);
    await runSurveyor({
      root,
      surface: SURFACE,
      transport,
      audit,
      model: 'claude-sonnet-5',
      maxTurns: 4,
      outputDir: 'ballast',
    });
    await audit.close();

    const transcript = JSON.stringify(requests.at(-1)?.messages ?? []);
    expect(transcript).toContain('app.ts');
    expect(transcript).not.toContain('ballast/');
  });

  it('still lists the output directory when the caller does not name one', async () => {
    const root = await tempDir('ballast-selfout-');
    await mkdir(path.join(root, 'ballast'));
    await writeFile(path.join(root, 'app.ts'), 'export const answer = 42;\n');

    const transcript = await survey(root, [toolUse('list_files', { dir: '.' }, 'ls-2')]);

    expect(transcript).toContain('ballast/');
  });
});
