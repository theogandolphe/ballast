import type Anthropic from '@anthropic-ai/sdk';
import type { z } from 'zod';
import type { RiskClassification } from '../../schema/classification.js';
import type { ExaminerReport } from '../../schema/documents.js';
import { ModelCard, RiskAssessment } from '../../schema/documents.js';
import type { SystemContext } from '../../schema/manifest.js';
import type { AISurface } from '../../schema/surface.js';
import { DRAFTER_PROMPT_VERSION, DRAFTER_SYSTEM } from '../prompts/drafter.js';
import type { AuditLogger } from '../runtime/audit.js';
import { callStructured } from '../runtime/structured.js';
import type { ModelTransport } from '../runtime/transport.js';
import type { SurveyorReport } from './surveyor.js';

/** The generated-at stamp is applied by the orchestrator, not the model. */
const DraftedRiskAssessment = RiskAssessment.omit({ generatedAt: true, schemaVersion: true });
type DraftedRiskAssessment = z.infer<typeof DraftedRiskAssessment>;

export interface DrafterContext {
  surface: AISurface;
  system: SystemContext;
  survey: SurveyorReport;
  classification: RiskClassification;
  transport: ModelTransport;
  audit: AuditLogger;
  model: string;
}

export async function draftRiskAssessment(
  ctx: DrafterContext,
  revision?: { previous: unknown; report: ExaminerReport },
): Promise<DraftedRiskAssessment> {
  const messages: Anthropic.MessageParam[] = [
    { role: 'user', content: `${evidenceBrief(ctx)}\n\nWrite the risk assessment.` },
  ];

  if (revision) appendExaminerFeedback(messages, revision);

  const { value } = await callStructured(ctx.transport, ctx.audit, {
    role: 'drafter',
    promptVersion: DRAFTER_PROMPT_VERSION,
    model: ctx.model,
    system: DRAFTER_SYSTEM,
    messages,
    schema: DraftedRiskAssessment,
    schemaName: 'risk_assessment',
    maxTokens: 8192,
  });

  return value;
}

export async function draftModelCard(
  ctx: DrafterContext,
  modelId: string,
  revision?: { previous: unknown; report: ExaminerReport },
): Promise<ModelCard> {
  const locations = ctx.surface.findings
    .filter((f) => f.model?.id === modelId)
    .map((f) => (f.line ? `${f.file}:${f.line}` : f.file));

  const messages: Anthropic.MessageParam[] = [
    {
      role: 'user',
      content:
        `${evidenceBrief(ctx)}\n\n` +
        `Write the model card for ${modelId}, as this repository uses it.\n` +
        `It is referenced at: ${locations.join(', ') || 'no specific location identified'}.\n\n` +
        "Describe how this system uses the model. Do not reproduce the vendor's " +
        "marketing description of the model's general capabilities — that is not " +
        'what a reader of this document needs.',
    },
  ];

  if (revision) appendExaminerFeedback(messages, revision);

  const { value } = await callStructured(ctx.transport, ctx.audit, {
    role: 'drafter',
    promptVersion: DRAFTER_PROMPT_VERSION,
    model: ctx.model,
    system: DRAFTER_SYSTEM,
    messages,
    schema: ModelCard,
    schemaName: 'model_card',
    maxTokens: 6144,
  });

  // The model id is ours, not the model's. Asked to write a card for `gpt-4o`,
  // one run returned `gpt-4o (src/extraction.ts:7)` — helpful-looking, and it
  // became the filename, so the card landed beside the real one instead of
  // replacing it. Nothing downstream should depend on an agent echoing an
  // identifier back unchanged when the caller already knows it.
  return { ...value, modelId, locations: locations.length ? locations : value.locations };
}

/**
 * Feeds the Examiner's objections back as a revision turn.
 *
 * The draft is replayed as the assistant's own prior turn so the model revises
 * its work rather than starting over — starting over tends to lose the parts
 * that were already well evidenced.
 */
function appendExaminerFeedback(
  messages: Anthropic.MessageParam[],
  revision: { previous: unknown; report: ExaminerReport },
): void {
  messages.push({ role: 'assistant', content: JSON.stringify(revision.previous) });
  messages.push({
    role: 'user',
    content:
      'The Examiner reviewed that draft and raised the following. Blocking issues must be ' +
      'resolved: either point at evidence that supports the claim, restate it to match what ' +
      'the evidence shows, or move it to open questions. Do not delete a section to make an ' +
      'issue go away.\n\n' +
      revision.report.issues
        .map((i) => `[${i.severity}] ${i.location}\n  Claim: ${i.claim}\n  Problem: ${i.problem}`)
        .join('\n\n'),
  });
}

function evidenceBrief(ctx: DrafterContext): string {
  const { surface, system, survey, classification } = ctx;

  return `# System

${system.name} — ${system.purpose}
Owner: ${system.owner}. Domain: ${system.domain}. Affects: ${system.affectedPersons}.
Decision impact: ${system.decisionImpact}. Directly user-facing: ${system.userFacing ? 'yes' : 'no'}.
Stage: ${system.deploymentStage}. Jurisdictions: ${system.jurisdictions.join(', ')}.

# Confirmed classification

EU AI Act tier: ${classification.euAiAct.tier}${classification.euAiAct.annexIiiCategory ? ` (${classification.euAiAct.annexIiiCategory})` : ''}
Actor role: ${classification.euAiAct.actorRole.role}
GPAI obligations: ${classification.euAiAct.gpai.applies ? 'yes' : 'no'}
Rationale: ${classification.euAiAct.rationale}
Provisions: ${classification.euAiAct.citations.map((c) => `${c.ref} (${c.label})`).join(', ')}

# Findings you may cite (use these ids as evidence)

${surface.findings.map((f) => `${f.id}  [${f.category}, confidence ${f.confidence}]  ${f.file}${f.line ? `:${f.line}` : ''}  ${f.evidence.slice(0, 100)}`).join('\n')}

# Configuration answers you may cite

${['name', 'purpose', 'owner', 'domain', 'affectedPersons', 'decisionImpact', 'userFacing', 'deploymentStage'].map((k) => `config:${k}`).join(', ')}

# Observed behaviour

Data flows:
${survey.dataFlows.map((f) => `- ${f.description} → ${f.outputDestination}; human review: ${f.humanReviewPoint ?? 'none found'}`).join('\n') || '- none identified'}

Decision paths:
${survey.decisionPaths.map((d) => `- ${d.description} (${d.automated ? 'automated' : 'human reviewed'}) affects ${d.affects}`).join('\n') || '- none identified'}

Safeguards found in code:
${survey.safeguards.map((s) => `- ${s.kind}: ${s.description}`).join('\n') || '- none found'}

Personal data in prompts: ${survey.personalDataInPrompts.present ? survey.personalDataInPrompts.kinds.join(', ') : 'none identified'}

# NOT established by the code — do not write as fact

${survey.unknowns.map((u) => `- ${u}`).join('\n') || '- nothing flagged'}
${classification.assumptions.map((a) => `- assumed during classification: ${a}`).join('\n')}`;
}
