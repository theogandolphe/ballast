import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { parse as parseYaml } from 'yaml';

const WORKFLOWS = fileURLToPath(new URL('../.github/workflows', import.meta.url));

/**
 * A malformed workflow is invisible locally and fails on GitHub in zero seconds
 * with no job, no log and no annotation — the run is simply red.
 *
 * The first push of this repository did exactly that. `grep -q '"sdk": "anthropic"'`
 * sat on a `run:` line, YAML read the inner `": "` as a nested mapping, and the
 * whole file was invalid. Every gate below had been passing for days against a
 * workflow that could never have executed.
 */
describe('GitHub workflows', () => {
  it('all parse as YAML', async () => {
    const files = (await readdir(WORKFLOWS)).filter((f) => f.endsWith('.yml'));
    expect(files.length).toBeGreaterThan(0);

    for (const file of files) {
      const raw = await readFile(path.join(WORKFLOWS, file), 'utf8');
      expect(() => parseYaml(raw), `${file} is not valid YAML`).not.toThrow();
    }
  });

  it('declare the fields GitHub requires to schedule a run', async () => {
    const files = (await readdir(WORKFLOWS)).filter((f) => f.endsWith('.yml'));

    for (const file of files) {
      const doc = parseYaml(await readFile(path.join(WORKFLOWS, file), 'utf8'));

      // `on` is the YAML 1.1 boolean `true`, which is why it round-trips as a
      // key that looks wrong. Accept either spelling rather than pretending.
      const triggers = doc.on ?? doc[true as unknown as string];
      expect(triggers, `${file} has no trigger`).toBeDefined();
      expect(Object.keys(doc.jobs ?? {}).length, `${file} has no jobs`).toBeGreaterThan(0);

      for (const [name, job] of Object.entries(doc.jobs as Record<string, { steps?: unknown[] }>)) {
        expect(job.steps?.length ?? 0, `${file}: job ${name} has no steps`).toBeGreaterThan(0);
      }
    }
  });
});
