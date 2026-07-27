import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { parse as parseYaml } from 'yaml';
import { buildManifest, readSurfaceBaseline, writeManifest } from '../../src/artifacts/manifest.js';
import { loadConfig } from '../../src/config/load.js';
import { resolveSystemContext } from '../../src/config/system.js';
import { diffSurfaces } from '../../src/diff/index.js';
import { scanRepo } from '../../src/scanner/index.js';
import { buildRegistry } from '../../src/scanner/registry/index.js';

const EXAMPLE = fileURLToPath(new URL('../../examples/resume-screener', import.meta.url));

/**
 * The promise the product actually makes: record a baseline, and the build fails
 * the moment the code's AI surface stops matching it.
 *
 * The unit tests cover each stage in isolation. This exercises the sequence a
 * user runs, against the real bundled example rather than a synthetic fixture,
 * because the failure mode worth guarding against is the stages disagreeing with
 * each other — which is exactly what happened when the scanner briefly read
 * Ballast's own output directory and every `scan --write` drifted against itself.
 */
describe('scan → manifest → check lifecycle', () => {
  let repo: string;

  beforeEach(async () => {
    repo = await mkdtemp(path.join(tmpdir(), 'ballast-lifecycle-'));
    await cp(EXAMPLE, repo, { recursive: true });
  });

  afterEach(async () => {
    await rm(repo, { recursive: true, force: true });
  });

  async function scan() {
    const { config } = await loadConfig(repo);
    return { config, surface: await scanRepo(repo, config, { ballastVersion: 'test' }) };
  }

  async function recordBaseline() {
    const { config, surface } = await scan();
    const resolved = resolveSystemContext(config.system);
    if (!resolved.ok) throw new Error(`fixture config incomplete: ${resolved.missing.join(', ')}`);

    const manifest = buildManifest({
      surface,
      system: resolved.system,
      registry: buildRegistry(config),
      ballastVersion: 'test',
    });
    await writeManifest(repo, manifest, surface, config.output.dir);
    return { manifest, surface };
  }

  it("finds the example service's full AI surface", async () => {
    const { surface } = await scan();

    const sdks = new Set(surface.findings.flatMap((f) => (f.sdk ? [f.sdk] : [])));
    const models = new Set(surface.findings.flatMap((f) => (f.model ? [f.model.id] : [])));

    expect(sdks).toContain('openai');
    expect(sdks).toContain('anthropic');
    expect(models).toContain('gpt-4o');
    expect(surface.findings.some((f) => f.category === 'tool-definition')).toBe(true);
    expect(surface.findings.some((f) => f.category === 'prompt')).toBe(true);
  });

  it('produces an identical hash on a re-scan of an unchanged tree', async () => {
    const first = await scan();
    const second = await scan();

    expect(second.surface.surfaceHash).toBe(first.surface.surfaceHash);
  });

  it('passes check immediately after writing the baseline', async () => {
    // Regression guard: Ballast writes manifest.yaml and surface.json into the
    // repository it just scanned. If those files were themselves scannable, the
    // model ids quoted inside them would surface as new findings and the very
    // first check after `scan --write` would fail.
    const { surface: baselineSurface } = await recordBaseline();
    const { surface: rescanned } = await scan();

    const report = diffSurfaces(baselineSurface, rescanned);

    expect(report.verdict).toBe('clean');
    expect(report.changes).toHaveLength(0);
  });

  it('fails when a new model is introduced without updating the manifest', async () => {
    await recordBaseline();
    const baseline = await readSurfaceBaseline(repo);
    if (!baseline) throw new Error('baseline was not written');

    const screening = path.join(repo, 'src/screening.ts');
    await writeFile(
      screening,
      `${await readFile(screening, 'utf8')}\nconst fallbackModel = 'gpt-4o-mini';\n`,
    );

    const { surface } = await scan();
    const report = diffSurfaces(baseline, surface);

    expect(report.verdict).toBe('drift');
    const added = report.changes.filter((c) => c.kind === 'added');
    expect(added.some((c) => c.finding.model?.id === 'gpt-4o-mini')).toBe(true);
    expect(added.every((c) => c.severity === 'material')).toBe(true);
  });

  it('does not fail the build when only a comment changes', async () => {
    await recordBaseline();
    const baseline = await readSurfaceBaseline(repo);
    if (!baseline) throw new Error('baseline was not written');

    const store = path.join(repo, 'src/store.ts');
    await writeFile(
      store,
      `// An entirely unremarkable comment.\n${await readFile(store, 'utf8')}`,
    );

    const { surface } = await scan();

    expect(diffSurfaces(baseline, surface).verdict).toBe('clean');
  });

  it('writes a manifest that reads back as valid and names the real packages', async () => {
    await recordBaseline();

    const raw = await readFile(path.join(repo, 'ballast/manifest.yaml'), 'utf8');
    const manifest = parseYaml(raw);

    const packages = manifest.components.dependencies.map(
      (d: { packageName: string }) => d.packageName,
    );
    // Scoped names must survive intact, and the Vercel `ai` package must be
    // recorded as `ai` rather than matched by substring from something else.
    expect(packages).toContain('@anthropic-ai/sdk');
    expect(packages).toContain('openai');
    expect(packages).toContain('ai');

    expect(manifest.system.domain).toBe('employment');
    expect(manifest.system.decisionImpact).toBe('automated-decision');
  });

  it('never reads a .env file, even when one is present', async () => {
    await writeFile(path.join(repo, '.env'), 'OPENAI_API_KEY=sk-not-a-real-key-do-not-read\n');

    const { surface } = await scan();

    expect(surface.findings.every((f) => f.file !== '.env')).toBe(true);
    expect(JSON.stringify(surface)).not.toContain('sk-not-a-real-key-do-not-read');
    expect(surface.skipped.some((s) => s.path === '.env')).toBe(true);
  });
});
