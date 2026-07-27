import { describe, expect, it } from 'vitest';
import type { AISurface, Finding } from '../schema/surface.js';
import { diffSurfaces } from './index.js';

function finding(overrides: Partial<Finding> & Pick<Finding, 'id'>): Finding {
  return {
    detector: 'dependencies',
    category: 'sdk-dependency',
    file: 'package.json',
    evidence: 'openai',
    confidence: 'high',
    ...overrides,
  };
}

function surface(findings: Finding[], hash = 'hash'): AISurface {
  return {
    ballastVersion: '0.1.0',
    repo: { root: '/repo' },
    findings,
    surfaceHash: hash,
    skipped: [],
  };
}

describe('diffSurfaces', () => {
  it('reports clean when nothing changed', () => {
    const s = surface([finding({ id: 'a' })]);
    const report = diffSurfaces(s, s);

    expect(report.verdict).toBe('clean');
    expect(report.changes).toHaveLength(0);
  });

  it('fails the build when a new AI dependency appears', () => {
    const before = surface([finding({ id: 'a' })]);
    const after = surface([
      finding({ id: 'a' }),
      finding({ id: 'b', evidence: 'anthropic', sdk: 'anthropic' }),
    ]);

    const report = diffSurfaces(before, after);

    expect(report.verdict).toBe('drift');
    expect(report.changes).toHaveLength(1);
    expect(report.changes[0]?.kind).toBe('added');
    expect(report.changes[0]?.severity).toBe('material');
  });

  it('treats a moved prompt file as informational, not a build failure', () => {
    const before = surface([
      finding({ id: 'p1', category: 'prompt', file: 'prompts/a.md', detector: 'prompts' }),
    ]);
    const after = surface([
      finding({ id: 'p2', category: 'prompt', file: 'src/prompts/a.md', detector: 'prompts' }),
    ]);

    const report = diffSurfaces(before, after);

    expect(report.verdict).toBe('clean');
    expect(report.changes).toHaveLength(2);
    expect(report.changes.every((c) => c.severity === 'informational')).toBe(true);
  });

  it('escalates everything under --strict', () => {
    const before = surface([
      finding({ id: 'p1', category: 'prompt', file: 'prompts/a.md', detector: 'prompts' }),
    ]);
    const after = surface([]);

    expect(diffSurfaces(before, after).verdict).toBe('clean');
    expect(diffSurfaces(before, after, { strict: true }).verdict).toBe('drift');
  });

  it('detects a removed dependency that the manifest still claims', () => {
    const before = surface([finding({ id: 'a', sdk: 'openai' })]);
    const after = surface([]);

    const report = diffSurfaces(before, after);

    expect(report.verdict).toBe('drift');
    expect(report.changes[0]?.kind).toBe('removed');
    expect(report.changes[0]?.explanation).toContain('still in the manifest');
  });

  /**
   * A finding id hashes the detector, the file and the evidence — not the
   * confidence, the resolved model or the note. Those four used to be able to
   * move without producing a change, so `surface.json` went stale, the two
   * hashes in the report disagreed, and `check` still exited clean with an
   * empty change list.
   */
  it('reports a finding whose confidence moved, rather than exiting clean on a changed hash', () => {
    const before = surface([finding({ id: 'm', category: 'model-id', confidence: 'medium' })]);
    const after = surface(
      [finding({ id: 'm', category: 'model-id', confidence: 'high' })],
      'other-hash',
    );

    const report = diffSurfaces(before, after);

    expect(report.changes).toHaveLength(1);
    expect(report.changes[0]?.kind).toBe('changed');
    expect(report.changes[0]?.finding.confidence).toBe('high');
    expect(report.verdict).toBe('drift');
  });

  it('reports a model id that now resolves to a different family', () => {
    const before = surface([
      finding({ id: 'm', category: 'model-id', model: { id: 'gpt-4o', family: 'gpt-legacy' } }),
    ]);
    const after = surface([
      finding({ id: 'm', category: 'model-id', model: { id: 'gpt-4o', family: 'gpt-4o' } }),
    ]);

    const report = diffSurfaces(before, after);

    expect(report.changes.map((c) => c.kind)).toEqual(['changed']);
    expect(report.changes[0]?.explanation).toContain('model');
  });

  it('does not invent a change when a finding is identical in both surfaces', () => {
    const findings = [
      finding({ id: 'a', note: 'dependencies, version ^1.0.0' }),
      finding({ id: 'b', category: 'prompt', model: undefined, sdk: 'openai' }),
    ];

    expect(diffSurfaces(surface(findings), surface(findings)).changes).toHaveLength(0);
  });

  it('orders changes deterministically regardless of input order', () => {
    const findings = [
      finding({ id: 'z', file: 'src/z.ts', category: 'model-id' }),
      finding({ id: 'a', file: 'src/a.ts', category: 'model-id' }),
      finding({ id: 'm', file: 'src/m.ts', category: 'model-id' }),
    ];

    const forward = diffSurfaces(surface([]), surface(findings));
    const reversed = diffSurfaces(surface([]), surface([...findings].reverse()));

    expect(forward.changes.map((c) => c.finding.id)).toEqual(['a', 'm', 'z']);
    expect(reversed.changes.map((c) => c.finding.id)).toEqual(['a', 'm', 'z']);
  });
});
