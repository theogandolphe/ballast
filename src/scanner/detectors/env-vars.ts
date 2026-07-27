import path from 'node:path';
import type { Confidence, Finding } from '../../schema/surface.js';
import type { Registry } from '../registry/index.js';
import { isInsideSpan, LineMap, lexSource } from '../source.js';
import type { Detector, FileContext, FileSelector } from '../types.js';
import { makeFinding } from '../types.js';

const NAME = 'env-vars';

interface EnvSite {
  name: string;
  line: number;
  /** How the variable was reached, carried through to the finding note. */
  note: string;
}

/**
 * Credentials are how a repository reaches a model it does not contain.
 * `OPENAI_API_KEY` in a deployment file is often the only trace an AI system
 * leaves in a service that calls it over HTTP with no SDK at all.
 */
export const envVarsDetector: Detector = {
  name: NAME,

  appliesTo({ repoPath, ext, lang }: FileSelector): boolean {
    return (
      lang === 'js' ||
      lang === 'py' ||
      YAML_EXTENSIONS.has(ext) ||
      isEnvExampleFile(path.posix.basename(repoPath))
    );
  },

  detect(ctx: FileContext, registry: Registry): Finding[] {
    return sitesIn(ctx).flatMap((site) => {
      const match = classify(site.name, registry);
      if (!match) return [];
      return [
        makeFinding({
          detector: NAME,
          category: 'env-var',
          file: ctx.repoPath,
          line: site.line,
          // The name, never the value. A name is the whole of the evidence —
          // it says which vendor this system authenticates against — and the
          // value beside it may be a live credential.
          evidence: site.name,
          sdk: match.sdk,
          confidence: match.confidence,
          note: site.note,
        }),
      ];
    });
  },
};

const YAML_EXTENSIONS = new Set(['.yml', '.yaml']);

/**
 * Only the documented variants of a dotenv file.
 *
 * `.env` itself is never opened: it holds real secrets and Ballast has no
 * business reading them. `walkRepo` already refuses to hand one over; this
 * list is the second lock on the same door, so the detector stays safe even
 * when it is called directly. It has to stay in step with `isSecretEnvFile`
 * in `walk.ts` — a variant the walker allows through and this list omits is a
 * file read for nothing.
 */
const ENV_EXAMPLE_SUFFIXES = ['.example', '.sample', '.template', '.dist', '.defaults'];

function isEnvExampleFile(base: string): boolean {
  return base.startsWith('.env.') && ENV_EXAMPLE_SUFFIXES.some((suffix) => base.endsWith(suffix));
}

function sitesIn(ctx: FileContext): EnvSite[] {
  if (isEnvExampleFile(path.posix.basename(ctx.repoPath))) return fromEnvFile(ctx.content);
  if (YAML_EXTENSIONS.has(ctx.ext)) return fromYamlEnvironment(ctx.content);
  return fromSource(ctx);
}

const ENV_FILE_ENTRY = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=/;

function fromEnvFile(content: string): EnvSite[] {
  const sites: EnvSite[] = [];
  const lines = content.split('\n');

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i] ?? '';
    if (raw.trimStart().startsWith('#')) continue;
    const name = ENV_FILE_ENTRY.exec(raw)?.[1];
    if (name) sites.push({ name, line: i + 1, note: 'declared in a dotenv example file' });
  }

  return sites;
}

const ACCESSORS: { lang: 'js' | 'py'; pattern: RegExp; note: string }[] = [
  { lang: 'js', pattern: /\bprocess\.env\.([A-Za-z_][A-Za-z0-9_]*)/g, note: 'process.env' },
  { lang: 'js', pattern: /\bprocess\.env\[\s*['"]([^'"\n]+)['"]\s*\]/g, note: 'process.env' },
  { lang: 'py', pattern: /\bos\.environ\[\s*['"]([^'"\n]+)['"]\s*\]/g, note: 'os.environ' },
  { lang: 'py', pattern: /\bos\.environ\.get\(\s*['"]([^'"\n]+)['"]/g, note: 'os.environ.get' },
  { lang: 'py', pattern: /\bos\.getenv\(\s*['"]([^'"\n]+)['"]/g, note: 'os.getenv' },
];

function fromSource(ctx: FileContext): EnvSite[] {
  if (ctx.lang === 'other') return [];
  const { code, strings } = lexSource(ctx.content, ctx.lang);
  const lines = new LineMap(ctx.content);
  const sites: EnvSite[] = [];

  for (const accessor of ACCESSORS) {
    if (accessor.lang !== ctx.lang) continue;
    accessor.pattern.lastIndex = 0;
    for (const match of code.matchAll(accessor.pattern)) {
      // A `process.env.X` inside a string literal is documentation or a code
      // generator's output, not this file reading a credential.
      if (match.index === undefined || isInsideSpan(strings, match.index)) continue;
      const name = match[1];
      if (name) sites.push({ name, line: lines.lineAt(match.index), note: accessor.note });
    }
  }

  return sites;
}

const ENVIRONMENT_BLOCK = /^(\s*)environment:\s*(?:#.*)?$/;
const YAML_LIST_ENTRY = /^\s*-\s*([A-Z][A-Z0-9_]*)\s*(?:[=:]|$)/;
const YAML_MAP_ENTRY = /^\s*([A-Z][A-Z0-9_]*)\s*:/;

/**
 * The `environment:` blocks of docker-compose and friends, in both the list
 * (`- NAME=value`) and mapping (`NAME: value`) forms.
 *
 * Entry names must be SCREAMING_SNAKE. That is the dotenv convention, and it
 * is also what keeps GitHub Actions' unrelated `environment: {name, url}`
 * deployment block from being read as a pair of credentials.
 */
function fromYamlEnvironment(content: string): EnvSite[] {
  const sites: EnvSite[] = [];
  const lines = content.split('\n');
  let blockIndent: number | undefined;

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i] ?? '';

    const header = ENVIRONMENT_BLOCK.exec(raw);
    if (header) {
      blockIndent = (header[1] ?? '').length;
      continue;
    }
    if (blockIndent === undefined || !raw.trim()) continue;
    if (indentOf(raw) <= blockIndent) {
      blockIndent = undefined;
      continue;
    }

    const name = YAML_LIST_ENTRY.exec(raw)?.[1] ?? YAML_MAP_ENTRY.exec(raw)?.[1];
    if (name) sites.push({ name, line: i + 1, note: 'environment: block' });
  }

  return sites;
}

function indentOf(line: string): number {
  return line.length - line.trimStart().length;
}

/** Credential names shaped like a secret, whatever the vendor turns out to be. */
const GENERIC_SECRET = /_(?:API_KEY|TOKEN|SECRET)$/;

/**
 * A registry hit is a fact: `ANTHROPIC_API_KEY` authenticates against
 * Anthropic. The fallback below is a guess — a secret-shaped name carrying a
 * vendor word we recognise — and is reported as one, because the alternative
 * is either missing every SDK we have not catalogued or claiming every
 * `*_TOKEN` in the repository is an AI credential.
 */
function classify(
  name: string,
  registry: Registry,
): { sdk?: string; confidence: Confidence } | undefined {
  const sdk = registry.sdkForEnvVar(name);
  if (sdk) return { sdk: sdk.id, confidence: 'high' };

  const upper = name.toUpperCase();
  if (!GENERIC_SECRET.test(upper)) return undefined;
  return registry.vendorTokens.some((token) => upper.includes(token))
    ? { confidence: 'low' }
    : undefined;
}
