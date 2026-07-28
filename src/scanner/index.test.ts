import { homedir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { type BallastConfig, DEFAULT_CONFIG } from '../schema/config.js';
import type { AISurface, Finding, FindingCategory } from '../schema/surface.js';
import { scanRepo } from './index.js';

const FIXTURES = fileURLToPath(new URL('../../test/fixtures/repos/', import.meta.url));

function fixture(name: string): string {
  return path.join(FIXTURES, name);
}

function scan(name: string, overrides: Partial<BallastConfig> = {}): Promise<AISurface> {
  return scanRepo(fixture(name), { ...DEFAULT_CONFIG, ...overrides }, { ballastVersion: '0.1.0' });
}

function categories(surface: AISurface): Set<FindingCategory> {
  return new Set(surface.findings.map((f) => f.category));
}

function inCategory(surface: AISurface, category: FindingCategory): Finding[] {
  return surface.findings.filter((f) => f.category === category);
}

describe('scanRepo on a JavaScript OpenAI app', () => {
  it('finds every category of evidence', async () => {
    const surface = await scan('js-openai-app');

    expect(categories(surface)).toEqual(
      new Set(['sdk-dependency', 'import', 'model-id', 'env-var', 'tool-definition']),
    );
    expect(new Set(inCategory(surface, 'sdk-dependency').map((f) => f.sdk))).toEqual(
      new Set(['openai', 'vercel-ai-sdk']),
    );
    expect(new Set(inCategory(surface, 'model-id').map((f) => f.model?.id))).toEqual(
      new Set(['gpt-4o', 'gpt-4o-mini']),
    );
    expect(inCategory(surface, 'model-id').every((f) => f.confidence === 'high')).toBe(true);
    expect(inCategory(surface, 'env-var').map((f) => f.evidence)).toContain('OPENAI_API_KEY');
    expect(inCategory(surface, 'tool-definition').length).toBeGreaterThan(0);
  });

  it('reports repo-relative POSIX paths and no machine state', async () => {
    const surface = await scan('js-openai-app');

    expect(surface.findings.every((f) => !path.isAbsolute(f.file))).toBe(true);
    expect(surface.findings.every((f) => !f.file.includes('\\'))).toBe(true);
    expect(surface.stats?.filesScanned).toBeGreaterThan(0);
  });

  it('sorts findings by file, then line, then detector', async () => {
    const surface = await scan('js-openai-app');
    const keys = surface.findings.map((f) => [f.file, f.line ?? 0, f.detector] as const);

    expect(keys).toEqual([...keys].sort(compareKeys));
  });
});

function compareKeys(
  a: readonly [string, number, string],
  b: readonly [string, number, string],
): number {
  return (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0) || a[1] - b[1] || (a[2] < b[2] ? -1 : 1);
}

describe('scanRepo on a Python LangChain app', () => {
  it('reads both manifests, the imports, the model and the prompt file', async () => {
    const surface = await scan('py-langchain-app');

    expect(new Set(inCategory(surface, 'sdk-dependency').map((f) => f.file))).toEqual(
      new Set(['pyproject.toml', 'requirements.txt']),
    );
    expect(new Set(inCategory(surface, 'sdk-dependency').map((f) => f.sdk))).toEqual(
      new Set(['langchain', 'openai']),
    );
    expect(inCategory(surface, 'model-id').map((f) => f.model?.id)).toEqual(['gpt-4o-mini']);
    expect(inCategory(surface, 'env-var').map((f) => f.evidence)).toEqual(['OPENAI_API_KEY']);
    expect(inCategory(surface, 'prompt').map((f) => f.file)).toEqual(['prompts/triage.md']);
    expect(inCategory(surface, 'prompt')[0]?.confidence).toBe('medium');
    expect(inCategory(surface, 'tool-definition').map((f) => f.note)).toEqual([
      'LangChain @tool decorator',
    ]);
  });
});

describe('scanRepo on a repository with no AI', () => {
  /**
   * The load-bearing test of the suite: every heuristic added to the detectors
   * above has to keep an ordinary Express app at exactly zero findings.
   */
  it('finds nothing at all', async () => {
    const surface = await scan('no-ai-app');

    expect(surface.findings).toEqual([]);
    expect(surface.stats?.filesScanned).toBeGreaterThan(4);
  });
});

describe('scanRepo on the adversarial repository', () => {
  it('does not claim aioli as the ai package', async () => {
    const surface = await scan('adversarial');

    expect(surface.findings.some((f) => f.sdk === 'vercel-ai-sdk')).toBe(false);
    expect(inCategory(surface, 'sdk-dependency')).toEqual([]);
  });

  it('does not resurrect a commented-out integration', async () => {
    const surface = await scan('adversarial');
    const fromLegacy = surface.findings.filter((f) => f.file === 'src/blend.js');

    expect(fromLegacy).toEqual([]);
  });

  it('hedges a model id that only appears in a test assertion', async () => {
    const surface = await scan('adversarial');
    const models = inCategory(surface, 'model-id');

    expect(models.map((f) => f.model?.id)).toEqual(['gpt-4o']);
    expect(models[0]?.file).toBe('src/pipeline.test.js');
    expect(models[0]?.confidence).toBe('medium');
  });

  it('never opens .env', async () => {
    const surface = await scan('adversarial');
    const canary = 'fixture-canary-value-must-never-be-read';

    expect(surface.findings.some((f) => f.file === '.env')).toBe(false);
    expect(JSON.stringify(surface)).not.toContain(canary);
    expect(surface.skipped).toContainEqual({
      path: '.env',
      reason: 'secret-bearing env file, not read',
    });
  });

  it('records size-cap and gitignore skips instead of hiding them', async () => {
    const surface = await scan('adversarial', {
      scan: { ...DEFAULT_CONFIG.scan, maxFileSizeKb: 8 },
    });

    expect(surface.skipped).toContainEqual({
      path: 'lookup-table.generated.js',
      reason: 'too large (17KB)',
    });
    expect(surface.skipped).toContainEqual({
      path: 'build.log',
      reason: 'ignored by .gitignore',
    });
  });
});

describe('suppressions', () => {
  it('removes findings matched by detector and path glob', async () => {
    const surface = await scan('js-openai-app', {
      suppressions: [{ match: 'dependencies:package.json', reason: 'tracked in the SBOM instead' }],
    });

    expect(inCategory(surface, 'sdk-dependency')).toEqual([]);
    expect(inCategory(surface, 'import').length).toBeGreaterThan(0);
  });

  it('removes a single finding matched by id', async () => {
    const before = await scan('js-openai-app');
    const target = before.findings[0];
    if (!target) throw new Error('fixture produced no findings');

    const after = await scan('js-openai-app', {
      suppressions: [{ match: target.id, reason: 'reviewed 2026-01-14' }],
    });

    expect(after.findings.map((f) => f.id)).not.toContain(target.id);
    expect(after.findings).toHaveLength(before.findings.length - 1);
    expect(after.surfaceHash).not.toBe(before.surfaceHash);
  });
});

describe('the determinism contract', () => {
  it('produces an identical surface hash for an unchanged tree', async () => {
    const [first, second] = await Promise.all([scan('js-openai-app'), scan('js-openai-app')]);

    expect(second.surfaceHash).toBe(first.surfaceHash);
    expect(second.findings).toEqual(first.findings);
  });

  it('hashes the findings only, so a newer Ballast is not drift', async () => {
    const root = fixture('py-langchain-app');
    const before = await scanRepo(root, DEFAULT_CONFIG, { ballastVersion: '0.1.0' });
    const after = await scanRepo(root, DEFAULT_CONFIG, { ballastVersion: '9.9.9' });

    expect(after.surfaceHash).toBe(before.surfaceHash);
  });

  it('gives every finding a distinct content-addressed id', async () => {
    const surface = await scan('js-openai-app');
    const ids = surface.findings.map((f) => f.id);

    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('scanRepo and the committed surface', () => {
  it('never records an absolute path in a file meant to be committed', async () => {
    // surface.json goes into the repository. Baking in the author's home
    // directory leaks a username and a directory layout into a public file and
    // tells a reader nothing the checkout does not already say.
    const surface = await scanRepo(fixture('js-openai-app'), DEFAULT_CONFIG, {
      ballastVersion: 'test',
    });

    expect(surface.repo.root).toBe('.');
    expect(JSON.stringify(surface)).not.toContain(homedir());
  });
});
