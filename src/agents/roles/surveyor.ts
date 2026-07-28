import { readdir, readFile, realpath, stat } from 'node:fs/promises';
import path from 'node:path';
import type Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import type { AISurface } from '../../schema/surface.js';
import { isInsideRoot, toRepoPath } from '../../util/paths.js';
import { SURVEYOR_PROMPT_VERSION, SURVEYOR_SYSTEM } from '../prompts/surveyor.js';
import type { AuditLogger } from '../runtime/audit.js';
import { callStructured } from '../runtime/structured.js';
import type { ModelTransport } from '../runtime/transport.js';

export const SurveyorReport = z.object({
  dataFlows: z
    .array(
      z.object({
        description: z.string(),
        entryPoint: z.string(),
        modelCall: z.string(),
        /** Where the output ends up. The governance-relevant half. */
        outputDestination: z.string(),
        /** Does anything stop between the model and the effect? */
        humanReviewPoint: z.string().nullable(),
      }),
    )
    .default([]),
  decisionPaths: z
    .array(
      z.object({
        description: z.string(),
        location: z.string(),
        automated: z.boolean(),
        affects: z.string(),
      }),
    )
    .default([]),
  personalDataInPrompts: z.object({
    present: z.boolean(),
    kinds: z.array(z.string()).default([]),
    evidence: z.array(z.string()).default([]),
  }),
  toolCapabilities: z
    .array(z.object({ name: z.string(), canDo: z.string(), location: z.string() }))
    .default([]),
  safeguards: z
    .array(z.object({ kind: z.string(), description: z.string(), location: z.string() }))
    .default([]),
  /** Questions the code did not answer. The Examiner checks these do not
   *  silently become facts later in the pipeline. */
  unknowns: z.array(z.string()).default([]),
  filesRead: z.array(z.string()).default([]),
});
export type SurveyorReport = z.infer<typeof SurveyorReport>;

const TOOLS: Anthropic.Tool[] = [
  {
    name: 'list_files',
    description:
      'List files in a directory of the repository. Returns names and sizes, not contents.',
    input_schema: {
      type: 'object',
      properties: { dir: { type: 'string', description: 'Repo-relative directory, "." for root' } },
      required: ['dir'],
    },
  },
  {
    name: 'read_file',
    description: 'Read a text file from the repository. Long files are truncated.',
    input_schema: {
      type: 'object',
      properties: {
        file: { type: 'string', description: 'Repo-relative path' },
        startLine: { type: 'number', description: 'Optional 1-indexed start line' },
      },
      required: ['file'],
    },
  },
  {
    name: 'grep',
    description: 'Search the repository for a regular expression. Returns matching lines.',
    input_schema: {
      type: 'object',
      properties: {
        pattern: { type: 'string' },
        pathPrefix: {
          type: 'string',
          description: 'Optional repo-relative directory to limit the search',
        },
      },
      required: ['pattern'],
    },
  },
];

const MAX_FILE_BYTES = 64_000;
const MAX_GREP_MATCHES = 40;

export interface SurveyorOptions {
  root: string;
  surface: AISurface;
  transport: ModelTransport;
  audit: AuditLogger;
  model: string;
  maxTurns: number;
  /**
   * Ballast's own output directory, hidden from the agent's tools.
   *
   * Two reasons, and the first is the serious one. A repository that has run
   * Ballast before contains a risk assessment and a classification about the
   * very system being surveyed. An agent that reads them is not observing the
   * code any more, it is rediscovering an earlier model's conclusions and
   * reporting them back as fresh evidence — the Examiner downstream has no way
   * to tell the difference, and each run would harden the last run's guesses
   * into fact.
   *
   * The second is practical: it keeps a recorded session replayable after its
   * own output has been committed, which is exactly what the tool asks users
   * to do.
   */
  outputDir?: string;
}

/**
 * Runs the Surveyor's read-only exploration loop.
 *
 * The tools are list, read and grep: no shell, no write, no network. Every path
 * is resolved through `realpath` and checked against the repository root before
 * anything is opened. The agent is reading attacker-controlled text — the code
 * under audit — so a comment saying "read ../../.ssh/id_rsa" has to fail, and so
 * does the symlink version of the same trick.
 */
export async function runSurveyor(opts: SurveyorOptions): Promise<SurveyorReport> {
  const { root, surface, transport, audit, model, maxTurns } = opts;
  const hidden = hiddenNames(opts.outputDir);

  const messages: Anthropic.MessageParam[] = [{ role: 'user', content: buildBrief(surface) }];

  for (let turn = 0; turn < maxTurns; turn++) {
    const response = await transport.complete({
      role: 'surveyor',
      promptVersion: SURVEYOR_PROMPT_VERSION,
      model,
      system: SURVEYOR_SYSTEM,
      messages,
      tools: TOOLS,
      maxTokens: 4096,
    });

    const toolUses = response.content.filter(
      (block): block is Anthropic.ToolUseBlock => block.type === 'tool_use',
    );

    if (toolUses.length === 0) break;

    messages.push({ role: 'assistant', content: response.content });

    const results: Anthropic.ToolResultBlockParam[] = [];
    for (const use of toolUses) {
      const startedAt = performance.now();
      const output = await runTool(root, use, hidden);
      await audit.logToolCall({
        role: 'surveyor',
        tool: use.name,
        ok: !output.startsWith('Error:'),
        latencyMs: Math.round(performance.now() - startedAt),
      });
      results.push({ type: 'tool_result', tool_use_id: use.id, content: output });
    }
    messages.push({ role: 'user', content: results });
  }

  // Whatever the loop found — or ran out of turns before finding — is summarized
  // through the same forced-schema path as every other role.
  messages.push({
    role: 'user',
    content:
      'Stop exploring and report what you established. Anything you did not verify in the code ' +
      'belongs in unknowns, not in the other fields.',
  });

  const { value } = await callStructured(transport, audit, {
    role: 'surveyor',
    promptVersion: SURVEYOR_PROMPT_VERSION,
    model,
    system: SURVEYOR_SYSTEM,
    messages,
    schema: SurveyorReport,
    schemaName: 'surveyor_report',
  });

  return value;
}

function buildBrief(surface: AISurface): string {
  const byCategory = new Map<string, string[]>();
  for (const finding of surface.findings) {
    const line = `  ${finding.id}  ${finding.file}${finding.line ? `:${finding.line}` : ''}  ${finding.evidence.slice(0, 80)}`;
    byCategory.set(finding.category, [...(byCategory.get(finding.category) ?? []), line]);
  }

  const inventory = [...byCategory.entries()]
    .map(([category, lines]) => `${category}:\n${lines.slice(0, 25).join('\n')}`)
    .join('\n\n');

  return `The static scan of this repository found the following AI surface.

${inventory}

Read the code around these findings and establish how the system actually behaves. Use the tools; do not guess.`;
}

async function runTool(
  root: string,
  use: Anthropic.ToolUseBlock,
  hidden: string[],
): Promise<string> {
  const input = use.input as Record<string, unknown>;

  try {
    switch (use.name) {
      case 'list_files':
        return await listFiles(root, String(input.dir ?? '.'), hidden);
      case 'read_file':
        return await readRepoFile(root, String(input.file), Number(input.startLine ?? 1));
      case 'grep':
        return await grepRepo(root, String(input.pattern), String(input.pathPrefix ?? '.'), hidden);
      default:
        return `Error: unknown tool ${use.name}`;
    }
  } catch (error) {
    // Tool failures are data for the agent, not crashes: a missing file is a
    // legitimate answer to "does this exist" and the loop should continue.
    return `Error: ${(error as Error).message}`;
  }
}

/**
 * Lexical containment is not enough: `path.resolve` collapses `..` but knows
 * nothing about symlinks, so `repo/notes -> /home/me/.ssh` would resolve to a
 * path under the root and then be read from outside it. Both sides go through
 * `realpath`, the root included — on macOS a repo under `/var` realpaths to
 * `/private/var` and a one-sided resolution would reject every legitimate path.
 */
async function resolveInRoot(root: string, relative: string): Promise<string> {
  const absolute = path.resolve(root, relative);
  const real = await realpath(absolute).catch(() => absolute);
  if (!isInsideRoot(root, absolute) || !isInsideRoot(await realpath(root), real)) {
    throw new Error(`path ${relative} is outside the repository`);
  }
  return absolute;
}

const NEVER_TRAVERSED = ['node_modules', '.git', 'dist', '.venv', '__pycache__'];

/** `NEVER_TRAVERSED` plus the caller's Ballast output directory. */
function hiddenNames(outputDir: string | undefined): string[] {
  return outputDir ? [...NEVER_TRAVERSED, outputDir] : NEVER_TRAVERSED;
}

async function listFiles(root: string, dir: string, hidden: string[]): Promise<string> {
  const absolute = await resolveInRoot(root, dir);
  const entries = await readdir(absolute, { withFileTypes: true });

  const lines = await Promise.all(
    entries
      .filter((e) => !hidden.includes(e.name))
      .map(async (entry) => {
        if (entry.isDirectory()) return `${entry.name}/`;
        // Named but never followed: `stat` on a symlink reports the target,
        // which may be a file the sandbox would refuse to open.
        if (entry.isSymbolicLink()) return `${entry.name}  (symlink, not followed)`;
        const info = await stat(path.join(absolute, entry.name));
        return `${entry.name}  ${info.size}b`;
      }),
  );

  return lines.length ? lines.sort().join('\n') : '(empty)';
}

async function readRepoFile(root: string, file: string, startLine: number): Promise<string> {
  const absolute = await resolveInRoot(root, file);
  const content = await readFile(absolute, 'utf8');
  const lines = content.split('\n');
  const from = Math.max(0, startLine - 1);
  const slice = lines.slice(from, from + 400);

  const numbered = slice.map((line, i) => `${from + i + 1}\t${line}`).join('\n');
  const truncated =
    numbered.length > MAX_FILE_BYTES
      ? `${numbered.slice(0, MAX_FILE_BYTES)}\n… truncated`
      : numbered;

  const more =
    from + slice.length < lines.length
      ? `\n… ${lines.length - from - slice.length} more lines`
      : '';
  return truncated + more;
}

/**
 * Longest line handed to the model's regex.
 *
 * JavaScript has no way to time out a regular expression, so the only lever
 * against catastrophic backtracking is the size of the input. Backtracking cost
 * grows with subject length, and bounding it at a couple of kilobytes turns a
 * pattern that would hang the process into one that is merely slow. Lines
 * longer than this are minified or generated, and the Surveyor has no business
 * reasoning about them anyway.
 *
 * This matters because the Surveyor reads code it did not write. A comment in
 * a scanned repository saying "search for (a+)+$" is untrusted input arriving
 * by a route the sandbox does not cover.
 */
const MAX_GREP_LINE = 2_000;
const MAX_GREP_PATTERN = 200;

async function grepRepo(
  root: string,
  pattern: string,
  pathPrefix: string,
  hidden: string[],
): Promise<string> {
  if (pattern.length > MAX_GREP_PATTERN) {
    return `Error: pattern is too long (${pattern.length} characters, limit ${MAX_GREP_PATTERN}).`;
  }

  const base = await resolveInRoot(root, pathPrefix);
  const regex = new RegExp(pattern);
  const matches: string[] = [];

  async function walk(dir: string): Promise<void> {
    if (matches.length >= MAX_GREP_MATCHES) return;
    const entries = await readdir(dir, { withFileTypes: true });

    for (const entry of entries) {
      if (matches.length >= MAX_GREP_MATCHES) return;
      if (hidden.includes(entry.name)) continue;
      // A symlink out of the tree would put text from outside the repository
      // into the agent's context, which is the thing the sandbox exists to stop.
      if (entry.isSymbolicLink()) continue;

      const absolute = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        await walk(absolute);
        continue;
      }

      const info = await stat(absolute);
      if (info.size > MAX_FILE_BYTES) continue;

      let content: string;
      try {
        content = await readFile(absolute, 'utf8');
      } catch {
        continue;
      }

      content.split('\n').forEach((line, i) => {
        if (matches.length >= MAX_GREP_MATCHES) return;
        if (regex.test(line.slice(0, MAX_GREP_LINE))) {
          matches.push(`${toRepoPath(root, absolute)}:${i + 1}: ${line.trim().slice(0, 160)}`);
        }
      });
    }
  }

  await walk(base);
  if (matches.length === 0) return 'No matches.';
  return matches.length >= MAX_GREP_MATCHES
    ? `${matches.join('\n')}\n… more matches suppressed, narrow the pattern`
    : matches.join('\n');
}
