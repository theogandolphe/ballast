import type Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import { citationRefEnum, getProvision, provisionCatalogue } from '../../knowledge/index.js';
import type { RiskClassification } from '../../schema/classification.js';
import type { SystemContext } from '../../schema/manifest.js';
import type { AISurface } from '../../schema/surface.js';
import { PILOT_PROMPT_VERSION, PILOT_SYSTEM } from '../prompts/pilot.js';
import type { AuditLogger } from '../runtime/audit.js';
import { callStructured } from '../runtime/structured.js';
import type { ModelTransport } from '../runtime/transport.js';
import type { SurveyorReport } from './surveyor.js';

/**
 * The Pilot's output schema, with citations constrained to the knowledge base.
 *
 * Building the enum from `citationRefEnum()` at call time is the load-bearing
 * detail: the model is handed a closed list of provision ids and the JSON Schema
 * rejects anything else, so a fabricated article number fails validation instead
 * of reaching a document. Prompting alone would not survive contact with a
 * confident model.
 */
function pilotSchema() {
  const ref = citationRefEnum();

  const citation = z.object({
    framework: z.enum(['eu-ai-act', 'nist-ai-rmf']),
    ref,
    relevance: z.string().describe('Why this provision applies to this system specifically'),
  });

  return z.object({
    tier: z.enum(['prohibited', 'high-risk', 'limited', 'minimal']),
    annexIiiCategory: z.string().nullable(),
    rationale: z
      .string()
      .describe('The reasoning, written so a disagreeing reader can locate the step they reject'),
    citations: z.array(citation).min(1),
    gpai: z.object({
      applies: z.boolean(),
      systemic: z.boolean(),
      rationale: z.string(),
    }),
    actorRole: z.object({
      role: z.enum(['provider', 'deployer', 'importer', 'distributor', 'unclear']),
      rationale: z.string(),
    }),
    nist: z.array(
      z.object({
        function: z.enum(['govern', 'map', 'measure', 'manage']),
        ref: z.string(),
        guidance: z.string(),
      }),
    ),
    assumptions: z.array(z.string()),
    openQuestions: z.array(z.string()),
    evidenceFindingIds: z.array(z.string()),
  });
}

export interface PilotOptions {
  surface: AISurface;
  system: SystemContext;
  survey: SurveyorReport;
  transport: ModelTransport;
  audit: AuditLogger;
  model: string;
  sessionId: string;
}

export async function runPilot(opts: PilotOptions): Promise<RiskClassification> {
  const schema = pilotSchema();

  const messages: Anthropic.MessageParam[] = [{ role: 'user', content: buildBrief(opts) }];

  const { value } = await callStructured(opts.transport, opts.audit, {
    role: 'pilot',
    promptVersion: PILOT_PROMPT_VERSION,
    model: opts.model,
    system: PILOT_SYSTEM,
    messages,
    schema,
    schemaName: 'risk_classification',
    maxTokens: 8192,
  });

  const validFindingIds = new Set(opts.surface.findings.map((f) => f.id));

  return {
    schemaVersion: '1',
    status: 'proposed',
    surfaceHash: opts.surface.surfaceHash,
    euAiAct: {
      tier: value.tier,
      annexIiiCategory: value.annexIiiCategory ?? undefined,
      rationale: value.rationale,
      citations: value.citations.map((c) => ({
        framework: c.framework,
        ref: c.ref,
        label: getProvision(c.ref)?.label ?? c.ref,
        relevance: c.relevance,
      })),
      gpai: value.gpai,
      actorRole: value.actorRole,
    },
    nist: value.nist.map((m) => ({
      function: m.function,
      ref: m.ref,
      label: getProvision(m.ref)?.label ?? m.ref,
      guidance: m.guidance,
    })),
    assumptions: value.assumptions,
    openQuestions: value.openQuestions,
    // Drop references to findings that do not exist rather than carrying a
    // dangling id into an artifact someone may audit.
    evidence: value.evidenceFindingIds
      .filter((id) => validFindingIds.has(id))
      .map((id) => ({ kind: 'finding' as const, ref: id })),
    provenance: {
      sessionId: opts.sessionId,
      model: opts.model,
      generatedAt: new Date().toISOString(),
    },
  };
}

function buildBrief(opts: PilotOptions): string {
  const { system, survey, surface } = opts;

  return `# The system, as its owners describe it

Name: ${system.name}
Purpose: ${system.purpose}
Owner: ${system.owner}
Domain: ${system.domain}
People affected: ${system.affectedPersons}
Decision impact: ${system.decisionImpact}
Users interact with it directly: ${system.userFacing ? 'yes' : 'no'}
Jurisdictions: ${system.jurisdictions.join(', ')}
Stage: ${system.deploymentStage}

# What the Surveyor established from the code

Data flows:
${survey.dataFlows.map((f) => `- ${f.description}\n  entry: ${f.entryPoint}\n  model call: ${f.modelCall}\n  output goes to: ${f.outputDestination}\n  human review: ${f.humanReviewPoint ?? 'none found'}`).join('\n') || '- none identified'}

Decision paths:
${survey.decisionPaths.map((d) => `- ${d.description} (${d.automated ? 'automated' : 'human in the loop'}) at ${d.location}, affects ${d.affects}`).join('\n') || '- none identified'}

Personal data in prompts: ${survey.personalDataInPrompts.present ? survey.personalDataInPrompts.kinds.join(', ') : 'none identified'}

Tool capabilities:
${survey.toolCapabilities.map((t) => `- ${t.name}: ${t.canDo} (${t.location})`).join('\n') || '- none identified'}

Safeguards found:
${survey.safeguards.map((s) => `- ${s.kind}: ${s.description} (${s.location})`).join('\n') || '- none identified'}

What the Surveyor could NOT determine from the code:
${survey.unknowns.map((u) => `- ${u}`).join('\n') || '- nothing flagged'}

# Static inventory

Models: ${[...new Set(surface.findings.filter((f) => f.model).map((f) => f.model?.id))].join(', ') || 'none'}
AI dependencies: ${[...new Set(surface.findings.filter((f) => f.category === 'sdk-dependency').map((f) => f.sdk))].join(', ') || 'none'}
Finding ids available as evidence: ${surface.findings.map((f) => f.id).join(', ')}

# Provisions you may cite

${provisionCatalogue()}

Classify this system. Cite only ids from the list above.`;
}
