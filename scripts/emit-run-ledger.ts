/**
 * Emits the run ledger fragment for the landing page from the committed
 * cassettes.
 *
 * The page claims every figure on it comes from a real run. It shipped once
 * with a line number hand-copied from a file two lines shorter than the
 * reference, which nobody reading it could have caught. So the ledger is
 * generated: if a number on the page is wrong, the cassette is wrong, and there
 * is no third possibility.
 *
 * Inlines the fragment into `site/index.html` between the LEDGER markers.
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

/** What the agent did on this turn, in as few words as the row allows. */
function action(entry: Entry): string {
  const blocks = entry.response.content.filter((b) => b.type === 'tool_use');
  const tools = blocks.filter((b) => b.name !== 'submit_result');

  if (tools.length > 0) {
    return tools
      .map((b) => {
        const first = Object.values(b.input ?? {})[0];
        return `${b.name}(${typeof first === 'string' ? first : ''})`;
      })
      .join(' ');
  }

  const submitted = blocks.find((b) => b.name === 'submit_result')?.input;
  if (!submitted) return 'thinking';

  if (entry.role === 'pilot') {
    const eu = submitted as { tier?: string; actorRole?: { role?: string } };
    return `tier: ${eu.tier} · actor role: ${eu.actorRole?.role}`;
  }
  if (entry.role === 'examiner') {
    const rep = submitted as { verdict?: string; issues?: { severity: string }[] };
    const blocking = (rep.issues ?? []).filter((i) => i.severity === 'blocking').length;
    return `${rep.verdict}${blocking > 0 ? ` · ${blocking} blocking` : ''}`;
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

function rows(entries: Entry[], stage: string): string {
  return entries
    .map((e) => {
      const { inputTokens, outputTokens } = e.response.usage;
      const cells = [
        `<span class="lg__seq">${stage} ${String(e.seq).padStart(2, '0')}</span>`,
        `<span class="lg__role lg__role--${e.role}">${e.role}</span>`,
        `<span class="lg__hash">${e.requestHash.slice(0, 12)}</span>`,
        `<span class="lg__tok">${n(inputTokens)} → ${n(outputTokens)}</span>`,
        `<span class="lg__act">${action(e).replace(/&/g, '&amp;').replace(/</g, '&lt;')}</span>`,
      ];
      return `      <li class="lg__row">${cells.join('')}</li>`;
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

// The whole block, container included, so the summary sits outside the scroll
// area and lines up with the prose either side of it.
// Derived, not asserted. An earlier version hard-coded "4 schema retries · 5
// examinations · 1 redraft" into this template; when the cassettes were
// re-recorded those numbers silently became fiction on a page whose whole claim
// is that its figures come from the run. Only what the transcript proves.
const examinations = generate.filter((e) => e.role === 'examiner').length;

/**
 * Draught readings: what the run had consumed by the end of each stage.
 *
 * These are stamped in the left gutter as the page scrolls through the load
 * line. They exist to be checked — a reader can add up the ledger rows below
 * and get the same numbers — so they are computed here rather than chosen for
 * how they look.
 */
function draughts(): string {
  const all = [...classify, ...generate];
  let cin = 0;
  let cout = 0;
  const at: Record<string, string> = {};
  // Indexing a tuple-less array is `T | undefined` under noUncheckedIndexedAccess.
  // `all` is exactly these two arrays concatenated, so the lookup cannot miss —
  // but asserting that with `!` would be the kind of claim this project keeps
  // telling other people not to make.
  const stageOf = (i: number): string =>
    (i < classify.length ? classify[i]?.role : generate[i - classify.length]?.role) ?? 'unknown';

  all.forEach((e, i) => {
    cin += e.response.usage.inputTokens;
    cout += e.response.usage.outputTokens;
    const next = i + 1 < all.length ? stageOf(i + 1) : null;
    // Record at each role boundary: the last call before the baton passes.
    if (next !== stageOf(i)) {
      const cost = (cin / 1e6) * 3 + (cout / 1e6) * 15;
      at[stageOf(i)] =
        `${String(i + 1).padStart(2, '0')} calls · ${n(cin + cout)} tok · $${cost.toFixed(2)}`;
    }
  });
  return JSON.stringify(at);
}

const fragment = `<!-- biome-ignore lint/a11y/noNoninteractiveTabindex: the ledger scrolls
         horizontally on narrow screens; WCAG 2.1.1 requires keyboard access to it. -->
    <!-- biome-ignore lint/a11y/useSemanticElements: scroll container, not a landmark. -->
    <div class="lg__wrap" tabindex="0" role="region" aria-label="Ledger of all model calls in the recorded run">
      <ul class="lg">
${rows(classify, 'classify')}
${rows(generate, 'generate')}
      </ul>
    </div>

    <p class="lg__total">${totals.calls} calls · ${n(totals.input)} in → ${n(totals.output)} out · ~$${cost.toFixed(2)} · ${examinations} examinations</p>
    <script id="draughts" type="application/json">${draughts()}</script>`;

// Inlined rather than written as a separate file: the published page has no
// build step and no fetch, so the fragment has nowhere else to live.
const indexPath = path.join(repoRoot, 'site/index.html');
const index = await readFile(indexPath, 'utf8');
const start = '<!-- LEDGER:START -->';
const end = '<!-- LEDGER:END -->';
if (index.includes(start) && index.includes(end)) {
  const before = index.slice(0, index.indexOf(start) + start.length);
  const after = index.slice(index.indexOf(end));
  await writeFile(indexPath, `${before}\n    ${fragment}\n    ${after}`);
  console.log(`Inlined ledger: ${totals.calls} calls, ~$${cost.toFixed(2)}`);
} else {
  throw new Error('site/index.html has no LEDGER:START / LEDGER:END markers to inline into.');
}
