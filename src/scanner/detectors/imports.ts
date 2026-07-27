import type { Finding } from '../../schema/surface.js';
import type { Registry } from '../registry/index.js';
import { sdkConfidence } from '../registry/index.js';
import { isInsideSpan, LineMap, lexSource } from '../source.js';
import type { Detector, FileContext, FileSelector } from '../types.js';
import { makeFinding } from '../types.js';

const NAME = 'imports';

export interface ImportSite {
  specifier: string;
  offset: number;
}

/**
 * A dependency manifest says what a project may use; an import says what a
 * file does use. The two disagree often enough to be worth collecting
 * separately — vendored SDKs and monorepo workspaces show up here and nowhere
 * else, and a dependency nobody imports is a different governance question
 * from one that is called on every request.
 */
export const importsDetector: Detector = {
  name: NAME,

  appliesTo({ lang }: FileSelector): boolean {
    return lang === 'js' || lang === 'py';
  },

  detect(ctx: FileContext, registry: Registry): Finding[] {
    if (ctx.lang === 'other') return [];
    const lines = new LineMap(ctx.content);

    return extractImports(ctx).flatMap((site) => {
      const sdk = registry.sdkForImport(ctx.lang as 'js' | 'py', site.specifier);
      if (!sdk) return [];
      return [
        makeFinding({
          detector: NAME,
          category: 'import',
          file: ctx.repoPath,
          line: lines.lineAt(site.offset),
          evidence: lines.textAt(site.offset),
          sdk: sdk.id,
          confidence: sdkConfidence(sdk),
        }),
      ];
    });
  },
};

/**
 * Every module specifier imported by a file, with its offset.
 *
 * Comments are blanked out before matching, so a commented-out import is not
 * an import — a distinction that matters more than it sounds, because
 * "remove the AI call" pull requests routinely leave the import behind as a
 * comment, and reporting it would keep a decommissioned system on the books.
 * Matches whose keyword falls inside a string literal are dropped too, which
 * covers code generators and documentation embedded in template literals.
 */
export function extractImports(ctx: FileContext): ImportSite[] {
  if (ctx.lang === 'other') return [];
  const { code, strings } = lexSource(ctx.content, ctx.lang);
  const sites: ImportSite[] = [];
  const patterns = ctx.lang === 'js' ? JS_IMPORT_PATTERNS : PY_IMPORT_PATTERNS;

  for (const pattern of patterns) {
    pattern.lastIndex = 0;
    for (const match of code.matchAll(pattern)) {
      if (match.index === undefined || isInsideSpan(strings, match.index)) continue;
      const captured = match[1] ?? '';
      const specifiers = ctx.lang === 'py' ? splitPythonModules(captured) : [captured];
      for (const specifier of specifiers) {
        sites.push({ specifier, offset: match.index });
      }
    }
  }

  sites.sort((a, b) => a.offset - b.offset || a.specifier.localeCompare(b.specifier));
  return sites;
}

const JS_IMPORT_PATTERNS = [
  // `import x from 'y'`, `import type { A } from 'y'`, `import 'y'`.
  /\bimport\b(?:\s+type)?\s*(?:[^'"();]*?\bfrom\s*)?['"]([^'"\n]+)['"]/g,
  // `export * from 'y'`, `export { a } from 'y'`.
  /\bexport\b(?:\s+type)?\s*[^'"();]*?\bfrom\s*['"]([^'"\n]+)['"]/g,
  // `await import('y')` and `require('y')`.
  /\bimport\s*\(\s*['"]([^'"\n]+)['"]/g,
  /\brequire\s*\(\s*['"]([^'"\n]+)['"]/g,
];

const PY_IMPORT_PATTERNS = [
  /^[ \t]*import[ \t]+([A-Za-z_][\w.]*(?:[ \t]+as[ \t]+\w+)?(?:[ \t]*,[ \t]*[A-Za-z_][\w.]*(?:[ \t]+as[ \t]+\w+)?)*)/gm,
  /^[ \t]*from[ \t]+([A-Za-z_][\w.]*)[ \t]+import[ \t]/gm,
];

/** `import a.b as c, d` names two modules; `from x.y import z` names one. */
function splitPythonModules(captured: string): string[] {
  return captured
    .split(',')
    .map((part) => (part.trim().split(/\s+as\s+/)[0] ?? '').trim())
    .filter((part) => part.length > 0);
}
