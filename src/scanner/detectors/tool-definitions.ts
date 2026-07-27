import type { Finding } from '../../schema/surface.js';
import { isInsideSpan, LineMap, lexSource } from '../source.js';
import type { Detector, FileContext, FileSelector, SourceLang } from '../types.js';
import { makeFinding } from '../types.js';

const NAME = 'tool-definitions';

interface ToolSignal {
  pattern: RegExp;
  /** Restricts a signal whose syntax only means this in one language. */
  lang?: SourceLang;
  note: string;
  /**
   * `parameters` is a common field name. It only indicates a tool when the
   * object around it also names and describes the thing being called.
   */
  needsSchemaObject?: boolean;
}

/**
 * Tool definitions are where an AI system stops answering and starts acting on
 * the world. A new one can change a system's risk profile even when no model
 * changed — the same model, newly able to issue refunds, is a different system
 * to a regulator — so they are collected as first-class evidence rather than
 * inferred from the SDK.
 */
export const toolDefinitionsDetector: Detector = {
  name: NAME,

  appliesTo({ lang }: FileSelector): boolean {
    return lang === 'js' || lang === 'py';
  },

  detect(ctx: FileContext): Finding[] {
    if (ctx.lang === 'other') return [];
    const { code, strings } = lexSource(ctx.content, ctx.lang);
    const lines = new LineMap(ctx.content);
    const findings: Finding[] = [];

    for (const signal of SIGNALS) {
      if (signal.lang && signal.lang !== ctx.lang) continue;
      signal.pattern.lastIndex = 0;
      for (const match of code.matchAll(signal.pattern)) {
        if (match.index === undefined || isInsideSpan(strings, match.index)) continue;
        if (signal.needsSchemaObject && !describesATool(code, match.index)) continue;

        findings.push(
          makeFinding({
            detector: NAME,
            category: 'tool-definition',
            file: ctx.repoPath,
            line: lines.lineAt(match.index),
            evidence: lines.textAt(match.index),
            confidence: 'medium',
            note: signal.note,
          }),
        );
      }
    }

    return findings;
  },
};

const SIGNALS: ToolSignal[] = [
  { pattern: /\btool\s*\(\s*\{/g, note: 'tool({ ... }) definition' },
  { pattern: /@tool\b/g, lang: 'py', note: 'LangChain @tool decorator' },
  {
    pattern: /\bclass\s+\w+\s*(?:\(|extends\s)[^\n]*\bStructuredTool\b/g,
    note: 'StructuredTool subclass',
  },
  { pattern: /\b(?:tools|functions)\s*[:=]\s*\[/g, note: 'tool array handed to a model call' },
  { pattern: /\b(?:input_schema|inputSchema)['"]?\s*[:=]/g, note: 'input_schema' },
  {
    pattern: /\bparameters['"]?\s*[:=]/g,
    note: 'name + description + parameters schema',
    needsSchemaObject: true,
  },
];

/**
 * A brace-counting walk instead of a parser, bounded in both directions so a
 * file with unbalanced braces costs a fixed amount of work rather than a scan
 * of the whole source per match.
 */
const MAX_OBJECT_CHARS = 4000;

const NAME_KEY = /\bname['"]?\s*[:=]/;
const DESCRIPTION_KEY = /\bdescription['"]?\s*[:=]/;

function describesATool(code: string, index: number): boolean {
  const object = enclosingObject(code, index);
  return object !== undefined && NAME_KEY.test(object) && DESCRIPTION_KEY.test(object);
}

function enclosingObject(code: string, index: number): string | undefined {
  const start = openingBrace(code, index);
  if (start === undefined) return undefined;

  let depth = 0;
  for (let i = start; i < code.length && i - start < MAX_OBJECT_CHARS; i++) {
    const ch = code[i];
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) return code.slice(start, i + 1);
    }
  }
  return undefined;
}

function openingBrace(code: string, index: number): number | undefined {
  let depth = 0;
  for (let i = index; i >= 0 && index - i < MAX_OBJECT_CHARS; i--) {
    const ch = code[i];
    if (ch === '}') depth++;
    else if (ch === '{') {
      if (depth === 0) return i;
      depth--;
    }
  }
  return undefined;
}
