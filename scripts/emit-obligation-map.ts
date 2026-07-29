/**
 * Generates `docs/which-obligations-apply.md` from the knowledge base.
 *
 * The go-to-market plan calls for one genuinely useful piece of writing: a
 * plain-English map of which EU AI Act obligation lands on which kind of
 * system, and when. Writing that by hand would produce a document that
 * disagrees with the tool within a month.
 *
 * Deriving it from `src/knowledge` instead means the article and the classifier
 * cannot drift apart — the same discipline Ballast asks of its users, applied
 * to its own marketing. If the table below is wrong, the product is wrong too,
 * and one edit fixes both.
 */
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  AS_OF,
  getProvision,
  KNOWLEDGE_BASE,
  KNOWLEDGE_BASE_VERSION,
  obligationsFor,
} from '../src/knowledge/index.js';
import type { Obligation } from '../src/knowledge/types.js';

const repoRoot = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const out = path.join(repoRoot, 'docs/which-obligations-apply.md');

interface Profile {
  title: string;
  description: string;
  query: Parameters<typeof obligationsFor>[0];
}

/** The four shapes most software teams actually are. */
const PROFILES: Profile[] = [
  {
    title: 'A customer-facing chatbot or assistant',
    description:
      'People interact with it directly and know they are talking to software. It answers questions, ' +
      'drafts text, or helps someone complete a task. It does not decide anything about them.',
    query: { tier: 'limited', role: 'deployer', userFacing: true },
  },
  {
    title: 'An internal tool that summarises or drafts',
    description:
      'Used by employees to speed up their own work. No member of the public sees its output, and ' +
      'nothing it produces decides anything about a person.',
    query: { tier: 'minimal', role: 'deployer' },
  },
  {
    title: 'A system that screens, scores or ranks people',
    description:
      'Recruitment, credit, education, essential services, or anything else in Annex III. This is the ' +
      'category most teams underestimate, because the code looks the same as the internal tool above.',
    query: { tier: 'high-risk', role: 'deployer', annexIii: true },
  },
  {
    title: 'You build and distribute the model or system itself',
    description:
      "You place it on the market under your own name, rather than calling somebody else's API. " +
      'Provider obligations are substantially heavier than deployer obligations.',
    query: { tier: 'high-risk', role: 'provider', annexIii: true },
  },
];

function row(obligation: Obligation): string {
  const provision = getProvision(obligation.provisionId);
  const from = obligation.applicableFrom ?? provision?.applicableFrom ?? '—';
  return `| ${escapeCell(obligation.requirement)} | ${provision?.label ?? obligation.provisionId} | ${from} |`;
}

function escapeCell(text: string): string {
  return text.replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim();
}

const euProvisions = KNOWLEDGE_BASE.provisions.filter((p) => p.framework === 'eu-ai-act');

const timeline = euProvisions
  .filter((p) => p.applicableFrom)
  .reduce<Map<string, string[]>>((acc, p) => {
    const date = p.applicableFrom as string;
    acc.set(date, [...(acc.get(date) ?? []), p.label]);
    return acc;
  }, new Map());

/**
 * A bare date is not the whole story for a provision whose date, or wording,
 * has moved — and every one of those moves is already recorded as a
 * `timelineNote` in the knowledge base.
 *
 * Emitting them here rather than writing them by hand is the point of
 * generating this page at all. A hand-added qualification would survive exactly
 * until the next `pnpm generate`, and a reader would have no way to tell which
 * paragraphs the tool still stands behind.
 */
const qualifications = [
  ...euProvisions
    .filter((p) => p.timelineNote)
    .reduce<Map<string, string[]>>((acc, p) => {
      const note = p.timelineNote as string;
      acc.set(note, [...(acc.get(note) ?? []), p.label]);
      return acc;
    }, new Map()),
]
  // The same deferral note is attached to every provision it moved. Repeating
  // it eighteen times would be accurate and unreadable, so identical notes are
  // stated once against the list of provisions they cover.
  .map(([note, labels]) =>
    labels.length > 3
      ? `- ${note}\n\n  Affects ${labels.length} provisions: ${labels.join(', ')}.`
      : `- **${labels.join(', ')}** — ${note}`,
  );

const sections = PROFILES.map((profile) => {
  const obligations = obligationsFor(profile.query);
  return [
    `### ${profile.title}`,
    '',
    profile.description,
    '',
    obligations.length === 0
      ? 'No obligations in the knowledge base attach to this profile on its own.'
      : [
          `**${obligations.length} obligations attach.**`,
          '',
          '| What you must do | Provision | Applies from |',
          '| --- | --- | --- |',
          ...obligations.map(row),
        ].join('\n'),
  ].join('\n');
}).join('\n\n');

const document = `# Which EU AI Act obligations apply to your system, and when

*Generated from the Ballast knowledge base, version ${KNOWLEDGE_BASE_VERSION}, as of ${AS_OF}.
Not legal advice — see [regulatory-notes.md](regulatory-notes.md) for scope and limits.*

Most teams asking "are we compliant?" are really asking two narrower questions: which obligations
attach to the thing we built, and how long have we got. The answer turns on a handful of facts about
the system — whether people interact with it, whether it decides something about a person, and whether
you built the model or are calling someone else's.

This page is generated from the same data [Ballast](https://github.com/theogandolphe/ballast) uses to
classify a codebase. If it is wrong, the tool is wrong in the same way, and one edit fixes both.

## The dates

${[...timeline.entries()]
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([date, labels]) => `- **${date}** — ${[...new Set(labels)].join(', ')}`)
  .join('\n')}

### What those dates do not tell you

Several of these moved, and one of them kept its date while its wording changed. Most summaries
currently online were written before 27 July 2026 and will tell you otherwise.

${qualifications.join('\n')}

## Find your system

${sections}

## The question that changes everything

Whether a human meaningfully reviews the output before it affects someone.

Two systems can call the same model with the same prompt and land in different tiers. A tool that
drafts a rejection email for a recruiter to read, edit and send is assisting a human decision. The same
tool wired to send automatically below a score threshold is making one. The second is the harder
position, and it is usually reached by a one-line change that no compliance review ever saw.

That is the entire argument for keeping this classification next to the code rather than in a document
somebody updates quarterly.

## Working it out for your own repository

\`\`\`bash
git clone https://github.com/theogandolphe/ballast && cd ballast && pnpm install && pnpm build

node dist/cli/index.mjs init      # nine questions a scanner cannot answer for you
node dist/cli/index.mjs scan      # what the code actually calls
node dist/cli/index.mjs classify  # the proposal, with citations, for you to confirm
\`\`\`

Not on npm yet, so there is no \`npx\` shortcut to offer.
`;

await writeFile(out, document);
console.log(`Wrote ${path.relative(repoRoot, out)}`);
