import { z } from 'zod';
import type { Citation } from '../schema/classification.js';
import { ANNEX_III_CATEGORIES, EU_AI_ACT_OBLIGATIONS, EU_AI_ACT_PROVISIONS } from './eu-ai-act.js';
import { NIST_ENTRIES, NIST_PROVISIONS } from './nist-ai-rmf.js';
import type {
  AnnexIIICategory,
  KnowledgeBase,
  KnowledgeFramework,
  NistEntry,
  Obligation,
  ObligationQuery,
  Provision,
} from './types.js';

export { ANNEX_III_CATEGORIES, EU_AI_ACT_OBLIGATIONS, EU_AI_ACT_PROVISIONS } from './eu-ai-act.js';
export { NIST_ENTRIES, NIST_PROVISIONS } from './nist-ai-rmf.js';
export * from './types.js';

/**
 * Date-stamped so that an artifact generated last quarter stays interpretable
 * after the law moves. Bump on any content change; the version is written into
 * every compliance matrix.
 */
export const KNOWLEDGE_BASE_VERSION = '2026.07';

/** The date this content was last verified against primary sources. */
export const AS_OF = '2026-07-28';

/**
 * Version and date together, which is what a committed artifact needs.
 *
 * The version is year and month, so two knowledge bases corrected in the same
 * month share it. An artifact stamped only `2026.07` cannot be traced to the
 * corpus that produced it, which is the drift this tool exists to catch,
 * appearing in its own output.
 */
export const KNOWLEDGE_BASE_STAMP = `${KNOWLEDGE_BASE_VERSION} (as of ${AS_OF})`;

const PROVISIONS: Provision[] = [...EU_AI_ACT_PROVISIONS, ...NIST_PROVISIONS];

export const KNOWLEDGE_BASE: KnowledgeBase = {
  version: KNOWLEDGE_BASE_VERSION,
  asOf: AS_OF,
  provisions: PROVISIONS,
  obligations: EU_AI_ACT_OBLIGATIONS,
  annexIii: ANNEX_III_CATEGORIES,
  nist: NIST_ENTRIES,
};

const PROVISIONS_BY_ID = new Map<string, Provision>(PROVISIONS.map((p) => [p.id, p]));
const OBLIGATIONS_BY_ID = new Map<string, Obligation>(EU_AI_ACT_OBLIGATIONS.map((o) => [o.id, o]));
const ANNEX_III_BY_ID = new Map<string, AnnexIIICategory>(
  ANNEX_III_CATEGORIES.map((c) => [c.id, c]),
);
const NIST_BY_ID = new Map<string, NistEntry>(NIST_ENTRIES.map((e) => [e.id, e]));

export function getProvision(id: string): Provision | undefined {
  return PROVISIONS_BY_ID.get(id);
}

export function getObligation(id: string): Obligation | undefined {
  return OBLIGATIONS_BY_ID.get(id);
}

export function getAnnexIIICategory(id: string): AnnexIIICategory | undefined {
  return ANNEX_III_BY_ID.get(id);
}

export function getNistEntry(id: string): NistEntry | undefined {
  return NIST_BY_ID.get(id);
}

/** Every valid citation id, in knowledge-base order. */
export function allProvisionIds(): string[] {
  return PROVISIONS.map((p) => p.id);
}

/**
 * Decide whether a single obligation is switched on by a query.
 *
 * An undefined trigger dimension does not gate. A defined one must match, and
 * an unanswered query field is treated as "not established", so an obligation
 * that requires `gpai` is left out of a query that never mentioned GPAI.
 *
 * The asymmetry is on purpose. Over-reporting obligations costs a reader some
 * rows to dismiss; under-reporting hides one they were supposed to answer for.
 * Tier and role, which a caller always knows, therefore gate strictly, while
 * the boolean flags gate only when the obligation asks for them.
 */
function matches(obligation: Obligation, query: ObligationQuery): boolean {
  const { tiers, gpai, gpaiSystemic, userFacing, annexIii } = obligation.triggers;

  if (query.role !== undefined && !obligation.appliesToRole.includes(query.role)) return false;
  if (tiers !== undefined && query.tier !== undefined && !tiers.includes(query.tier)) return false;
  if (gpai === true && query.gpai !== true && query.gpaiSystemic !== true) return false;
  if (gpaiSystemic === true && query.gpaiSystemic !== true) return false;
  if (userFacing === true && query.userFacing !== true) return false;
  if (annexIii === true && query.annexIii !== true) return false;

  return true;
}

/**
 * The obligations that apply to a system with the given characteristics.
 *
 * This is the spine of the compliance matrix: the classification supplies the
 * tier, role and flags, and this returns exactly the rows that must be
 * answered for.
 */
export function obligationsFor(query: ObligationQuery = {}): Obligation[] {
  return EU_AI_ACT_OBLIGATIONS.filter((o) => matches(o, query));
}

/** The obligations derived from one provision. */
export function obligationsForProvision(provisionId: string): Obligation[] {
  return EU_AI_ACT_OBLIGATIONS.filter((o) => o.provisionId === provisionId);
}

/**
 * The closed enum of citation ids handed to the classification agent.
 *
 * The Pilot's output schema references this, which is what makes it
 * structurally impossible for the model to cite an article that does not
 * exist. Keep it non-empty; an empty enum would silently disable the guard.
 */
export function citationRefEnum() {
  const ids = allProvisionIds();
  const [first, ...rest] = ids;
  if (first === undefined) {
    throw new Error('Knowledge base contains no provisions; the citation enum would be empty.');
  }
  return z.enum([first, ...rest] as [string, ...string[]]);
}

/**
 * The provision list as the classification agent sees it.
 *
 * Rendered rather than passed as JSON because the model reads this as reference
 * material, and the ids have to be quotable verbatim: the same strings appear in
 * the closed enum its output schema enforces. Dates are included because "which
 * obligation applies when" is the question teams are actually stuck on.
 */
export function provisionCatalogue(framework?: KnowledgeFramework): string {
  return PROVISIONS.filter((p) => !framework || p.framework === framework)
    .map((p) => {
      const from = p.applicableFrom ? `  [applies from ${p.applicableFrom}]` : '';
      const note = p.timelineNote ? `\n    Note: ${p.timelineNote}` : '';
      return `${p.id}  ${p.label} — ${p.title}${from}\n    ${p.summary}${note}`;
    })
    .join('\n\n');
}

/** Build a schema-valid `Citation` from a provision id and the agent's rationale. */
export function toCitation(provisionId: string, relevance: string): Citation {
  const provision = getProvision(provisionId);
  if (!provision) {
    throw new Error(`Unknown provision id: ${provisionId}`);
  }
  return {
    framework: provision.framework,
    ref: provision.id,
    label: provision.label,
    relevance,
  };
}
