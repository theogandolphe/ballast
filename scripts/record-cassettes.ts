/**
 * Records the transcripts that `classify --offline` and `generate --offline`
 * replay. (`ballast demo` runs only the scan and check stages and needs none.)
 *
 * Run this after changing any agent prompt: cassettes are keyed by a hash that
 * includes the prompt version, so a prompt edit invalidates them and replay
 * fails loudly rather than serving a recording of a question no longer asked.
 *
 *   ANTHROPIC_API_KEY=... pnpm cassettes:record
 *
 * Costs a few cents. The recorded files are committed and shipped in the
 * published package so that anyone can see the full pipeline without a key.
 */
import { mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runClassifyPipeline, runGeneratePipeline } from '../src/agents/orchestrator.js';
import { AuditLogger } from '../src/agents/runtime/audit.js';
import { createTransport } from '../src/agents/runtime/transport.js';
import { loadConfig } from '../src/config/load.js';
import { resolveSystemContext } from '../src/config/system.js';
import { scanRepo } from '../src/scanner/index.js';
import { BALLAST_VERSION } from '../src/version.js';

const repoRoot = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const subject = path.join(repoRoot, 'examples/resume-screener');
const cassetteDir = path.join(repoRoot, 'assets/demo-cassettes');

if (!process.env.ANTHROPIC_API_KEY) {
  console.error('ANTHROPIC_API_KEY is not set. Recording needs a live key.');
  process.exit(1);
}

const { config } = await loadConfig(subject);
const resolved = resolveSystemContext(config.system);
if (!resolved.ok) {
  console.error(`examples/resume-screener/ballast.config.yaml is incomplete: ${resolved.missing}`);
  process.exit(1);
}

await rm(cassetteDir, { recursive: true, force: true });
await mkdir(cassetteDir, { recursive: true });

const surface = await scanRepo(subject, config, { ballastVersion: BALLAST_VERSION });
console.log(
  `Scanned: ${surface.findings.length} findings, hash ${surface.surfaceHash.slice(0, 12)}`,
);

const audit = await AuditLogger.open({ outputDir: path.join(cassetteDir, '.audit') });

const classifyTransport = await createTransport({
  mode: 'record',
  cassette: path.join(cassetteDir, 'classify.jsonl'),
  repoRoot: subject,
});

const deps = {
  root: subject,
  audit,
  model: config.agents.model,
  sessionId: audit.sessionId,
  maxSurveyorTurns: config.agents.maxSurveyorTurns,
  maxCriticIterations: config.agents.maxCriticIterations,
  outputDir: config.output.dir,
  onProgress: (message: string) => console.log(`  ${message}`),
};

const { survey, classification } = await runClassifyPipeline(
  { ...deps, transport: classifyTransport },
  { surface, system: resolved.system },
);

console.log(`\nClassified as: ${classification.euAiAct.tier}`);
console.log(`Role: ${classification.euAiAct.actorRole.role}`);
console.log(`Citations: ${classification.euAiAct.citations.map((c) => c.label).join(', ')}`);

// The recording confirms on the human's behalf so that `generate` will run.
// Real users are asked; this script exists to capture a transcript.
classification.status = 'confirmed';
classification.confirmation = { by: 'cassette-recording', at: new Date().toISOString() };

const generateTransport = await createTransport({
  mode: 'record',
  cassette: path.join(cassetteDir, 'generate.jsonl'),
  repoRoot: subject,
});

const generated = await runGeneratePipeline(
  { ...deps, transport: generateTransport },
  { surface, system: resolved.system, survey, classification },
);

console.log(`\nGenerated: ${generated.modelCards.length} model cards`);
console.log(`Compliance matrix: ${generated.matrix.entries.length} obligations`);
console.log(`Unresolved Examiner issues: ${generated.unresolved.length}`);

await audit.close();
console.log(`\nCassettes written to ${path.relative(repoRoot, cassetteDir)}`);
