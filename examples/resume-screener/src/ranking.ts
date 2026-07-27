import { cosineSimilarity } from 'ai';
import OpenAI from 'openai';
import type { JobSpec } from './store.js';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

const EMBEDDING_MODEL = 'text-embedding-3-small';

export interface RankedCandidate {
  applicationId: string;
  similarity: number;
}

interface CandidateResume {
  applicationId: string;
  resumeText: string;
}

async function embed(text: string): Promise<number[]> {
  const response = await openai.embeddings.create({ model: EMBEDDING_MODEL, input: text });
  const embedding = response.data[0]?.embedding;
  if (!embedding) {
    throw new Error('Embedding request returned no vector.');
  }
  return embedding;
}

/** Ranks candidates for a job by embedding similarity between resume and job spec. */
export async function rankCandidatesForJob(
  job: JobSpec,
  candidates: readonly CandidateResume[],
): Promise<RankedCandidate[]> {
  const jobVector = await embed(`${job.title}\n${job.description}\n${job.requiredSkills.join(', ')}`);

  const scored = await Promise.all(
    candidates.map(async (candidate) => ({
      applicationId: candidate.applicationId,
      similarity: cosineSimilarity(jobVector, await embed(candidate.resumeText)),
    })),
  );

  return scored.sort((a, b) => b.similarity - a.similarity);
}
