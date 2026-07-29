/**
 * Emits `ballast.schema.json` from the Zod definition.
 *
 * The manifest is meant to be machine-readable by things that are not Ballast —
 * a platform team aggregating manifests across an estate, or an auditor's
 * tooling. Publishing the schema rather than documenting the shape in prose is
 * what makes that a contract instead of an invitation to guess.
 */
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { AIManifest } from '../src/schema/manifest.js';

const repoRoot = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const out = path.join(repoRoot, 'ballast.schema.json');

const schema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: 'https://raw.githubusercontent.com/theogandolphe/ballast/main/ballast.schema.json',
  title: 'Ballast AI Manifest',
  description:
    'The declared AI surface of a repository: models, SDK dependencies, prompts, ' +
    'tool definitions and credentials, plus the risk classification derived from them.',
  ...z.toJSONSchema(AIManifest, { io: 'output' }),
};

await writeFile(out, `${JSON.stringify(schema, null, 2)}\n`);
console.log(`Wrote ${path.relative(repoRoot, out)}`);
