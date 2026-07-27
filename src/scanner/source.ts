import type { SourceLang } from './types.js';

/** Half-open `[start, end)` offsets into the original source. */
export interface Span {
  start: number;
  end: number;
}

export interface LexedSource {
  /**
   * The original text with comment bodies replaced by spaces. Same length as
   * the input, and newlines are preserved, so every offset and line number
   * still refers to the real file.
   */
  code: string;
  /** String literal spans, quotes included, in source order. */
  strings: Span[];
}

/**
 * A small lexer: it finds comments and string literals and stops.
 *
 * Detectors need exactly two things a plain regex cannot give them — "is this
 * match commented out?" and "is this match inside a string?" — and nothing
 * else about the grammar. Anything more would be a parser, and the tradeoff
 * that argues against parsing is spelled out on the `Detector` interface.
 */
export function lexSource(content: string, lang: SourceLang): LexedSource {
  if (lang === 'js') return lexCurlyBrace(content);
  if (lang === 'py') return lexPython(content);
  return { code: content, strings: [] };
}

function lexCurlyBrace(content: string): LexedSource {
  const code = content.split('');
  const strings: Span[] = [];
  let i = 0;

  while (i < content.length) {
    const ch = content[i];
    const next = content[i + 1];

    if (ch === '/' && next === '/') {
      i = blank(code, content, i, indexOfOrEnd(content, '\n', i));
      continue;
    }
    if (ch === '/' && next === '*') {
      const close = content.indexOf('*/', i + 2);
      i = blank(code, content, i, close === -1 ? content.length : close + 2);
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      const end = scanQuoted(content, i, ch, ch === '`');
      strings.push({ start: i, end });
      i = end;
      continue;
    }
    i++;
  }

  return { code: code.join(''), strings };
}

function lexPython(content: string): LexedSource {
  const code = content.split('');
  const strings: Span[] = [];
  let i = 0;

  while (i < content.length) {
    const ch = content[i];

    if (ch === '#') {
      i = blank(code, content, i, indexOfOrEnd(content, '\n', i));
      continue;
    }
    if (ch === '"' || ch === "'") {
      const triple = content.startsWith(ch.repeat(3), i);
      const end = triple ? scanTriple(content, i, ch) : scanQuoted(content, i, ch, false);
      strings.push({ start: i, end });
      i = end;
      continue;
    }
    i++;
  }

  return { code: code.join(''), strings };
}

/** Returns the offset just past the closing quote, or the end of input. */
function scanQuoted(content: string, start: number, quote: string, multiline: boolean): number {
  let i = start + 1;
  while (i < content.length) {
    const ch = content[i];
    if (ch === '\\') {
      i += 2;
      continue;
    }
    if (ch === quote) return i + 1;
    if (ch === '\n' && !multiline) return i;
    i++;
  }
  return content.length;
}

function scanTriple(content: string, start: number, quote: string): number {
  const fence = quote.repeat(3);
  let i = start + 3;
  while (i < content.length) {
    if (content[i] === '\\') {
      i += 2;
      continue;
    }
    if (content.startsWith(fence, i)) return i + 3;
    i++;
  }
  return content.length;
}

/** Overwrites `[from, to)` with spaces, leaving newlines in place. */
function blank(code: string[], content: string, from: number, to: number): number {
  for (let i = from; i < to; i++) {
    if (content[i] !== '\n') code[i] = ' ';
  }
  return to;
}

function indexOfOrEnd(content: string, needle: string, from: number): number {
  const at = content.indexOf(needle, from);
  return at === -1 ? content.length : at;
}

/** The string literal containing `offset`, if any. Spans arrive sorted and disjoint. */
export function spanContaining(spans: Span[], offset: number): Span | undefined {
  let low = 0;
  let high = spans.length - 1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    const span = spans[mid];
    if (!span) break;
    if (offset < span.start) high = mid - 1;
    else if (offset >= span.end) low = mid + 1;
    else return span;
  }
  return undefined;
}

export function isInsideSpan(spans: Span[], offset: number): boolean {
  return spanContaining(spans, offset) !== undefined;
}

/** Offset-to-line lookup for a single file, built once per detector run. */
export class LineMap {
  private readonly starts: number[] = [0];

  constructor(private readonly content: string) {
    for (let i = 0; i < content.length; i++) {
      if (content[i] === '\n') this.starts.push(i + 1);
    }
  }

  /** 1-based line number containing `offset`. */
  lineAt(offset: number): number {
    let low = 0;
    let high = this.starts.length - 1;
    while (low < high) {
      const mid = (low + high + 1) >> 1;
      if ((this.starts[mid] ?? 0) <= offset) low = mid;
      else high = mid - 1;
    }
    return low + 1;
  }

  /**
   * The line containing `offset`, without its newline, up to `maxChars`.
   *
   * The bound is load-bearing rather than cosmetic. Every caller passes the
   * result to `normalizeEvidence`, which cuts it to 200 characters anyway, and
   * a minified bundle is a single line: returning it in full would copy the
   * whole file once per match and make the scan quadratic in file size.
   */
  textAt(offset: number, maxChars = 4000): string {
    const start = this.starts[this.lineAt(offset) - 1] ?? 0;
    const limit = Math.min(this.content.length, start + maxChars);
    const newline = this.content.indexOf('\n', start);
    return this.content.slice(start, newline === -1 || newline > limit ? limit : newline);
  }
}

/** The quoted-string contents of a span, quotes stripped. */
export function spanText(content: string, span: Span): string {
  const raw = content.slice(span.start, span.end);
  const quote = raw[0];
  if (quote !== '"' && quote !== "'" && quote !== '`') return raw;
  const fence = raw.startsWith(quote.repeat(3)) ? 3 : 1;
  const tail = raw.length >= fence * 2 && raw.endsWith(quote.repeat(fence)) ? fence : 0;
  return raw.slice(fence, raw.length - tail);
}
