import { describe, expect, it } from 'vitest';
import { Citation } from '../schema/classification.js';
import {
  ANNEX_III_CATEGORIES,
  AS_OF,
  citationRefEnum,
  EU_AI_ACT_OBLIGATIONS,
  getAnnexIIICategory,
  getObligation,
  getProvision,
  KNOWLEDGE_BASE,
  KNOWLEDGE_BASE_VERSION,
  NIST_ENTRIES,
  obligationsFor,
  toCitation,
} from './index.js';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  // Guards against 2026-02-31 rolling forward silently.
  return parsed.toISOString().slice(0, 10) === value;
}

describe('provisions', () => {
  it('has a non-trivial number of provisions', () => {
    expect(KNOWLEDGE_BASE.provisions.length).toBeGreaterThan(50);
  });

  it('gives every provision a unique id', () => {
    const ids = KNOWLEDGE_BASE.provisions.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('prefixes every provision id with its framework', () => {
    for (const provision of KNOWLEDGE_BASE.provisions) {
      expect(provision.id.startsWith(`${provision.framework}:`)).toBe(true);
    }
  });

  it('gives every provision a label, title and summary', () => {
    for (const provision of KNOWLEDGE_BASE.provisions) {
      expect(provision.label.length).toBeGreaterThan(0);
      expect(provision.title.length).toBeGreaterThan(0);
      expect(provision.summary.length).toBeGreaterThan(60);
    }
  });

  it('resolves every provision through getProvision', () => {
    for (const provision of KNOWLEDGE_BASE.provisions) {
      expect(getProvision(provision.id)).toBe(provision);
    }
    expect(getProvision('eu-ai-act:art-1000')).toBeUndefined();
  });

  it('covers the articles the compliance matrix depends on', () => {
    const required = [
      'eu-ai-act:art-4',
      'eu-ai-act:art-5',
      'eu-ai-act:art-6',
      'eu-ai-act:art-6-3',
      'eu-ai-act:annex-iii',
      'eu-ai-act:art-9',
      'eu-ai-act:art-10',
      'eu-ai-act:art-11',
      'eu-ai-act:annex-iv',
      'eu-ai-act:art-12',
      'eu-ai-act:art-13',
      'eu-ai-act:art-14',
      'eu-ai-act:art-15',
      'eu-ai-act:art-16',
      'eu-ai-act:art-26',
      'eu-ai-act:art-27',
      'eu-ai-act:art-43',
      'eu-ai-act:art-47',
      'eu-ai-act:art-49',
      'eu-ai-act:art-50',
      'eu-ai-act:art-50-1',
      'eu-ai-act:art-50-2',
      'eu-ai-act:art-50-3',
      'eu-ai-act:art-50-4',
      'eu-ai-act:art-53',
      'eu-ai-act:art-55',
      'eu-ai-act:art-99',
    ];
    for (const id of required) {
      expect(getProvision(id), id).toBeDefined();
    }
  });
});

describe('timeline data', () => {
  it('parses every provision applicableFrom as a valid ISO date', () => {
    for (const provision of KNOWLEDGE_BASE.provisions) {
      if (provision.applicableFrom === undefined) continue;
      expect(isValidIsoDate(provision.applicableFrom), provision.id).toBe(true);
    }
  });

  it('parses every obligation applicableFrom as a valid ISO date', () => {
    for (const obligation of EU_AI_ACT_OBLIGATIONS) {
      if (obligation.applicableFrom === undefined) continue;
      expect(isValidIsoDate(obligation.applicableFrom), obligation.id).toBe(true);
    }
  });

  it('parses asOf as a valid ISO date', () => {
    expect(isValidIsoDate(AS_OF)).toBe(true);
    expect(KNOWLEDGE_BASE.asOf).toBe(AS_OF);
    expect(KNOWLEDGE_BASE.version).toBe(KNOWLEDGE_BASE_VERSION);
  });

  it('records the post-Omnibus high-risk deferral', () => {
    const art9 = getProvision('eu-ai-act:art-9');
    expect(art9?.applicableFrom).toBe('2027-12-02');
    expect(art9?.timelineNote).toMatch(/Omnibus/);
  });

  it('keeps Article 50 transparency on 2 August 2026', () => {
    for (const id of [
      'eu-ai-act:art-50',
      'eu-ai-act:art-50-1',
      'eu-ai-act:art-50-2',
      'eu-ai-act:art-50-3',
      'eu-ai-act:art-50-4',
    ]) {
      expect(getProvision(id)?.applicableFrom, id).toBe('2026-08-02');
    }
  });

  it('keeps prohibitions and AI literacy on 2 February 2025', () => {
    expect(getProvision('eu-ai-act:art-4')?.applicableFrom).toBe('2025-02-02');
    expect(getProvision('eu-ai-act:art-5')?.applicableFrom).toBe('2025-02-02');
  });

  it('keeps GPAI obligations on 2 August 2025', () => {
    expect(getProvision('eu-ai-act:art-53')?.applicableFrom).toBe('2025-08-02');
    expect(getProvision('eu-ai-act:art-55')?.applicableFrom).toBe('2025-08-02');
  });

  it('gives every provision whose date moved a timelineNote', () => {
    const deferred = KNOWLEDGE_BASE.provisions.filter(
      (p) => p.applicableFrom === '2027-12-02' || p.applicableFrom === '2026-12-02',
    );
    expect(deferred.length).toBeGreaterThan(0);
    for (const provision of deferred) {
      expect(provision.timelineNote, provision.id).toBeDefined();
    }
  });

  it('states dates only as data, never inside a summary', () => {
    // Prose is allowed to name dates in `timelineNote`, which exists for that
    // purpose. A bare date inside `summary` would drift silently.
    const yearLike = /\b20\d{2}\b/;
    for (const provision of KNOWLEDGE_BASE.provisions) {
      expect(yearLike.test(provision.summary), provision.id).toBe(false);
    }
    for (const obligation of EU_AI_ACT_OBLIGATIONS) {
      expect(yearLike.test(obligation.requirement), obligation.id).toBe(false);
    }
  });
});

describe('obligations', () => {
  it('has between 30 and 60 obligations', () => {
    expect(EU_AI_ACT_OBLIGATIONS.length).toBeGreaterThanOrEqual(30);
    expect(EU_AI_ACT_OBLIGATIONS.length).toBeLessThanOrEqual(60);
  });

  it('gives every obligation a unique id', () => {
    const ids = EU_AI_ACT_OBLIGATIONS.map((o) => o.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('resolves every obligation provisionId to a provision', () => {
    for (const obligation of EU_AI_ACT_OBLIGATIONS) {
      expect(getProvision(obligation.provisionId), obligation.id).toBeDefined();
    }
  });

  it('resolves every obligation through getObligation', () => {
    for (const obligation of EU_AI_ACT_OBLIGATIONS) {
      expect(getObligation(obligation.id)).toBe(obligation);
    }
    expect(getObligation('eu-ai-act:oblig:nope')).toBeUndefined();
  });

  it('gives every obligation at least one role and a usable evidence hint', () => {
    for (const obligation of EU_AI_ACT_OBLIGATIONS) {
      expect(obligation.appliesToRole.length, obligation.id).toBeGreaterThan(0);
      expect(obligation.evidenceHint.length, obligation.id).toBeGreaterThan(20);
      expect(obligation.requirement.length, obligation.id).toBeGreaterThan(20);
    }
  });

  it('namespaces every obligation id under its framework', () => {
    for (const obligation of EU_AI_ACT_OBLIGATIONS) {
      expect(obligation.id.startsWith('eu-ai-act:oblig:'), obligation.id).toBe(true);
    }
  });
});

describe('obligationsFor', () => {
  it('returns fewer obligations for minimal risk than for high risk', () => {
    const minimal = obligationsFor({ tier: 'minimal' });
    const highRisk = obligationsFor({ tier: 'high-risk' });
    expect(minimal.length).toBeGreaterThan(0);
    expect(minimal.length).toBeLessThan(highRisk.length);
  });

  it('includes the core Chapter III duties for a high-risk provider', () => {
    const ids = obligationsFor({ tier: 'high-risk', role: 'provider' }).map((o) => o.provisionId);
    for (const provisionId of [
      'eu-ai-act:art-9',
      'eu-ai-act:art-10',
      'eu-ai-act:art-11',
      'eu-ai-act:art-14',
    ]) {
      expect(ids, provisionId).toContain(provisionId);
    }
  });

  it('does not hand provider-only duties to a deployer', () => {
    const provisionIds = obligationsFor({ tier: 'high-risk', role: 'deployer' }).map(
      (o) => o.provisionId,
    );
    expect(provisionIds).not.toContain('eu-ai-act:art-11');
    expect(provisionIds).toContain('eu-ai-act:art-26');
  });

  it('includes the Article 50(1) disclosure for a user-facing limited-risk system', () => {
    const ids = obligationsFor({ tier: 'limited', userFacing: true }).map((o) => o.id);
    expect(ids).toContain('eu-ai-act:oblig:art-50-1-disclose-ai-interaction');
  });

  it('omits Article 50 duties when nothing is user-facing', () => {
    const ids = obligationsFor({ tier: 'limited' }).map((o) => o.id);
    expect(ids).not.toContain('eu-ai-act:oblig:art-50-1-disclose-ai-interaction');
  });

  it('adds GPAI duties only when the query says so', () => {
    const without = obligationsFor({ tier: 'limited', role: 'provider' }).map((o) => o.id);
    const withGpai = obligationsFor({ tier: 'limited', role: 'provider', gpai: true }).map(
      (o) => o.id,
    );
    expect(without).not.toContain('eu-ai-act:oblig:art-53-training-content-summary');
    expect(withGpai).toContain('eu-ai-act:oblig:art-53-training-content-summary');
  });

  it('treats a systemic-risk model as also carrying the base GPAI duties', () => {
    const ids = obligationsFor({ role: 'provider', gpaiSystemic: true }).map((o) => o.id);
    expect(ids).toContain('eu-ai-act:oblig:art-53-model-documentation');
    expect(ids).toContain('eu-ai-act:oblig:art-55-model-evaluation');
  });

  it('withholds systemic-risk duties from a non-systemic GPAI model', () => {
    const ids = obligationsFor({ role: 'provider', gpai: true }).map((o) => o.id);
    expect(ids).not.toContain('eu-ai-act:oblig:art-55-model-evaluation');
  });

  it('adds the FRIA only for Annex III high-risk deployers', () => {
    const withAnnex = obligationsFor({
      tier: 'high-risk',
      role: 'deployer',
      annexIii: true,
    }).map((o) => o.id);
    const withoutAnnex = obligationsFor({ tier: 'high-risk', role: 'deployer' }).map((o) => o.id);
    expect(withAnnex).toContain('eu-ai-act:oblig:art-27-fria');
    expect(withoutAnnex).not.toContain('eu-ai-act:oblig:art-27-fria');
  });

  it('omits conditionally triggered obligations when the query establishes nothing', () => {
    // An empty query means "we know nothing about this system yet", which is not
    // the same as "every obligation applies". Obligations gated on GPAI, direct
    // user interaction or an Annex III domain stay out until something
    // establishes those facts, so an unanswered questionnaire cannot produce a
    // matrix demanding GPAI model documentation from a system that has none.
    const all = obligationsFor();
    const conditional = EU_AI_ACT_OBLIGATIONS.filter(
      (o) =>
        o.triggers.gpai === true ||
        o.triggers.gpaiSystemic === true ||
        o.triggers.userFacing === true ||
        o.triggers.annexIii === true,
    );

    expect(conditional.length).toBeGreaterThan(0);
    expect(all.length).toBe(EU_AI_ACT_OBLIGATIONS.length - conditional.length);
    expect(all.map((o) => o.id)).not.toContain(conditional[0]?.id);
  });
});

describe('citationRefEnum', () => {
  it('is non-empty', () => {
    expect(citationRefEnum().options.length).toBeGreaterThan(0);
  });

  it('contains exactly the knowledge base provision ids', () => {
    const options = citationRefEnum().options;
    expect(options.length).toBe(KNOWLEDGE_BASE.provisions.length);
    expect(new Set(options).size).toBe(options.length);
  });

  it('resolves every enum member through getProvision', () => {
    for (const ref of citationRefEnum().options) {
      expect(getProvision(ref), ref).toBeDefined();
    }
  });

  it('rejects an id that is not in the knowledge base', () => {
    const parsed = citationRefEnum().safeParse('eu-ai-act:art-50-99');
    expect(parsed.success).toBe(false);
  });

  it('accepts a real id', () => {
    expect(citationRefEnum().safeParse('eu-ai-act:art-50-1').success).toBe(true);
    expect(citationRefEnum().safeParse('nist-ai-rmf:GOVERN-1.1').success).toBe(true);
  });
});

describe('toCitation', () => {
  it('builds a schema-valid citation for an AI Act provision', () => {
    const citation = toCitation(
      'eu-ai-act:art-50-1',
      'The product ships a customer-facing chatbot.',
    );
    expect(Citation.safeParse(citation).success).toBe(true);
    expect(citation.framework).toBe('eu-ai-act');
    expect(citation.label).toBe('AI Act Art. 50(1)');
  });

  it('builds a schema-valid citation for a NIST entry', () => {
    const citation = toCitation('nist-ai-rmf:MAP-1.1', 'Intended purpose is undocumented.');
    expect(Citation.safeParse(citation).success).toBe(true);
    expect(citation.framework).toBe('nist-ai-rmf');
  });

  it('throws on an unknown provision id', () => {
    expect(() => toCitation('eu-ai-act:art-nope', 'x')).toThrow(/Unknown provision id/);
  });
});

describe('Annex III', () => {
  it('has all eight categories, numbered 1 to 8', () => {
    expect(ANNEX_III_CATEGORIES.length).toBe(8);
    expect(ANNEX_III_CATEGORIES.map((c) => c.number)).toEqual([
      '1',
      '2',
      '3',
      '4',
      '5',
      '6',
      '7',
      '8',
    ]);
  });

  it('gives every category a unique id, a description and examples', () => {
    const ids = ANNEX_III_CATEGORIES.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const category of ANNEX_III_CATEGORIES) {
      expect(getAnnexIIICategory(category.id)).toBe(category);
      expect(category.description.length, category.id).toBeGreaterThan(80);
      expect(category.examples.length, category.id).toBeGreaterThanOrEqual(3);
    }
  });

  it('gives the employment category enough examples to drive the demo', () => {
    const employment = getAnnexIIICategory('annex-iii-4');
    expect(employment?.label).toMatch(/Employment/);
    expect(employment?.examples.length).toBeGreaterThanOrEqual(5);
  });
});

describe('NIST AI RMF', () => {
  it('covers all four core functions', () => {
    const functions = NIST_ENTRIES.filter((e) => e.level === 'function').map((e) => e.ref);
    expect(functions.sort()).toEqual(['GOVERN', 'MANAGE', 'MAP', 'MEASURE']);
  });

  it('covers every category of every function', () => {
    const categories = NIST_ENTRIES.filter((e) => e.level === 'category').map((e) => e.ref);
    for (const ref of [
      'GOVERN-1',
      'GOVERN-2',
      'GOVERN-3',
      'GOVERN-4',
      'GOVERN-5',
      'GOVERN-6',
      'MAP-1',
      'MAP-2',
      'MAP-3',
      'MAP-4',
      'MAP-5',
      'MEASURE-1',
      'MEASURE-2',
      'MEASURE-3',
      'MEASURE-4',
      'MANAGE-1',
      'MANAGE-2',
      'MANAGE-3',
      'MANAGE-4',
    ]) {
      expect(categories, ref).toContain(ref);
    }
  });

  it('flags the framework as voluntary in every summary', () => {
    const nistProvisions = KNOWLEDGE_BASE.provisions.filter((p) => p.framework === 'nist-ai-rmf');
    expect(nistProvisions.length).toBe(NIST_ENTRIES.length);
    for (const provision of nistProvisions) {
      expect(provision.summary, provision.id).toMatch(/voluntary guidance/);
    }
  });

  it('derives every NIST entry ref from its id', () => {
    for (const entry of NIST_ENTRIES) {
      expect(entry.id).toBe(`nist-ai-rmf:${entry.ref}`);
      expect(entry.ref.startsWith(entry.function.toUpperCase())).toBe(true);
    }
  });

  it('contributes no obligations, because it is not law', () => {
    const frameworks = new Set(
      EU_AI_ACT_OBLIGATIONS.map((o) => getProvision(o.provisionId)?.framework),
    );
    expect([...frameworks]).toEqual(['eu-ai-act']);
  });
});
