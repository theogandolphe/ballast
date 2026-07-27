import type { Finding } from '../../schema/surface.js';
import { LineMap, lexSource, spanText } from '../source.js';
import type { Detector, FileContext, FileSelector } from '../types.js';
import { makeFinding } from '../types.js';

const NAME = 'prompts';

/**
 * Prompt detection is guesswork and says so.
 *
 * There is no syntax that makes a string a prompt: the same template literal
 * is a system prompt, an email body or a SQL statement depending on where it
 * is sent, and static analysis cannot see where it is sent. So nothing here
 * rises above `medium` — a file named `screening.prompt.md` almost certainly
 * is one, but "almost certainly" is not the same claim as reading `openai`
 * out of a dependency manifest, and the confidence field is where that
 * distinction has to live.
 */
export const promptsDetector: Detector = {
  name: NAME,

  appliesTo({ repoPath, ext, lang }: FileSelector): boolean {
    return lang === 'js' || lang === 'py' || promptFileReason(repoPath, ext) !== undefined;
  },

  detect(ctx: FileContext): Finding[] {
    const reason = promptFileReason(ctx.repoPath, ctx.ext);
    if (reason) {
      return [
        makeFinding({
          detector: NAME,
          category: 'prompt',
          file: ctx.repoPath,
          evidence: basename(ctx.repoPath),
          confidence: 'medium',
          note: reason,
        }),
      ];
    }
    return fromLiterals(ctx);
  },
};

const PROMPT_DIRECTORIES = new Set(['prompts', 'prompt_templates', 'prompt-templates']);
const TEMPLATE_EXTENSIONS = new Set(['.jinja', '.jinja2', '.j2']);

function promptFileReason(repoPath: string, ext: string): string | undefined {
  const segments = repoPath.split('/');
  if (segments.slice(0, -1).some((segment) => PROMPT_DIRECTORIES.has(segment))) {
    return 'file lives in a prompt directory';
  }
  if (/\.prompt\./.test(basename(repoPath))) return 'file is named *.prompt.*';
  if (TEMPLATE_EXTENSIONS.has(ext)) return 'jinja template';
  return undefined;
}

/** Below this a literal is a label or an error message, not an instruction. */
const MIN_LITERAL_LENGTH = 200;

/** Openings that only appear when a string is addressing a model. */
const ROLE_MARKERS = [/\bYou are /, /^[ \t]*system:/im, /###\s*Instruction/i, /<\|system\|>/];

function fromLiterals(ctx: FileContext): Finding[] {
  if (ctx.lang === 'other') return [];
  const { strings } = lexSource(ctx.content, ctx.lang);
  const lines = new LineMap(ctx.content);
  const findings: Finding[] = [];

  for (const span of strings) {
    const text = spanText(ctx.content, span);
    if (text.length < MIN_LITERAL_LENGTH) continue;
    if (!ROLE_MARKERS.some((marker) => marker.test(text))) continue;

    findings.push(
      makeFinding({
        detector: NAME,
        category: 'prompt',
        file: ctx.repoPath,
        line: lines.lineAt(span.start),
        evidence: text,
        confidence: 'low',
        note: 'long string literal addressed to a model',
      }),
    );
  }

  return findings;
}

function basename(repoPath: string): string {
  return repoPath.split('/').at(-1) ?? repoPath;
}
