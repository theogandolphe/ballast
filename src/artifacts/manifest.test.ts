import { describe, expect, it } from 'vitest';
import { buildRegistry } from '../scanner/registry/index.js';
import { DEFAULT_CONFIG } from '../schema/config.js';
import type { SystemContext } from '../schema/manifest.js';
import type { AISurface, Finding } from '../schema/surface.js';
import { buildManifest } from './manifest.js';

const SYSTEM: SystemContext = {
  name: 'Triage',
  purpose: 'Routes inbound support tickets.',
  owner: 'Support Platform',
  domain: 'other',
  affectedPersons: 'Customers',
  decisionImpact: 'assists-human',
  userFacing: false,
  jurisdictions: ['EU'],
  deploymentStage: 'production',
};

function dependency(file: string, evidence: string, sdk: string, version: string): Finding {
  return {
    id: `id-${evidence}`,
    detector: 'dependencies',
    category: 'sdk-dependency',
    file,
    evidence,
    sdk,
    confidence: 'high',
    note: `dependencies, version ${version}`,
  };
}

function manifestFor(findings: Finding[]) {
  const surface: AISurface = {
    ballastVersion: 'test',
    repo: { root: '/repo' },
    findings,
    surfaceHash: 'hash',
    skipped: [],
  };
  return buildManifest({
    surface,
    system: SYSTEM,
    registry: buildRegistry(DEFAULT_CONFIG),
    ballastVersion: 'test',
  });
}

describe('buildManifest dependency naming', () => {
  /**
   * One SDK owns several distributions whose names nest inside each other.
   * Recovering the name by first substring hit recorded all of them as the
   * shortest one, and the deduplication that follows then merged them into a
   * single row — a manifest that declared one LangChain package where the
   * repository depends on four.
   */
  it('records nested package names distinctly rather than collapsing them', () => {
    const manifest = manifestFor([
      dependency('requirements.txt', 'langchain==0.3.0', 'langchain', '==0.3.0'),
      dependency('requirements.txt', 'langchain-core==0.3.1', 'langchain', '==0.3.1'),
      dependency('requirements.txt', 'langchain-openai==0.2.9', 'langchain', '==0.2.9'),
    ]);

    expect(manifest.components.dependencies.map((d) => d.packageName)).toEqual([
      'langchain',
      'langchain-core',
      'langchain-openai',
    ]);
  });

  it('keeps a scoped npm name whole', () => {
    const manifest = manifestFor([
      dependency('package.json', '"@langchain/core": "^0.3.0"', 'langchain', '^0.3.0'),
      dependency('package.json', '"langchain": "^0.3.0"', 'langchain', '^0.3.0'),
    ]);

    expect(manifest.components.dependencies.map((d) => d.packageName)).toEqual([
      '@langchain/core',
      'langchain',
    ]);
  });

  it('carries each package its own declared version', () => {
    const manifest = manifestFor([
      dependency('requirements.txt', 'torch==2.4.0', 'pytorch', '==2.4.0'),
      dependency('requirements.txt', 'torchvision==0.19.0', 'pytorch', '==0.19.0'),
    ]);

    expect(manifest.components.dependencies.map((d) => [d.packageName, d.version])).toEqual([
      ['torch', '==2.4.0'],
      ['torchvision', '==0.19.0'],
    ]);
  });
});
