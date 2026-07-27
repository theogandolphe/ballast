import { randomUUID } from 'node:crypto';
import cors from 'cors';
import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { extractCandidateProfile } from './extraction.js';
import { screenApplication } from './screening.js';
import {
  type Application,
  getApplication,
  getJobSpec,
  saveApplication,
  seedJobSpec,
  updateApplication,
} from './store.js';

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));

seedJobSpec({
  id: 'job-senior-backend-eng',
  title: 'Senior Backend Engineer',
  description:
    'Own our payments infrastructure: design services, review code, and mentor the team.',
  requiredSkills: ['TypeScript', 'Node.js', 'PostgreSQL', 'distributed systems'],
  minYearsExperience: 5,
});

const CreateApplicationSchema = z.object({
  jobId: z.string(),
  resumeText: z.string().min(50, 'resumeText looks too short to be a real resume.'),
});

app.post('/applications', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = CreateApplicationSchema.parse(req.body);
    const job = getJobSpec(body.jobId);
    if (!job) {
      res.status(404).json({ error: `Unknown jobId: ${body.jobId}` });
      return;
    }

    const application: Application = {
      id: randomUUID(),
      jobId: body.jobId,
      resumeText: body.resumeText,
      submittedAt: new Date().toISOString(),
      status: 'received',
    };
    saveApplication(application);

    const profile = await extractCandidateProfile(body.resumeText);
    const screening = await screenApplication(job, profile, body.resumeText);
    const updated = updateApplication(application.id, { profile, screening, status: 'screened' });

    res.status(201).json(updated);
  } catch (error) {
    next(error);
  }
});

app.get('/applications/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const application = id ? getApplication(id) : undefined;
  if (!application) {
    res.status(404).json({ error: 'Application not found.' });
    return;
  }
  res.json(application);
});

app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error(error);
  res.status(500).json({ error: 'Internal server error.' });
});

const port = Number(process.env.PORT ?? 3000);
app.listen(port, () => {
  console.log(`resume-screener listening on :${port}`);
});
