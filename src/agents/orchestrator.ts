import { getProvision, KNOWLEDGE_BASE_VERSION, obligationsFor } from '../knowledge/index.js';
import type { Obligation } from '../knowledge/types.js';
import type { RiskClassification } from '../schema/classification.js';
import type { ComplianceMatrix, ComplianceMatrixEntry } from '../schema/compliance.js';
import type { ExaminerReport, ModelCard, RiskAssessment } from '../schema/documents.js';
import type { SystemContext } from '../schema/manifest.js';
import type { AISurface } from '../schema/surface.js';
import { type DrafterContext, draftModelCard, draftRiskAssessment } from './roles/drafter.js';
import { runExaminer } from './roles/examiner.js';
import { runPilot } from './roles/pilot.js';
import { runSurveyor, type SurveyorReport } from './roles/surveyor.js';
import type { AuditLogger } from './runtime/audit.js';
import type { ModelTransport } from './runtime/transport.js';

export interface PipelineDeps {
  root: string;
  transport: ModelTransport;
  audit: AuditLogger;
  model: string;
  sessionId: string;
  maxSurveyorTurns: number;
  maxCriticIterations: number;
  /** Ballast's output directory, hidden from the Surveyor's tools. */
  outputDir?: string;
  onProgress?: (message: string) => void;
}

export interface ClassifyResult {
  survey: SurveyorReport;
  classification: RiskClassification;
}

/**
 * Survey, then classify.
 *
 * The two are separate calls on purpose. The Surveyor is asked only to observe
 * and is told not to draw conclusions; the Pilot reasons from those observations
 * without having spent its attention on file reading. Fusing them produces an
 * agent that decides the answer early and then goes looking for support.
 */
export async function runClassifyPipeline(
  deps: PipelineDeps,
  input: { surface: AISurface; system: SystemContext },
): Promise<ClassifyResult> {
  deps.onProgress?.('Surveyor is reading the code');
  const survey = await runSurveyor({
    root: deps.root,
    surface: input.surface,
    transport: deps.transport,
    audit: deps.audit,
    model: deps.model,
    maxTurns: deps.maxSurveyorTurns,
    outputDir: deps.outputDir,
  });

  deps.onProgress?.('Pilot is classifying the system');
  const classification = await runPilot({
    surface: input.surface,
    system: input.system,
    survey,
    transport: deps.transport,
    audit: deps.audit,
    model: deps.model,
    sessionId: deps.sessionId,
  });

  return { survey, classification };
}

export interface GenerateResult {
  riskAssessment: RiskAssessment;
  modelCards: ModelCard[];
  matrix: ComplianceMatrix;
  /** Issues the Examiner raised that survived the revision budget. */
  unresolved: ExaminerReport['issues'];
}

export async function runGeneratePipeline(
  deps: PipelineDeps,
  input: {
    surface: AISurface;
    system: SystemContext;
    survey: SurveyorReport;
    classification: RiskClassification;
  },
): Promise<GenerateResult> {
  if (input.classification.status !== 'confirmed') {
    throw new Error(
      'Refusing to generate documents from an unconfirmed classification. ' +
        'Run `ballast classify` and accept the proposed classification first.',
    );
  }

  const ctx: DrafterContext = {
    surface: input.surface,
    system: input.system,
    survey: input.survey,
    classification: input.classification,
    transport: deps.transport,
    audit: deps.audit,
    model: deps.model,
  };

  const unresolved: ExaminerReport['issues'] = [];

  deps.onProgress?.('Drafting the risk assessment');
  const assessment = await withExaminer(
    deps,
    ctx,
    'risk assessment',
    (revision) => draftRiskAssessment(ctx, revision),
    unresolved,
  );

  const modelIds = [
    ...new Set(input.surface.findings.flatMap((f) => (f.model ? [f.model.id] : []))),
  ].sort();

  const modelCards: ModelCard[] = [];
  for (const modelId of modelIds) {
    deps.onProgress?.(`Drafting the model card for ${modelId}`);
    modelCards.push(
      await withExaminer(
        deps,
        ctx,
        `model card for ${modelId}`,
        (revision) => draftModelCard(ctx, modelId, revision),
        unresolved,
      ),
    );
  }

  return {
    riskAssessment: {
      ...assessment,
      schemaVersion: '1',
      // An objection the Examiner never withdrew belongs in the document, not
      // only in the terminal output of the run that produced it. Whoever reads
      // the risk assessment six months from now is the person who most needs to
      // know which parts of it were disputed.
      openQuestions: [...assessment.openQuestions, ...unresolvedAsQuestions(unresolved)],
      generatedAt: new Date().toISOString(),
    },
    modelCards,
    matrix: buildComplianceMatrix(input.classification, input.surface, input.system),
    unresolved,
  };
}

function unresolvedAsQuestions(issues: ExaminerReport['issues']): string[] {
  return issues
    .filter((issue) => issue.severity === 'blocking')
    .map((issue) => `Unresolved review finding — ${issue.location}: ${issue.problem}`);
}

/**
 * Draft, examine, revise — with a hard iteration cap.
 *
 * `maxCriticIterations` counts examinations, so the default of two buys one
 * redraft. When the Examiner still objects after the last one, the objections
 * are carried out as unresolved rather than dropped: looping until the critic
 * relents optimises for the critic, and the disagreement is the more useful
 * thing to report.
 */
async function withExaminer<T>(
  deps: PipelineDeps,
  ctx: DrafterContext,
  documentKind: string,
  draft: (revision?: { previous: unknown; report: ExaminerReport }) => Promise<T>,
  unresolved: ExaminerReport['issues'],
): Promise<T> {
  let current = await draft();

  for (let iteration = 0; iteration < deps.maxCriticIterations; iteration++) {
    deps.onProgress?.(`Examiner is reviewing the ${documentKind}`);
    const report = await runExaminer({
      documentKind,
      draft: current,
      surface: ctx.surface,
      system: ctx.system,
      classification: ctx.classification,
      survey: ctx.survey,
      transport: deps.transport,
      audit: deps.audit,
      model: deps.model,
    });

    if (report.verdict === 'approve') return current;

    const blocking = report.issues.filter((i) => i.severity === 'blocking');
    const lastPass = iteration === deps.maxCriticIterations - 1;

    // Only a blocking issue buys a redraft, and only while there is budget left.
    // Every issue on a report that stopped short of `approve` is carried out
    // either way: advisory objections are still objections, and a pipeline that
    // dropped them would present an unapproved draft as an approved one.
    if (blocking.length === 0 || lastPass) {
      unresolved.push(
        ...report.issues.map((i) => ({ ...i, location: `${documentKind}: ${i.location}` })),
      );
      deps.onProgress?.(
        `Examiner still objects to the ${documentKind}; carrying ${report.issues.length} issue(s) forward`,
      );
      return current;
    }

    deps.onProgress?.(`Revising the ${documentKind} (${blocking.length} blocking issue(s))`);
    current = await draft({ previous: current, report });
  }

  return current;
}

/**
 * The compliance matrix is assembled from the knowledge base, not written by a
 * model.
 *
 * Which obligations attach to a confirmed tier and role is a lookup, and a
 * lookup should never be delegated to something that can be creative. The model
 * establishes the classification; the rules follow deterministically from it.
 * Status starts at `unknown` because the repository has not yet been asked to
 * prove anything, and pretending otherwise would be the exact failure this tool
 * exists to prevent.
 */
export function buildComplianceMatrix(
  classification: RiskClassification,
  surface: AISurface,
  system: SystemContext,
): ComplianceMatrix {
  const obligations = obligationsFor({
    tier: classification.euAiAct.tier,
    role:
      classification.euAiAct.actorRole.role === 'unclear'
        ? undefined
        : classification.euAiAct.actorRole.role,
    gpai: classification.euAiAct.gpai.applies,
    gpaiSystemic: classification.euAiAct.gpai.systemic,
    userFacing: system.userFacing,
    annexIii: Boolean(classification.euAiAct.annexIiiCategory),
  });

  const entries = obligations.map((o) => toEntry(o, surface));

  const summary = {
    applicable: entries.filter((e) => e.applicability === 'applies').length,
    met: entries.filter((e) => e.status === 'met').length,
    partial: entries.filter((e) => e.status === 'partial').length,
    missing: entries.filter((e) => e.status === 'missing').length,
    unknown: entries.filter((e) => e.status === 'unknown').length,
  };

  return {
    schemaVersion: '1',
    surfaceHash: surface.surfaceHash,
    knowledgeBaseVersion: KNOWLEDGE_BASE_VERSION,
    entries,
    summary,
    generatedAt: new Date().toISOString(),
  };
}

function toEntry(obligation: Obligation, surface: AISurface): ComplianceMatrixEntry {
  const provision = getProvision(obligation.provisionId);

  // Evidence a repository can actually demonstrate: the artifacts Ballast
  // itself writes. Everything else needs a human to attach proof.
  const evidence = evidenceForObligation(obligation, surface);

  return {
    obligationId: obligation.id,
    citation: {
      framework: 'eu-ai-act',
      ref: obligation.provisionId,
      label: provision?.label ?? obligation.provisionId,
      relevance: obligation.requirement,
    },
    description: obligation.requirement,
    applicability: 'applies',
    status: evidence.length > 0 ? 'partial' : 'unknown',
    evidence,
    recommendation: obligation.evidenceHint,
    applicableFrom: obligation.applicableFrom ?? provision?.applicableFrom,
  };
}

/**
 * The provisions whose obligations one of Ballast's own artifacts partly
 * answers. Keyed on the whole provision id and never on a substring: `art-9`
 * occurs inside `art-99`, and Article 99 is penalties, which no file Ballast
 * writes is evidence for.
 */
const ARTIFACT_EVIDENCE: Readonly<Record<string, string>> = {
  'eu-ai-act:art-9': 'ballast/risk-assessment.md',
  'eu-ai-act:art-11': 'ballast/manifest.yaml',
  'eu-ai-act:art-12': 'ballast/audit-log.jsonl',
};

function evidenceForObligation(
  obligation: Obligation,
  surface: AISurface,
): ComplianceMatrixEntry['evidence'] {
  const artifact = ARTIFACT_EVIDENCE[obligation.provisionId];
  if (artifact) return [{ kind: 'artifact', ref: artifact }];

  // Article 10 is data governance; the prompts are the part of the training and
  // input data story that a static scan can actually point at.
  if (obligation.provisionId === 'eu-ai-act:art-10') {
    return surface.findings
      .filter((f) => f.category === 'prompt')
      .slice(0, 3)
      .map((f) => ({ kind: 'finding' as const, ref: f.id }));
  }
  return [];
}
