import pc from 'picocolors';

/**
 * Ballast reads like a nautical chart: sparse, monospaced, and legible at a
 * glance. Charts do not decorate — every mark carries meaning, and the ones
 * that matter most are the warnings. The terminal output follows the same rule.
 *
 * Colour is always redundant with a symbol or a word, so the output survives
 * being piped to a file, read on a monochrome terminal, or seen by someone who
 * cannot distinguish the palette.
 */
export const mark = {
  ok: '·',
  material: '!',
  info: '~',
  bullet: '—',
  arrow: '→',
} as const;

export const ui = {
  title: (s: string) => pc.bold(s),
  dim: (s: string) => pc.dim(s),
  accent: (s: string) => pc.yellow(s),
  ok: (s: string) => pc.green(s),
  warn: (s: string) => pc.yellow(s),
  danger: (s: string) => pc.red(s),
  path: (s: string) => pc.cyan(s),
  count: (n: number) => pc.bold(String(n)),
};

/** A chart-legend rule: a labelled horizontal divider. */
export function rule(label?: string, width = 64): string {
  if (!label) return pc.dim('─'.repeat(width));
  const line = '─'.repeat(Math.max(0, width - label.length - 3));
  return pc.dim(`── ${label} ${line}`);
}

export function indent(lines: string[], by = 2): string {
  const pad = ' '.repeat(by);
  return lines.map((line) => pad + line).join('\n');
}

/** Aligns a two-column list without pulling in a table dependency. */
export function columns(rows: [string, string][], gap = 2): string[] {
  const width = Math.max(0, ...rows.map(([left]) => stripAnsi(left).length));
  return rows.map(
    ([left, right]) => left + ' '.repeat(width - stripAnsi(left).length + gap) + right,
  );
}

// biome-ignore lint/suspicious/noControlCharactersInRegex: measuring printable width requires matching the escape sequences themselves.
const ANSI = /\[[0-9;]*m/g;

export function stripAnsi(input: string): string {
  return input.replace(ANSI, '');
}

export function pluralize(n: number, singular: string, plural = `${singular}s`): string {
  return `${n} ${n === 1 ? singular : plural}`;
}
