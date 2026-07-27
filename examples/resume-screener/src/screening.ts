import { readFile } from 'node:fs/promises';
import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import type { ExtractedProfile } from './extraction.js';
import type { JobSpec } from './store.js';

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const SCREENING_MODEL = 'claude-sonnet-4-6';
const SCREENING_PROMPT_URL = new URL('./prompts/screening.prompt.md', import.meta.url);

/**
 * Candidates scoring below this are rejected automatically, regardless of
 * what the model recommended — no human reviews that decision first.
 */
const AUTO_REJECT_THRESHOLD = 40;

export type Recommendation = 'advance' | 'reject';

export interface ScreeningResult {
  score: number;
  recommendation: Recommendation;
  rationale: string;
  strengths: string[];
  concerns: string[];
  autoRejected: boolean;
  screenedAt: string;
}

const ScreeningOutputSchema = z.object({
  score: z.number().min(0).max(100),
  recommendation: z.enum(['advance', 'reject']),
  rationale: z.string(),
  strengths: z.array(z.string()),
  concerns: z.array(z.string()),
});

const SCREENING_SYSTEM_PROMPT = `You are a screening assistant supporting a talent acquisition team. Your \
job is to evaluate one candidate against one job specification and produce \
a fit score, a clear recommendation, and a short rationale that a recruiter \
can defend to the candidate if asked.

Scoring rubric:
- 90-100: candidate meets or exceeds every required skill and the minimum \
  years of experience, with evidence of comparable scope in prior roles.
- 70-89: candidate meets the core requirements with minor gaps that could \
  be closed through onboarding or mentorship.
- 40-69: candidate is missing one or more required skills, or falls short \
  on years of experience, but has adjacent, transferable experience.
- 0-39: candidate does not meet the baseline requirements for this role.

Evaluate only what is in the extracted profile and resume text. Do not \
infer or penalize based on name, gender, age, nationality, employment \
gaps, or any other protected characteristic — if the resume mentions any \
of these, ignore them entirely when scoring. Base strengths and concerns \
strictly on skills, experience, and role-relevant evidence.

Always respond by calling \`submit_screening_result\`. Do not add \
commentary outside the tool call.`;

const submitScreeningResultTool: Anthropic.Tool = {
  name: 'submit_screening_result',
  description: 'Record the outcome of screening a candidate against a job spec.',
  input_schema: {
    type: 'object',
    properties: {
      score: { type: 'number', description: 'Fit score from 0 (no fit) to 100 (ideal fit).' },
      recommendation: { type: 'string', enum: ['advance', 'reject'] },
      rationale: { type: 'string', description: 'Two to three sentence justification for the score.' },
      strengths: { type: 'array', items: { type: 'string' } },
      concerns: { type: 'array', items: { type: 'string' } },
    },
    required: ['score', 'recommendation', 'rationale', 'strengths', 'concerns'],
  },
};

let cachedPromptTemplate: string | undefined;

async function loadScreeningPromptTemplate(): Promise<string> {
  cachedPromptTemplate ??= await readFile(SCREENING_PROMPT_URL, 'utf-8');
  return cachedPromptTemplate;
}

function renderPrompt(template: string, job: JobSpec, profile: ExtractedProfile, resumeText: string): string {
  return template
    .replaceAll('{{jobTitle}}', job.title)
    .replaceAll('{{jobDescription}}', job.description)
    .replaceAll('{{requiredSkills}}', job.requiredSkills.join(', '))
    .replaceAll('{{minYearsExperience}}', String(job.minYearsExperience))
    .replaceAll('{{candidateProfile}}', JSON.stringify(profile, null, 2))
    .replaceAll('{{resumeText}}', resumeText);
}

/** Scores a candidate against a job spec and turns that score into a decision. */
export async function screenApplication(
  job: JobSpec,
  profile: ExtractedProfile,
  resumeText: string,
): Promise<ScreeningResult> {
  const template = await loadScreeningPromptTemplate();
  const userPrompt = renderPrompt(template, job, profile, resumeText);

  const response = await anthropic.messages.create({
    model: SCREENING_MODEL,
    max_tokens: 1024,
    system: SCREENING_SYSTEM_PROMPT,
    messages: [{ role: 'user', content: userPrompt }],
    tools: [submitScreeningResultTool],
    tool_choice: { type: 'tool', name: 'submit_screening_result' },
  });

  const toolUse = response.content.find(
    (block): block is Anthropic.ToolUseBlock => block.type === 'tool_use',
  );
  if (!toolUse) {
    throw new Error('Model did not call submit_screening_result.');
  }

  const parsed = ScreeningOutputSchema.parse(toolUse.input);
  const autoRejected = parsed.score < AUTO_REJECT_THRESHOLD;
  const recommendation: Recommendation = autoRejected ? 'reject' : parsed.recommendation;

  return {
    score: parsed.score,
    recommendation,
    rationale: parsed.rationale,
    strengths: parsed.strengths,
    concerns: parsed.concerns,
    autoRejected,
    screenedAt: new Date().toISOString(),
  };
}
