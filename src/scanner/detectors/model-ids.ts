import type { Confidence, Finding } from '../../schema/surface.js';
import type { Registry } from '../registry/index.js';
import { LineMap, lexSource, type Span, spanText } from '../source.js';
import type { Detector, FileContext, FileSelector } from '../types.js';
import { makeFinding } from '../types.js';
import { extractImports } from './imports.js';

const NAME = 'model-ids';

/** Formats that carry model ids as configuration rather than as code. */
const CONFIG_EXTENSIONS = new Set(['.json', '.jsonc', '.yaml', '.yml', '.toml']);

/**
 * The model id is the one finding that names the thing actually making the
 * decision. A dependency says an SDK is available; `gpt-4o` says which system
 * answered the customer, which is the question every downstream artifact — the
 * manifest, the model card, the EU AI Act classification — is built around.
 *
 * The cost of that value is that a model id is just a string, and strings turn
 * up in changelogs, test assertions and error messages. So the confidence tier
 * records how the id was used, not merely that it appeared.
 */
export const modelIdsDetector: Detector = {
  name: NAME,

  appliesTo({ lang, ext }: FileSelector): boolean {
    return lang !== 'other' || CONFIG_EXTENSIONS.has(ext);
  },

  detect(ctx: FileContext, registry: Registry): Finding[] {
    // Config formats have no lexer of their own, but `#` is the comment
    // character in both YAML and TOML, so the Python lexer blanks their
    // comments correctly and leaves JSON — which has none — untouched.
    const { code, strings } = lexSource(ctx.content, ctx.lang === 'other' ? 'py' : ctx.lang);
    const lines = new LineMap(ctx.content);
    const importsSdk = importsKnownSdk(ctx, registry);
    const findings: Finding[] = [];

    for (const match of registry.matchModelIds(code)) {
      const literal = spanContaining(strings, match.index);
      // In source, an id that is not inside a string literal is an identifier
      // or a fragment of one. Config files are handed over unquoted often
      // enough (`model: gpt-4o`) that the same rule would blind us there.
      if (!literal && ctx.lang !== 'other') continue;

      const assigned = MODEL_ASSIGNMENT.test(linePrefix(code, match.index));
      const confidence: Confidence = assigned || importsSdk ? 'high' : 'medium';

      findings.push(
        makeFinding({
          detector: NAME,
          category: 'model-id',
          file: ctx.repoPath,
          line: lines.lineAt(match.index),
          evidence: literal ? spanText(ctx.content, literal) : lines.textAt(match.index),
          model: { id: match.id, vendor: match.vendor, family: match.family },
          confidence,
          note: noteFor(assigned, importsSdk),
        }),
      );
    }

    return findings;
  },
};

/**
 * A model id sitting to the right of a model-shaped key is a model this code
 * selects. The same id inside `assert.equal(payload.model, 'gpt-4o')` is a
 * mention of one. The trailing character class lets the key and the id be
 * separated by quotes, brackets and provider prefixes (`model: "openai/gpt-4o"`).
 */
const MODEL_ASSIGNMENT =
  /\b(?:model|model_?id|model_?name|deployment(?:_?name)?|engine|llm)['"`]?\s*[:=]\s*[-\w@./[({'"`]*$/i;

function noteFor(assigned: boolean, importsSdk: boolean): string {
  if (assigned) return 'assigned to a model parameter';
  if (importsSdk) return 'in a file that imports a known AI SDK';
  return 'string literal mention';
}

function importsKnownSdk(ctx: FileContext, registry: Registry): boolean {
  const lang = ctx.lang;
  if (lang === 'other') return false;
  return extractImports(ctx).some((site) => registry.sdkForImport(lang, site.specifier));
}

function spanContaining(spans: Span[], offset: number): Span | undefined {
  return spans.find((span) => offset >= span.start && offset < span.end);
}

/** The text from the start of the line up to `offset`. */
function linePrefix(code: string, offset: number): string {
  return code.slice(code.lastIndexOf('\n', offset - 1) + 1, offset);
}
