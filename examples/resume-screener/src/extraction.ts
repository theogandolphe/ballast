import { readFile } from 'node:fs/promises';
import OpenAI from 'openai';
import { z } from 'zod';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

const EXTRACTION_MODEL = 'gpt-4o';
const EXTRACTION_PROMPT_URL = new URL('./prompts/extraction.prompt.md', import.meta.url);

export interface ExtractedProfile {
  fullName: string;
  email: string | null;
  phone: string | null;
  yearsOfExperience: number;
  currentTitle: string | null;
  skills: string[];
  education: string[];
}

const ExtractedProfileSchema = z.object({
  fullName: z.string(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  yearsOfExperience: z.number().int().nonnegative(),
  currentTitle: z.string().nullable(),
  skills: z.array(z.string()),
  education: z.array(z.string()),
});

const extractCandidateProfileTool: OpenAI.Chat.Completions.ChatCompletionTool = {
  type: 'function',
  function: {
    name: 'extract_candidate_profile',
    description: 'Extract structured candidate fields from free-form resume text.',
    parameters: {
      type: 'object',
      properties: {
        fullName: { type: 'string', description: "Candidate's full name as written on the resume." },
        email: { type: ['string', 'null'], description: 'Primary contact email, if present.' },
        phone: { type: ['string', 'null'], description: 'Primary contact phone, if present.' },
        yearsOfExperience: { type: 'integer', minimum: 0, description: 'Years of professional experience, estimated from listed roles.' },
        currentTitle: { type: ['string', 'null'], description: 'Most recent job title, if present.' },
        skills: { type: 'array', items: { type: 'string' }, description: 'Skills mentioned in the resume.' },
        education: { type: 'array', items: { type: 'string' }, description: 'Degrees and institutions, e.g. "BSc CS, ETH Zurich".' },
      },
      required: ['fullName', 'yearsOfExperience', 'skills', 'education'],
      additionalProperties: false,
    },
  },
};

let cachedSystemPrompt: string | undefined;

async function loadExtractionSystemPrompt(): Promise<string> {
  cachedSystemPrompt ??= await readFile(EXTRACTION_PROMPT_URL, 'utf-8');
  return cachedSystemPrompt;
}

/** Pulls structured fields out of raw resume text via a forced tool call. */
export async function extractCandidateProfile(resumeText: string): Promise<ExtractedProfile> {
  const systemPrompt = await loadExtractionSystemPrompt();

  const completion = await openai.chat.completions.create({
    model: EXTRACTION_MODEL,
    temperature: 0,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: resumeText },
    ],
    tools: [extractCandidateProfileTool],
    tool_choice: { type: 'function', function: { name: 'extract_candidate_profile' } },
  });

  const toolCall = completion.choices[0]?.message.tool_calls?.[0];
  if (!toolCall || toolCall.function.name !== 'extract_candidate_profile') {
    throw new Error('Model did not return a candidate profile extraction.');
  }

  const parsed: unknown = JSON.parse(toolCall.function.arguments);
  return ExtractedProfileSchema.parse(parsed);
}
