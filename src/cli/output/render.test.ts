import { describe, expect, it } from 'vitest';
import type { DriftReport } from '../../schema/drift.js';
import type { AISurface, Finding } from '../../schema/surface.js';
import { renderDrift, renderScan } from './render.js';
import { stripAnsi } from './theme.js';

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

function surface(findings: Finding[]): AISurface {
  return {
    ballastVersion: 'test',
    repo: { root: '/repo' },
    findings,
    surfaceHash: 'abcdef0123456789',
    skipped: [],
  };
}

function report(overrides: Partial<DriftReport> = {}): DriftReport {
  return {
    baselineHash: 'aaaa',
    currentHash: 'aaaa',
    verdict: 'clean',
    changes: [],
    checkedAt: '2026-07-28T00:00:00.000Z',
    ...overrides,
  };
}

describe('renderScan', () => {
  it('tells a user what to do when it finds nothing, rather than just saying nothing', () => {
    // The most likely reason for an empty result on a real repository is a
    // missing registry entry. A bare "no findings" would read as a clean bill
    // of health instead of a prompt to check.
    const output = stripAnsi(renderScan(surface([])));

    expect(output).toContain('No AI surface found');
    expect(output).toContain('customSdks');
  });

  it('flags low-confidence findings so heuristics are not read as facts', () => {
    const output = stripAnsi(
      renderScan(surface([finding({ id: 'p', category: 'prompt', confidence: 'low' })])),
    );

    expect(output).toContain('low confidence');
  });

  it('does not annotate high-confidence findings with a confidence tier', () => {
    expect(stripAnsi(renderScan(surface([finding({ id: 'd' })])))).not.toContain('(high)');
  });

  it('truncates long evidence instead of wrapping the terminal', () => {
    const output = stripAnsi(
      renderScan(
        surface([finding({ id: 'p', category: 'prompt', evidence: 'You are '.repeat(60) })]),
      ),
    );

    expect(output.split('\n').every((line) => line.length < 140)).toBe(true);
  });
});

describe('renderDrift', () => {
  it('reports a clean tree plainly', () => {
    expect(stripAnsi(renderDrift(report()))).toContain('Seaworthy');
  });

  it('distinguishes a stale baseline from an unchanged one', () => {
    // The surface hash covers line numbers, so moving an import shifts the
    // baseline without changing anything that matters. Claiming an exact match
    // would be false; reporting drift would be crying wolf.
    const output = stripAnsi(renderDrift(report({ currentHash: 'bbbb' })));

    expect(output).toContain('Nothing about the AI surface changed');
    expect(output).toContain('scan --write');
  });

  it('names the file and line of a material change', () => {
    const output = stripAnsi(
      renderDrift(
        report({
          verdict: 'drift',
          changes: [
            {
              kind: 'added',
              finding: finding({
                id: 'm',
                category: 'model-id',
                file: 'src/screen.ts',
                line: 42,
                model: { id: 'gpt-4o-mini' },
              }),
              severity: 'material',
              explanation: 'New model gpt-4o-mini is called but not declared.',
            },
          ],
        }),
      ),
    );

    expect(output).toContain('gpt-4o-mini');
    expect(output).toContain('src/screen.ts:42');
  });

  it('asks for reclassification when a new model appears, not merely a rescan', () => {
    const output = stripAnsi(
      renderDrift(
        report({
          verdict: 'drift',
          changes: [
            {
              kind: 'added',
              finding: finding({ id: 'm', category: 'model-id', model: { id: 'gpt-4o-mini' } }),
              severity: 'material',
              explanation: 'New model.',
            },
          ],
        }),
      ),
    );

    expect(output).toContain('classify');
  });

  it('does not demand reclassification for a removed dependency', () => {
    const output = stripAnsi(
      renderDrift(
        report({
          verdict: 'drift',
          changes: [
            {
              kind: 'removed',
              finding: finding({ id: 'd' }),
              severity: 'material',
              explanation: 'Dependency removed.',
            },
          ],
        }),
      ),
    );

    expect(output).not.toContain('re-run `ballast classify`');
  });

  it('shows informational changes without presenting them as failures', () => {
    const output = stripAnsi(
      renderDrift(
        report({
          changes: [
            {
              kind: 'added',
              finding: finding({ id: 'p', category: 'prompt' }),
              severity: 'informational',
              explanation: 'New prompt content was added.',
            },
          ],
        }),
      ),
    );

    expect(output).toContain('not build-failing');
    expect(output).not.toContain('Governance drift');
  });
});
