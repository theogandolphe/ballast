import type { ExtractedProfile } from './extraction.js';
import type { ScreeningResult } from './screening.js';

export interface JobSpec {
  id: string;
  title: string;
  description: string;
  requiredSkills: string[];
  minYearsExperience: number;
}

export type ApplicationStatus = 'received' | 'screened';

export interface Application {
  id: string;
  jobId: string;
  resumeText: string;
  submittedAt: string;
  status: ApplicationStatus;
  profile?: ExtractedProfile;
  screening?: ScreeningResult;
}

const applications = new Map<string, Application>();
const jobSpecs = new Map<string, JobSpec>();

export function seedJobSpec(spec: JobSpec): void {
  jobSpecs.set(spec.id, spec);
}

export function getJobSpec(id: string): JobSpec | undefined {
  return jobSpecs.get(id);
}

export function saveApplication(application: Application): void {
  applications.set(application.id, application);
}

export function getApplication(id: string): Application | undefined {
  return applications.get(id);
}

export function updateApplication(
  id: string,
  patch: Partial<Omit<Application, 'id'>>,
): Application | undefined {
  const existing = applications.get(id);
  if (!existing) return undefined;
  const updated: Application = { ...existing, ...patch };
  applications.set(id, updated);
  return updated;
}

export function listApplicationsForJob(jobId: string): Application[] {
  return [...applications.values()].filter((application) => application.jobId === jobId);
}
