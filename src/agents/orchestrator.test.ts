import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { RiskClassification } from '../schema/classification.js';
import type { SystemContext } from '../schema/manifest.js';
import type { AISurface, Finding } from '../schema/surface.js';
import { buildComplianceMatrix, type PipelineDeps, runGeneratePipeline } from './orchestrator.js';
import type { SurveyorReport } from './roles/surveyor.js';
import { AuditLogger } from './runtime/audit.js';
import type { ModelTransport, NormalizedRequest, NormalizedResponse } from './runtime/transport.js';

/**
 * A transport that answers each role from a script.
 *
 * The critic loop is only reachable through the real pipeline, so it is
 * exercised end to end rather than by exporting the private helper for the
 * convenience of a test. What is asserted here is behaviour a reader of the
 * README is entitled to rely on: that the Examiner's objections force a
 * revision, that the loop is bounded, and that an objection which survives the
 * budget is surfaced rather than dropped.
 */
class ScriptedTransport implements ModelTransport {
  readonly kind = 'replay';
  readonly requests: NormalizedRequest[] = [];
  private readonly counts = new Map<string, number>();

  constructor(private readonly script: Record<string, unknown[]>) {}

  requestHash(): string {
    return 'test-hash';
  }

  async complete(req: NormalizedRequest): Promise<NormalizedResponse> {
    // Snapshot the messages: callStructured appends to the array it was given,
    // so a stored reference would show every attempt the final conversation.
    this.requests.push({ ...req, messages: structuredClone(req.messages) });

    const turn = this.counts.get(req.role) ?? 0;
    this.counts.set(req.role, turn + 1);

    const forRole = this.script[req.role];
    if (!forRole) throw new Error(`no script for role ${req.role}`);
    // Repeat the last scripted answer once a role runs past its script.
    const payload = forRole[Math.min(turn, forRole.length - 1)];

    return {
      content: [
        {
          type: 'tool_use',
          id: `t${turn}`,
          name: 'submit_result',
          input: payload,
          caller: { type: 'direct' },
        },
      ],
      stopReason: 'tool_use',
      usage: { inputTokens: 10, outputTokens: 10 },
      model: req.model,
    };
  }

  callsFor(role: string): number {
    return this.counts.get(role) ?? 0;
  }
}

function finding(overrides: Partial<Finding> & Pick<Finding, 'id'>): Finding {
  return {
    detector: 'model-ids',
    category: 'model-id',
    file: 'src/screen.ts',
    evidence: "model: 'gpt-4o'",
    confidence: 'high',
    model: { id: 'gpt-4o', vendor: 'openai' },
    ...overrides,
  };
}

const SURFACE: AISurface = {
  ballastVersion: 'test',
  repo: { root: '/repo' },
  findings: [finding({ id: 'f1' })],
  surfaceHash: 'surface-hash',
  skipped: [],
};

const SYSTEM: SystemContext = {
  name: 'Resume Screener',
  purpose: 'Scores job applications.',
  owner: 'Talent team',
  domain: 'employment',
  affectedPersons: 'Job applicants',
  decisionImpact: 'automated-decision',
  jurisdictions: ['EU'],
  userFacing: false,
  deploymentStage: 'production',
};

const SURVEY: SurveyorReport = {
  dataFlows: [],
  decisionPaths: [],
  personalDataInPrompts: { present: true, kinds: ['CV contents'], evidence: [] },
  toolCapabilities: [],
  safeguards: [],
  unknowns: ['Whether a recruiter reviews rejections'],
  filesRead: ['src/screen.ts'],
};

function classification(status: RiskClassification['status']): RiskClassification {
  return {
    schemaVersion: '1',
    status,
    surfaceHash: 'surface-hash',
    euAiAct: {
      tier: 'high-risk',
      annexIiiCategory: 'annex-iii-4',
      rationale: 'Screens job applications.',
      citations: [
        {
          framework: 'eu-ai-act',
          ref: 'eu-ai-act:art-6',
          label: 'AI Act Art. 6',
          relevance: 'Annex III classification.',
        },
      ],
      gpai: { applies: false, systemic: false, rationale: 'Calls a third-party API.' },
      actorRole: { role: 'deployer', rationale: 'Uses a model it did not place on the market.' },
    },
    nist: [],
    assumptions: [],
    openQuestions: [],
    evidence: [{ kind: 'finding', ref: 'f1' }],
    confirmation:
      status === 'confirmed' ? { by: 'tester', at: '2026-07-28T00:00:00.000Z' } : undefined,
  };
}

const DRAFT_ASSESSMENT = {
  systemName: 'Resume Screener',
  summary: 'Scores applications against a role description.',
  risks: [],
  openQuestions: [],
  methodology: 'Derived from the static scan and the surveyor report.',
};

const MODEL_CARD = {
  modelId: 'gpt-4o',
  vendor: 'openai',
  intendedUse: 'Scoring applications.',
  outOfScopeUse: 'Any use outside recruitment.',
  inputs: 'Application text.',
  outputs: 'A score.',
  locations: ['src/screen.ts'],
  limitations: [],
  risks: [],
  humanOversight: 'None found in the code.',
  sections: [],
};

const APPROVE = { verdict: 'approve', issues: [] };

function revise(severity: 'blocking' | 'advisory') {
  return {
    verdict: 'revise',
    issues: [
      {
        location: 'summary',
        claim: 'A recruiter reviews every rejection.',
        problem: 'Nothing in the findings shows a human review step.',
        severity,
      },
    ],
  };
}

describe('runGeneratePipeline', () => {
  let outputDir: string;
  let audit: AuditLogger;

  beforeEach(async () => {
    outputDir = await mkdtemp(path.join(tmpdir(), 'ballast-orch-'));
    audit = await AuditLogger.open({ outputDir, sessionId: 'test-session' });
  });

  afterEach(async () => {
    await audit.close();
    await rm(outputDir, { recursive: true, force: true });
  });

  function deps(transport: ModelTransport, maxCriticIterations = 2): PipelineDeps {
    return {
      root: '/repo',
      transport,
      audit,
      model: 'test-model',
      sessionId: 'test-session',
      maxSurveyorTurns: 4,
      maxCriticIterations,
    };
  }

  function input(status: RiskClassification['status'] = 'confirmed') {
    return {
      surface: SURFACE,
      system: SYSTEM,
      survey: SURVEY,
      classification: classification(status),
    };
  }

  it('refuses to write documents from an unconfirmed classification', async () => {
    // The human gate. A machine may propose a legal classification; documents
    // are only written once a person has accepted one.
    const transport = new ScriptedTransport({ drafter: [DRAFT_ASSESSMENT], examiner: [APPROVE] });

    await expect(runGeneratePipeline(deps(transport), input('proposed'))).rejects.toThrow(
      /unconfirmed classification/i,
    );
    expect(transport.callsFor('drafter')).toBe(0);
  });

  it('refuses when the classification was rejected', async () => {
    const transport = new ScriptedTransport({ drafter: [DRAFT_ASSESSMENT], examiner: [APPROVE] });

    await expect(runGeneratePipeline(deps(transport), input('rejected'))).rejects.toThrow(
      /unconfirmed classification/i,
    );
  });

  it('accepts a draft the Examiner approves without asking for a revision', async () => {
    const transport = new ScriptedTransport({
      drafter: [DRAFT_ASSESSMENT, MODEL_CARD],
      examiner: [APPROVE],
    });

    const result = await runGeneratePipeline(deps(transport), input());

    expect(result.unresolved).toHaveLength(0);
    expect(result.modelCards).toHaveLength(1);
    // Two documents drafted (assessment + one model card), each examined once.
    expect(transport.callsFor('drafter')).toBe(2);
    expect(transport.callsFor('examiner')).toBe(2);
  });

  it('redrafts when the Examiner raises a blocking issue, then accepts', async () => {
    const transport = new ScriptedTransport({
      drafter: [DRAFT_ASSESSMENT, DRAFT_ASSESSMENT, MODEL_CARD],
      examiner: [revise('blocking'), APPROVE],
    });

    const result = await runGeneratePipeline(deps(transport), input());

    expect(result.unresolved).toHaveLength(0);
    // The objection is fed back to the drafter rather than being logged and ignored.
    const revision = transport.requests.filter((r) => r.role === 'drafter')[1];
    expect(JSON.stringify(revision?.messages)).toContain('Nothing in the findings shows a human');
  });

  it('does not redraft for advisory-only objections', async () => {
    // Advisory issues weaken a document without making it false. Spending a
    // paid revision on one would train the pipeline to optimise for the critic.
    const transport = new ScriptedTransport({
      drafter: [DRAFT_ASSESSMENT, MODEL_CARD],
      examiner: [revise('advisory')],
    });

    const result = await runGeneratePipeline(deps(transport), input());

    // No redraft is spent, but the objection is still reported. An advisory
    // issue is not an approval, and a pipeline that swallowed it would present
    // an unapproved draft as an approved one.
    expect(transport.callsFor('drafter')).toBe(2);
    expect(result.unresolved).toHaveLength(2);
    expect(result.unresolved.every((i) => i.severity === 'advisory')).toBe(true);
  });

  it('surfaces objections that survive the revision budget instead of dropping them', async () => {
    const transport = new ScriptedTransport({
      drafter: [DRAFT_ASSESSMENT, DRAFT_ASSESSMENT, MODEL_CARD, MODEL_CARD],
      examiner: [revise('blocking')],
    });

    const result = await runGeneratePipeline(deps(transport, 2), input());

    expect(result.unresolved.length).toBeGreaterThan(0);
    expect(result.unresolved[0]?.location).toContain('risk assessment');
    expect(result.unresolved[0]?.severity).toBe('blocking');
  });

  it('writes surviving objections into the risk assessment, not just the terminal', async () => {
    // Printing a disputed claim to stdout and then shipping a document that
    // reads as settled is precisely the laundering of uncertainty the Examiner
    // exists to prevent. The dispute has to travel with the document.
    const transport = new ScriptedTransport({
      drafter: [DRAFT_ASSESSMENT, DRAFT_ASSESSMENT, MODEL_CARD, MODEL_CARD],
      examiner: [revise('blocking')],
    });

    const result = await runGeneratePipeline(deps(transport, 2), input());

    expect(result.riskAssessment.openQuestions.join(' ')).toContain(
      'Nothing in the findings shows a human review step',
    );
  });

  it('shows the Examiner the same config answers the Drafter may cite', async () => {
    // The Drafter is told it may cite `config:<field>`. A live run had the
    // Examiner flag one of those citations as fabricated, correctly, because
    // its own brief listed only findings. A critic judging against a smaller
    // evidence set than the writer was given accuses true statements of being
    // invented, spends a revision doing it, and pressures the Drafter into
    // deleting something correct.
    const transport = new ScriptedTransport({
      drafter: [DRAFT_ASSESSMENT, MODEL_CARD],
      examiner: [APPROVE],
    });

    await runGeneratePipeline(deps(transport), input());

    const examinerBrief = JSON.stringify(
      transport.requests.find((r) => r.role === 'examiner')?.messages ?? [],
    );

    expect(examinerBrief).toContain('config:decisionImpact = automated-decision');
    expect(examinerBrief).toContain('config:userFacing = false');
    expect(examinerBrief).toContain('config:domain = employment');
  });

  it('does not clutter the document with advisory objections', async () => {
    const transport = new ScriptedTransport({
      drafter: [DRAFT_ASSESSMENT, MODEL_CARD],
      examiner: [revise('advisory')],
    });

    const result = await runGeneratePipeline(deps(transport), input());

    expect(result.riskAssessment.openQuestions).toHaveLength(0);
  });

  it('bounds the critic loop rather than arguing with the Examiner forever', async () => {
    const transport = new ScriptedTransport({
      drafter: [DRAFT_ASSESSMENT, DRAFT_ASSESSMENT, MODEL_CARD, MODEL_CARD],
      examiner: [revise('blocking')],
    });

    await runGeneratePipeline(deps(transport, 2), input());

    // Two documents against a permanently unsatisfied critic. Each gets
    // `maxCriticIterations` examinations and one fewer redraft, because the
    // final examination has no revision left to spend. An unbounded loop
    // against a paid API is its own hazard.
    expect(transport.callsFor('examiner')).toBe(4);
    expect(transport.callsFor('drafter')).toBe(4);
  });

  it('spends exactly one more examination when the budget is raised', async () => {
    const transport = new ScriptedTransport({
      drafter: [
        DRAFT_ASSESSMENT,
        DRAFT_ASSESSMENT,
        DRAFT_ASSESSMENT,
        MODEL_CARD,
        MODEL_CARD,
        MODEL_CARD,
      ],
      examiner: [revise('blocking')],
    });

    await runGeneratePipeline(deps(transport, 3), input());

    expect(transport.callsFor('examiner')).toBe(6);
  });

  it('keeps the model id the caller asked for, not the one the agent echoed back', async () => {
    // A live run returned `gpt-4o (src/extraction.ts:7)` as the modelId. That
    // becomes the card's filename, so the file landed beside the real one
    // rather than replacing it, and the stale card survived the next run.
    const transport = new ScriptedTransport({
      drafter: [DRAFT_ASSESSMENT, { ...MODEL_CARD, modelId: 'gpt-4o (src/screen.ts:1)' }],
      examiner: [APPROVE],
    });

    const result = await runGeneratePipeline(deps(transport), input());

    expect(result.modelCards[0]?.modelId).toBe('gpt-4o');
  });

  it('writes one model card per distinct model in the surface', async () => {
    const surface: AISurface = {
      ...SURFACE,
      findings: [
        finding({ id: 'f1' }),
        finding({ id: 'f2', model: { id: 'claude-sonnet-5', vendor: 'anthropic' } }),
        finding({ id: 'f3' }),
      ],
    };
    const transport = new ScriptedTransport({
      drafter: [DRAFT_ASSESSMENT, MODEL_CARD, MODEL_CARD],
      examiner: [APPROVE],
    });

    const result = await runGeneratePipeline(deps(transport), { ...input(), surface });

    expect(result.modelCards).toHaveLength(2);
  });
});

describe('buildComplianceMatrix', () => {
  it('is derived from the knowledge base rather than written by a model', () => {
    const matrix = buildComplianceMatrix(classification('confirmed'), SURFACE, SYSTEM);

    expect(matrix.entries.length).toBeGreaterThan(0);
    // Version and date both. The version is year and month, so on its own it
    // cannot distinguish two corpora corrected in the same month — which is the
    // drift this tool exists to catch, showing up in its own output.
    expect(matrix.knowledgeBaseVersion).toMatch(/^\d{4}\.\d{2} \(as of \d{4}-\d{2}-\d{2}\)$/);
    for (const entry of matrix.entries) {
      expect(entry.citation.ref).toMatch(/^eu-ai-act:/);
      expect(entry.description).not.toBe('');
    }
  });

  it('gives a high-risk system more obligations than a minimal-risk one', () => {
    const high = classification('confirmed');
    const minimal = classification('confirmed');
    minimal.euAiAct.tier = 'minimal';
    minimal.euAiAct.annexIiiCategory = undefined;

    expect(buildComplianceMatrix(high, SURFACE, SYSTEM).entries.length).toBeGreaterThan(
      buildComplianceMatrix(minimal, SURFACE, SYSTEM).entries.length,
    );
  });

  it('never reports an obligation as met on no evidence', () => {
    // A matrix that quietly claims compliance it cannot demonstrate is worse
    // than no matrix. Absence of evidence must read as `unknown`.
    const matrix = buildComplianceMatrix(classification('confirmed'), SURFACE, SYSTEM);

    for (const entry of matrix.entries) {
      if (entry.evidence.length === 0) expect(entry.status).toBe('unknown');
    }
    expect(matrix.summary.met).toBe(0);
  });

  it('counts its summary consistently with its entries', () => {
    const matrix = buildComplianceMatrix(classification('confirmed'), SURFACE, SYSTEM);
    const { met, partial, missing, unknown, applicable } = matrix.summary;

    expect(met + partial + missing + unknown).toBe(matrix.entries.length);
    expect(applicable).toBe(matrix.entries.filter((e) => e.applicability === 'applies').length);
  });

  it('carries the surface hash so a matrix can be tied to the scan it describes', () => {
    expect(buildComplianceMatrix(classification('confirmed'), SURFACE, SYSTEM).surfaceHash).toBe(
      'surface-hash',
    );
  });

  it('cites an artifact only against the article it actually documents', () => {
    // Evidence used to be attached by substring, so `art-9` also matched
    // `art-99` — penalties — and any obligation added under it would have
    // arrived pre-supplied with a risk assessment as proof of compliance.
    const matrix = buildComplianceMatrix(classification('confirmed'), SURFACE, SYSTEM);

    const artifactRefs = new Map([
      ['eu-ai-act:art-9', 'ballast/risk-assessment.md'],
      ['eu-ai-act:art-11', 'ballast/manifest.yaml'],
      ['eu-ai-act:art-12', 'ballast/audit-log.jsonl'],
    ]);

    for (const entry of matrix.entries) {
      const cited = entry.evidence.filter((e) => e.kind === 'artifact').map((e) => e.ref);
      const expected = artifactRefs.get(entry.citation.ref);
      expect(cited).toEqual(expected ? [expected] : []);
    }
  });
});
