import type Anthropic from '@anthropic-ai/sdk';
import type { RiskClassification } from '../../schema/classification.js';
import { ExaminerReport } from '../../schema/documents.js';
import type { SystemContext } from '../../schema/manifest.js';
import type { AISurface } from '../../schema/surface.js';
import { EXAMINER_PROMPT_VERSION, EXAMINER_SYSTEM } from '../prompts/examiner.js';
import type { AuditLogger } from '../runtime/audit.js';
import { callStructured } from '../runtime/structured.js';
import type { ModelTransport } from '../runtime/transport.js';
import type { SurveyorReport } from './surveyor.js';

export interface ExaminerOptions {
  /** What is being examined, e.g. "risk assessment" or "model card for gpt-4o". */
  documentKind: string;
  draft: unknown;
  surface: AISurface;
  /**
   * The questionnaire answers. The Drafter is told it may cite these as
   * `config:<field>`, so the Examiner has to see them too — a critic judging
   * against a smaller evidence set than the writer was given will call true
   * statements fabricated, which costs a revision and pressures the Drafter to
   * delete something correct. A live run did exactly that before this was
   * passed through.
   */
  system: SystemContext;
  classification: RiskClassification;
  survey: SurveyorReport;
  transport: ModelTransport;
  audit: AuditLogger;
  model: string;
}

export async function runExaminer(opts: ExaminerOptions): Promise<ExaminerReport> {
  const messages: Anthropic.MessageParam[] = [
    {
      role: 'user',
      content: `# Document under examination: ${opts.documentKind}

${JSON.stringify(opts.draft, null, 2)}

# Evidence the drafter was allowed to use

Findings:
${opts.surface.findings.map((f) => `${f.id}  [${f.category}, ${f.confidence}]  ${f.file}${f.line ? `:${f.line}` : ''}  ${f.evidence.slice(0, 100)}`).join('\n')}

Configuration answers, citable as \`config:<field>\`:
${Object.entries(opts.system)
  .map(([k, v]) => `config:${k} = ${Array.isArray(v) ? v.join(', ') : String(v)}`)
  .join('\n')}

# Confirmed classification

Tier: ${opts.classification.euAiAct.tier}
Role: ${opts.classification.euAiAct.actorRole.role}
Rationale: ${opts.classification.euAiAct.rationale}
Assumptions carried: ${opts.classification.assumptions.join(' | ') || 'none'}

# What the Surveyor could not determine

${opts.survey.unknowns.map((u) => `- ${u}`).join('\n') || '- nothing flagged'}

Examine the draft. Any claim that asserts a control, a process, or a behaviour not shown in the evidence above is blocking, however reasonable it sounds.`,
    },
  ];

  const { value } = await callStructured(opts.transport, opts.audit, {
    role: 'examiner',
    promptVersion: EXAMINER_PROMPT_VERSION,
    model: opts.model,
    system: EXAMINER_SYSTEM,
    messages,
    schema: ExaminerReport,
    schemaName: 'examiner_report',
    maxTokens: 4096,
  });

  await opts.audit.logCriticVerdict({
    verdict: value.verdict,
    blockingIssues: value.issues.filter((i) => i.severity === 'blocking').length,
    advisoryIssues: value.issues.filter((i) => i.severity === 'advisory').length,
  });

  return value;
}
