import { describe, expect, it } from 'vitest';
import type { RiskClassification } from '../schema/classification.js';
import type { ComplianceMatrix } from '../schema/compliance.js';
import type { ModelCard, RiskAssessment } from '../schema/documents.js';
import { renderComplianceMatrix, renderModelCard, renderRiskAssessment } from './documents.js';

const GENERATED_AT = '2026-07-28T09:00:00.000Z';

function classification(overrides: Partial<RiskClassification> = {}): RiskClassification {
  return {
    schemaVersion: '1',
    status: 'confirmed',
    surfaceHash: 'abc123',
    euAiAct: {
      tier: 'high-risk',
      annexIiiCategory: 'annex-iii-4',
      rationale: 'The system scores job applications and rejects below a threshold.',
      citations: [
        {
          framework: 'eu-ai-act',
          ref: 'eu-ai-act:art-6',
          label: 'AI Act Art. 6',
          relevance: 'Annex III(4) covers employment and recruitment.',
        },
      ],
      gpai: { applies: false, systemic: false, rationale: 'Calls a third-party API.' },
      actorRole: { role: 'deployer', rationale: 'Uses a model placed on the market by another.' },
    },
    nist: [],
    assumptions: ['Assumed the scoring threshold is applied in production.'],
    openQuestions: ['Does a recruiter see rejected candidates?'],
    evidence: [{ kind: 'finding', ref: 'f1' }],
    ...overrides,
  };
}

const ASSESSMENT: RiskAssessment = {
  schemaVersion: '1',
  systemName: 'Resume Screener',
  summary: 'Scores inbound applications against a role description.',
  risks: [
    {
      id: 'r1',
      title: 'Silent rejection on a scoring error',
      category: 'discrimination',
      description: 'Applications below 40 are rejected with no human review.',
      likelihood: 'medium',
      impact: 'high',
      affectedPersons: 'Job applicants',
      mitigations: ['Route borderline scores to a recruiter.'],
      residual: 'medium',
      citations: [
        {
          framework: 'eu-ai-act',
          ref: 'eu-ai-act:art-14',
          label: 'AI Act Art. 14',
          relevance: 'Human oversight.',
        },
      ],
      evidence: [{ kind: 'finding', ref: 'f1' }],
    },
  ],
  openQuestions: ['Is the threshold configurable per role?'],
  methodology: 'Derived from a static scan and a code survey.',
  generatedAt: GENERATED_AT,
};

const MODEL_CARD: ModelCard = {
  modelId: 'gpt-4o',
  vendor: 'openai',
  intendedUse: 'Extracting structured candidate profiles from application text.',
  outOfScopeUse: 'Any use outside recruitment screening.',
  inputs: 'Free-text application content.',
  outputs: 'A structured profile and a numeric score.',
  locations: ['src/extraction.ts:7'],
  limitations: ['No systematic evaluation was found in the repository.'],
  risks: ['Extraction errors propagate into the score.'],
  humanOversight: 'No human review step was found in the code.',
  sections: [],
};

const MATRIX: ComplianceMatrix = {
  schemaVersion: '1',
  surfaceHash: 'abc123',
  knowledgeBaseVersion: '2026.07',
  entries: [
    {
      obligationId: 'eu-ai-act:oblig:art-9-risk-management',
      citation: {
        framework: 'eu-ai-act',
        ref: 'eu-ai-act:art-9',
        label: 'AI Act Art. 9',
        relevance: 'Risk management system.',
      },
      description: 'Establish and maintain a risk management system.',
      applicability: 'applies',
      status: 'partial',
      evidence: [{ kind: 'artifact', ref: 'ballast/risk-assessment.md' }],
      recommendation: 'Review the generated assessment and record mitigations.',
      applicableFrom: '2027-12-02',
    },
    {
      obligationId: 'eu-ai-act:oblig:art-14-human-oversight',
      citation: {
        framework: 'eu-ai-act',
        ref: 'eu-ai-act:art-14',
        label: 'AI Act Art. 14',
        relevance: 'Human oversight.',
      },
      // A pipe in the text must not break the markdown table it lands in.
      description: 'Design the system so a person can intervene | override it.',
      applicability: 'applies',
      status: 'unknown',
      evidence: [],
      recommendation: 'Document who can override an automated rejection.',
      applicableFrom: '2027-12-02',
    },
    {
      obligationId: 'eu-ai-act:oblig:art-53-gpai-docs',
      citation: {
        framework: 'eu-ai-act',
        ref: 'eu-ai-act:art-53',
        label: 'AI Act Art. 53',
        relevance: 'GPAI documentation.',
      },
      description: 'Maintain technical documentation for the model.',
      applicability: 'unclear',
      status: 'unknown',
      evidence: [],
    },
  ],
  summary: { applicable: 2, met: 0, partial: 1, missing: 0, unknown: 2 },
  generatedAt: GENERATED_AT,
};

/**
 * These documents are the deliverable. Snapshots pin their exact wording so
 * that a change to what Ballast tells a regulator is a visible diff in a pull
 * request rather than a silent edit — the same discipline the tool asks of its
 * users. The assertions above each snapshot cover the properties that must hold
 * regardless of how the prose is reworded.
 */
describe('renderRiskAssessment', () => {
  it('always discloses that an agent drafted it and that it is not legal advice', () => {
    const output = renderRiskAssessment(ASSESSMENT, classification());

    expect(output).toContain('not legal advice');
    expect(output).toContain('Drafted by an AI agent');
  });

  it('warns when the underlying classification was never confirmed', () => {
    const unconfirmed = renderRiskAssessment(ASSESSMENT, classification({ status: 'proposed' }));
    const confirmed = renderRiskAssessment(ASSESSMENT, classification());

    expect(unconfirmed).toContain('has not been confirmed by a human');
    expect(confirmed).not.toContain('has not been confirmed by a human');
  });

  it('never silently drops assumptions or open questions', () => {
    // The whole argument for trusting this document is that it says what it had
    // to guess. Losing these in rendering would hollow it out.
    const output = renderRiskAssessment(ASSESSMENT, classification());

    expect(output).toContain('Assumed the scoring threshold is applied in production.');
    expect(output).toContain('Is the threshold configurable per role?');
    expect(output).toContain('Does a recruiter see rejected candidates?');
  });

  it('renders a stable document', () => {
    expect(renderRiskAssessment(ASSESSMENT, classification())).toMatchSnapshot();
  });
});

describe('renderModelCard', () => {
  it('reports where the model is invoked rather than leaving it abstract', () => {
    const output = renderModelCard(MODEL_CARD, GENERATED_AT);

    expect(output).toContain('src/extraction.ts:7');
    expect(output).toContain('not legal advice');
  });

  it('states plainly when a field could not be identified', () => {
    const output = renderModelCard(
      { ...MODEL_CARD, vendor: undefined, locations: [] },
      GENERATED_AT,
    );

    expect(output).toContain('Not identified');
  });

  it('renders a stable document', () => {
    expect(renderModelCard(MODEL_CARD, GENERATED_AT)).toMatchSnapshot();
  });
});

describe('renderComplianceMatrix', () => {
  it('separates obligations that apply from those needing a human decision', () => {
    const output = renderComplianceMatrix(MATRIX, 'Resume Screener');

    expect(output).toContain('Applicable obligations');
    expect(output).toContain('Needs a human decision');
    expect(output).toContain('AI Act Art. 53');
  });

  it('shows an em dash rather than inventing evidence it does not have', () => {
    const output = renderComplianceMatrix(MATRIX, 'Resume Screener');
    const row = output.split('\n').find((l) => l.includes('AI Act Art. 14'));

    expect(row).toBeDefined();
    expect(row).toContain('Unknown');
    expect(row).toContain('| — |');
  });

  it('escapes pipes so a description cannot break the table', () => {
    const output = renderComplianceMatrix(MATRIX, 'Resume Screener');
    const row = output.split('\n').find((l) => l.includes('a person can intervene'));

    expect(row).toContain('intervene \\| override');
    // Five columns means six unescaped pipes. Counting them requires ignoring
    // the escaped one, which a plain `split('|')` would happily include.
    expect(row?.match(/(?<!\\)\|/g)).toHaveLength(6);
  });

  it('carries the dates that answer "when does this bite"', () => {
    expect(renderComplianceMatrix(MATRIX, 'Resume Screener')).toContain('2027-12-02');
  });

  it('records the knowledge base version so old matrices stay interpretable', () => {
    expect(renderComplianceMatrix(MATRIX, 'Resume Screener')).toContain('2026.07');
  });

  it('renders a stable document', () => {
    expect(renderComplianceMatrix(MATRIX, 'Resume Screener')).toMatchSnapshot();
  });
});
