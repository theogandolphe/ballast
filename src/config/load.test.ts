import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { loadConfig } from './load.js';
import { resolveSystemContext } from './system.js';

describe('loadConfig', () => {
  let root: string;

  beforeEach(async () => {
    root = await mkdtemp(path.join(tmpdir(), 'ballast-config-'));
  });

  afterEach(async () => {
    await rm(root, { recursive: true, force: true });
  });

  it('works on a repository with no configuration at all', async () => {
    // `scan` and `check` have to run on a repo someone just cloned, with no
    // setup. If they did not, nobody would ever get as far as trying the tool.
    const { config, source } = await loadConfig(root);

    expect(source).toBeNull();
    expect(config.output.dir).toBe('ballast');
    expect(config.agents.maxCriticIterations).toBeGreaterThan(0);
  });

  it('reads a valid config and reports which file it came from', async () => {
    await writeFile(
      path.join(root, 'ballast.config.yaml'),
      'schemaVersion: "1"\noutput:\n  dir: governance\n',
    );

    const { config, source } = await loadConfig(root);

    expect(source).toBe('ballast.config.yaml');
    expect(config.output.dir).toBe('governance');
  });

  it('accepts the .yml spelling', async () => {
    await writeFile(path.join(root, 'ballast.config.yml'), 'schemaVersion: "1"\n');

    expect((await loadConfig(root)).source).toBe('ballast.config.yml');
  });

  it('fails loudly on a malformed config rather than falling back to defaults', async () => {
    // Silently scanning with default settings after someone carefully wrote
    // suppressions would hide exactly the findings they meant to manage.
    await writeFile(
      path.join(root, 'ballast.config.yaml'),
      'schemaVersion: "1"\nscan:\n  maxFileSizeKb: "not a number"\n',
    );

    await expect(loadConfig(root)).rejects.toThrow(/ballast\.config\.yaml is not valid/);
  });

  it('blames the config, not itself, when the YAML will not parse', async () => {
    // A syntax error used to reach the CLI boundary as an unrecognized throw
    // and print a stack trace under "please report this at ...". The user's
    // typo is not a bug in Ballast, and telling them it is wastes both parties.
    await writeFile(
      path.join(root, 'ballast.config.yaml'),
      'schemaVersion: "1"\nsuppressions:\n  - match: "a\n    reason: unterminated\n',
    );

    await expect(loadConfig(root)).rejects.toThrow(/ballast\.config\.yaml is not valid YAML/);
  });

  it('names the offending field so the error is actionable', async () => {
    await writeFile(
      path.join(root, 'ballast.config.yaml'),
      'schemaVersion: "1"\nagents:\n  maxCriticIterations: -3\n',
    );

    await expect(loadConfig(root)).rejects.toThrow(/maxCriticIterations/);
  });

  it('preserves suppressions and custom SDKs through parsing', async () => {
    await writeFile(
      path.join(root, 'ballast.config.yaml'),
      [
        'schemaVersion: "1"',
        'suppressions:',
        '  - match: "prompts:src/**"',
        '    reason: "Templates, not prompts."',
        'customSdks:',
        '  - id: internal-llm',
        '    vendor: Acme',
        '    packages:',
        '      npm: ["@acme/llm"]',
        '',
      ].join('\n'),
    );

    const { config } = await loadConfig(root);

    expect(config.suppressions[0]?.reason).toBe('Templates, not prompts.');
    expect(config.customSdks[0]?.packages.npm).toEqual(['@acme/llm']);
  });
});

describe('resolveSystemContext', () => {
  const complete = {
    name: 'Resume Screener',
    purpose: 'Scores applications.',
    owner: 'Talent team',
    domain: 'employment',
    affectedPersons: 'Applicants',
    decisionImpact: 'automated-decision',
    jurisdictions: ['EU'],
    userFacing: false,
    deploymentStage: 'production',
  };

  it('accepts a complete context', () => {
    const result = resolveSystemContext(complete);

    expect(result.ok).toBe(true);
    if (result.ok) expect(result.system.domain).toBe('employment');
  });

  it('reports every missing field rather than only the first', () => {
    const { name, purpose, ...rest } = complete;
    void name;
    void purpose;

    const result = resolveSystemContext(rest);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.missing).toContain('name');
      expect(result.missing).toContain('purpose');
    }
  });

  it('rejects a value outside the allowed set instead of coercing it', () => {
    // `decisionImpact` decides whether this is an Annex III system. A typo here
    // must stop the run, not quietly become the nearest plausible answer.
    const result = resolveSystemContext({ ...complete, decisionImpact: 'sort-of-automated' });

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.missing).toContain('decisionImpact');
  });

  it('treats an absent context as incomplete rather than throwing', () => {
    expect(resolveSystemContext(undefined).ok).toBe(false);
    expect(resolveSystemContext(null).ok).toBe(false);
  });
});
