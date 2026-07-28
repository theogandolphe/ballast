/**
 * Emits the run ledger and totals for the landing page from the committed
 * cassettes.
 *
 * The page claims every figure on it comes from a real run. It shipped once
 * with a line number hand-copied from a file two lines shorter than the
 * reference, which nobody reading it could have caught. So the ledger is
 * generated: if a number on the page is wrong, the cassette is wrong, and there
 * is no third possibility.
 *
 * Inlines the rows between the LEDGER markers in `site/index.html` and the
 * summary between the TOTALS markers.
 */
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(fileURLToPath(new URL('..', import.meta.url)));

interface Entry {
  seq: number;
  role: string;
  requestHash: string;
  response: {
    content: { type: string; name?: string; input?: Record<string, unknown> }[];
    usage: { inputTokens: number; outputTokens: number };
  };
}

async function read(name: string): Promise<Entry[]> {
  const raw = await readFile(path.join(repoRoot, 'assets/demo-cassettes', name), 'utf8');
  return raw
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l) as Entry);
}

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const base = (f: string) => f.split('/').pop() ?? f;

/** What the agent did on this turn, in as few words as the row allows. */
function action(entry: Entry): string {
  const blocks = entry.response.content.filter((b) => b.type === 'tool_use');
  const tools = blocks.filter((b) => b.name !== 'submit_result');

  if (tools.length > 0) {
    // Group by tool so a turn that read five files reads as one phrase rather
    // than five repetitions of `read_file`.
    const reads: string[] = [];
    const other: string[] = [];
    for (const b of tools) {
      const arg = Object.values(b.input ?? {})[0];
      const text = typeof arg === 'string' ? arg : '';
      if (b.name === 'read_file') reads.push(base(text));
      else other.push(`${b.name}(${text})`);
    }
    const parts = [...other];
    if (reads.length) parts.push(`read ${reads.join(', ')}`);
    return parts.join(' · ');
  }

  const submitted = blocks.find((b) => b.name === 'submit_result')?.input;
  if (!submitted) return 'thinking';

  if (entry.role === 'pilot') {
    const eu = submitted as {
      tier?: string;
      actorRole?: { role?: string };
      assumptions?: unknown[];
    };
    const assumed = (eu.assumptions ?? []).length > 0 ? ' · assumption recorded' : '';
    return `tier: ${eu.tier} · actor role: ${eu.actorRole?.role}${assumed}`;
  }
  if (entry.role === 'examiner') {
    const rep = submitted as { verdict?: string; issues?: { severity: string }[] };
    const issues = rep.issues ?? [];
    const blocking = issues.filter((i) => i.severity === 'blocking').length;
    if (blocking > 0) return `${rep.verdict} · ${blocking} blocking`;
    return issues.length > 0
      ? `${rep.verdict} · advisory notes: ${issues.length}`
      : `${rep.verdict}`;
  }
  if (entry.role === 'drafter') {
    const doc = submitted as { modelId?: string; systemName?: string };
    // The Drafter sometimes echoes a decorated model id. The pipeline pins the
    // caller's id over it; the ledger shows what the model actually returned.
    return doc.modelId ? `model card · ${doc.modelId}` : `risk assessment · ${doc.systemName}`;
  }
  return 'observed the repository';
}

const n = (v: number) => v.toLocaleString('en-US');

/** Amber assignment is per the design handoff, and carried in the markup. */
const ROLE_COLOUR: Record<string, string> = {
  surveyor: 'var(--amber-dim)',
  pilot: 'var(--amber)',
  drafter: 'var(--amber-mid)',
  examiner: 'var(--amber)',
};

function rows(entries: Entry[], stage: string): string {
  return entries
    .map((e) => {
      const { inputTokens, outputTokens } = e.response.usage;
      const colour = ROLE_COLOUR[e.role] ?? 'var(--amber-mid)';
      return (
        `      <div class="lg__row">` +
        `<span class="lg__seq">${stage} ${String(e.seq).padStart(2, '0')}</span>` +
        `<span class="lg__role" style="color:${colour}">${esc(e.role)}</span>` +
        `<span class="lg__hash">${esc(e.requestHash.slice(0, 12))}</span>` +
        `<span class="lg__tok">${n(inputTokens)} → ${n(outputTokens)}</span>` +
        `<span class="lg__act">${esc(action(e))}</span>` +
        `</div>`
      );
    })
    .join('\n');
}

const classify = await read('classify.jsonl');
const generate = await read('generate.jsonl');

const totals = [...classify, ...generate].reduce(
  (acc, e) => ({
    calls: acc.calls + 1,
    input: acc.input + e.response.usage.inputTokens,
    output: acc.output + e.response.usage.outputTokens,
  }),
  { calls: 0, input: 0, output: 0 },
);

// Sonnet list pricing at the time of the run. Stated on the page as approximate.
const cost = (totals.input / 1e6) * 3 + (totals.output / 1e6) * 15;

// Derived, not asserted. An earlier version hard-coded "4 schema retries · 5
// examinations · 1 redraft" into this template; when the cassettes were
// re-recorded those numbers silently became fiction on a page whose whole claim
// is that its figures come from the run.
const examinations = generate.filter((e) => e.role === 'examiner').length;

// Schema retries are not in the cassette — a retry is the pipeline's response to
// what the model returned, and the cassette records the return. This figure
// comes from the audit log the run wrote, which is committed beside the example.
const auditLog = await readFile(
  path.join(repoRoot, 'examples/resume-screener/ballast/audit-log.jsonl'),
  'utf8',
);
const retries = auditLog
  .split('\n')
  .filter(Boolean)
  .map((l) => JSON.parse(l) as { event?: string })
  .filter((e) => e.event === 'validation-retry').length;

const ledger = `${rows(classify, 'classify')}\n${rows(generate, 'generate')}`;

const summary =
  `${totals.calls} CALLS · ${n(totals.input)} → ${n(totals.output)} TOKENS · ~$${cost.toFixed(2)} · ` +
  `${examinations} EXAMINATIONS · ${retries} SCHEMA RETRIES (IN THE AUDIT LOG, NOT ABOVE)`;

const indexPath = path.join(repoRoot, 'site/index.html');
let index = await readFile(indexPath, 'utf8');

function inline(source: string, marker: string, body: string): string {
  const start = `<!-- ${marker}:START -->`;
  const end = `<!-- ${marker}:END -->`;
  if (!source.includes(start) || !source.includes(end)) {
    throw new Error(`site/index.html has no ${marker}:START / ${marker}:END markers.`);
  }
  return (
    source.slice(0, source.indexOf(start) + start.length) +
    `\n${body}\n    ` +
    source.slice(source.indexOf(end))
  );
}

index = inline(index, 'LEDGER', ledger);
index = inline(index, 'TOTALS', `    ${summary}`);
await writeFile(indexPath, index);

console.log(`Ledger: ${totals.calls} calls · ~$${cost.toFixed(2)} · ${retries} retries`);
