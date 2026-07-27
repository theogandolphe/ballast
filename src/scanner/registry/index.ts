import type { BallastConfig, CustomSdk } from '../../schema/config.js';
import type { Confidence } from '../../schema/surface.js';
import { KNOWN_SDKS, type KnownSdk, type SdkCapability } from './known-sdks.js';
import { MODEL_ID_PATTERNS, type ModelIdPattern } from './model-patterns.js';

export type { KnownSdk, SdkCapability } from './known-sdks.js';
export type { ModelIdPattern } from './model-patterns.js';

export interface RegistrySdk extends KnownSdk {
  /** Where this entry came from — user-supplied SDKs are worth surfacing. */
  origin: 'built-in' | 'config';
  importRegexes: { lang: 'js' | 'py'; regex: RegExp }[];
  envRegexes: RegExp[];
}

export interface ModelMatch {
  id: string;
  vendor: string;
  family: string;
  /** Offset of the match within the text handed to `matchModelIds`. */
  index: number;
}

export interface Registry {
  sdks: RegistrySdk[];
  modelPatterns: ModelIdPattern[];
  sdkForNpmPackage(name: string): RegistrySdk | undefined;
  sdkForPypiPackage(name: string): RegistrySdk | undefined;
  /** Resolves a raw import specifier (`@ai-sdk/openai`, `langchain.chat_models`). */
  sdkForImport(lang: 'js' | 'py', specifier: string): RegistrySdk | undefined;
  sdkForEnvVar(name: string): RegistrySdk | undefined;
  matchModelIds(text: string): ModelMatch[];
  matchModelId(text: string): ModelMatch | undefined;
  /** Uppercase vendor tokens (`OPENAI`, `COHERE`) for env-var heuristics. */
  vendorTokens: string[];
}

/**
 * Compiles the built-in registry together with anything the user added.
 *
 * Every regex in the registry is built here, once per scan, rather than inside
 * the detectors — a repository with ten thousand files would otherwise
 * recompile the same few hundred patterns ten thousand times.
 */
export function buildRegistry(config: BallastConfig): Registry {
  const sdks = [
    ...KNOWN_SDKS.map((sdk) => compileSdk(sdk, 'built-in')),
    ...config.customSdks.map((sdk) => compileSdk(fromConfig(sdk), 'config')),
  ];

  const npmIndex = new Map<string, RegistrySdk>();
  const pypiIndex = new Map<string, RegistrySdk>();
  for (const sdk of sdks) {
    // First registration wins so a custom SDK cannot silently steal a
    // built-in package name; custom entries extend the registry, they do not
    // reinterpret it.
    for (const name of sdk.packages.npm ?? []) setOnce(npmIndex, name.toLowerCase(), sdk);
    for (const name of sdk.packages.pypi ?? []) setOnce(pypiIndex, normalizePypiName(name), sdk);
  }

  const modelPatterns = [
    ...MODEL_ID_PATTERNS,
    ...config.customModelPatterns.map((entry) => ({
      pattern: new RegExp(entry.pattern),
      vendor: entry.vendor,
      family: entry.family,
      examples: [],
    })),
  ];
  const globalModelPatterns = modelPatterns.map((entry) => ({
    entry,
    regex: new RegExp(entry.pattern.source, ensureGlobal(entry.pattern.flags)),
  }));

  const vendorTokens = [...new Set([...sdks.flatMap(tokensFor), ...EXTRA_VENDOR_TOKENS])].sort();

  function sdkForImport(lang: 'js' | 'py', specifier: string): RegistrySdk | undefined {
    for (const sdk of sdks) {
      for (const { lang: patternLang, regex } of sdk.importRegexes) {
        if (patternLang === lang && regex.test(specifier)) return sdk;
      }
    }
    if (lang === 'js') {
      const root = jsPackageRoot(specifier);
      return root ? npmIndex.get(root.toLowerCase()) : undefined;
    }
    return (
      pypiIndex.get(normalizePypiName(specifier)) ??
      pypiIndex.get(normalizePypiName(specifier.split('.')[0] ?? ''))
    );
  }

  function matchModelIds(text: string): ModelMatch[] {
    const candidates: ModelMatch[] = [];
    for (const { entry, regex } of globalModelPatterns) {
      regex.lastIndex = 0;
      for (const match of text.matchAll(regex)) {
        if (match.index === undefined) continue;
        candidates.push({
          id: match[0],
          vendor: entry.vendor,
          family: entry.family,
          index: match.index,
        });
      }
    }
    // Longest match at the earliest offset wins, then non-overlapping matches
    // are kept in source order. This is what makes `gpt-4.1-mini` resolve to
    // the 4.1 family rather than to the legacy `gpt-4` pattern that also
    // matches its prefix.
    candidates.sort(
      (a, b) => a.index - b.index || b.id.length - a.id.length || a.family.localeCompare(b.family),
    );
    const kept: ModelMatch[] = [];
    let consumedTo = -1;
    for (const candidate of candidates) {
      if (candidate.index < consumedTo) continue;
      kept.push(candidate);
      consumedTo = candidate.index + candidate.id.length;
    }
    return kept;
  }

  return {
    sdks,
    modelPatterns,
    vendorTokens,
    sdkForNpmPackage: (name) => npmIndex.get(name.trim().toLowerCase()),
    sdkForPypiPackage: (name) => pypiIndex.get(normalizePypiName(name)),
    sdkForImport,
    sdkForEnvVar: (name) => bestEnvVarMatch(sdks, name),
    matchModelIds,
    matchModelId: (text) => matchModelIds(text)[0],
  };
}

export function sdkConfidence(sdk: RegistrySdk): Confidence {
  return sdk.baseConfidence ?? 'high';
}

/** PEP 503 name normalization, so `llama_index` and `Llama-Index` are one key. */
export function normalizePypiName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[-_.]+/g, '-');
}

/** `@scope/pkg/sub` -> `@scope/pkg`, `openai/resources` -> `openai`. */
export function jsPackageRoot(specifier: string): string | undefined {
  if (!specifier || specifier.startsWith('.') || specifier.startsWith('/')) return undefined;
  if (specifier.startsWith('node:')) return undefined;
  const parts = specifier.split('/');
  if (specifier.startsWith('@')) return parts.length >= 2 ? parts.slice(0, 2).join('/') : undefined;
  return parts[0];
}

function compileSdk(sdk: KnownSdk, origin: RegistrySdk['origin']): RegistrySdk {
  return {
    ...sdk,
    origin,
    importRegexes: sdk.importPatterns.map(({ lang, pattern }) => ({
      lang,
      regex: new RegExp(pattern),
    })),
    envRegexes: sdk.envVarPatterns.map((pattern) => envPatternToRegex(pattern)),
  };
}

function fromConfig(sdk: CustomSdk): KnownSdk {
  return {
    id: sdk.id,
    vendor: sdk.vendor,
    packages: { npm: sdk.packages.npm, pypi: sdk.packages.pypi },
    importPatterns: sdk.importPatterns,
    envVarPatterns: sdk.envVarPatterns,
    capabilities: sdk.capabilities.filter(isCapability),
  };
}

const CAPABILITIES = new Set<string>([
  'completion',
  'embedding',
  'tool-calling',
  'local-inference',
  'vector-store',
  'agent-framework',
  'guardrails',
]);

function isCapability(value: string): value is SdkCapability {
  return CAPABILITIES.has(value);
}

function envPatternToRegex(pattern: string): RegExp {
  const body = pattern
    .split('*')
    .map((part) => part.replace(/[\\^$.|?*+()[\]{}]/g, '\\$&'))
    .join('[A-Z0-9_]*');
  return new RegExp(`^${body}$`, 'i');
}

/**
 * Picks the most specific SDK whose env pattern matches.
 *
 * `AZURE_OPENAI_API_KEY` matches Azure's `AZURE_OPENAI_*` and nothing else,
 * but the general shape of this problem is overlapping prefixes, so the match
 * with the most literal (non-wildcard) characters wins rather than whichever
 * SDK happens to sit earlier in the array.
 */
function bestEnvVarMatch(sdks: RegistrySdk[], name: string): RegistrySdk | undefined {
  let best: { sdk: RegistrySdk; specificity: number } | undefined;
  for (const sdk of sdks) {
    for (let i = 0; i < sdk.envRegexes.length; i++) {
      const regex = sdk.envRegexes[i];
      const pattern = sdk.envVarPatterns[i];
      if (!regex || pattern === undefined || !regex.test(name)) continue;
      const specificity = pattern.replace(/\*/g, '').length;
      if (!best || specificity > best.specificity) best = { sdk, specificity };
    }
  }
  return best?.sdk;
}

function tokensFor(sdk: RegistrySdk): string[] {
  return [sdk.id, sdk.vendor]
    .flatMap((value) => value.split(/[^A-Za-z0-9]+/))
    .map((token) => token.toUpperCase())
    .filter((token) => token.length >= 4 && !GENERIC_VENDOR_WORDS.has(token));
}

/**
 * Cloud and platform names that appear in vendor fields but sit on far more
 * non-AI secrets than AI ones. `AZURE_STORAGE_TOKEN` is not an AI surface.
 */
const GENERIC_VENDOR_WORDS = new Set([
  'AMAZON',
  'AZURE',
  'FOUNDATION',
  'GOOGLE',
  'MICROSOFT',
  'OPEN',
  'SERVICES',
  'SOURCE',
  'VERCEL',
]);

/** Model-family words no vendor field contains, but every AI secret does. */
const EXTRA_VENDOR_TOKENS = ['CLAUDE', 'EMBEDDING', 'GEMINI', 'GPT', 'INFERENCE', 'LLAMA', 'LLM'];

function setOnce<K, V>(map: Map<K, V>, key: K, value: V): void {
  if (!map.has(key)) map.set(key, value);
}

function ensureGlobal(flags: string): string {
  return flags.includes('g') ? flags : `${flags}g`;
}
