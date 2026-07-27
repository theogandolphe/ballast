import { expect } from 'vitest';

/**
 * Generated artifacts embed a timestamp, a session id and the Ballast version.
 * None of those say anything about correctness, and all three would make every
 * snapshot fail on the next run. Scrub them so snapshots assert on content.
 */
expect.addSnapshotSerializer({
  test: (value) => typeof value === 'string' && VOLATILE.some((r) => r.test(value)),
  serialize: (value: string) => JSON.stringify(scrubVolatile(value)),
});

const VOLATILE: RegExp[] = [
  /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z/,
  /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i,
];

export function scrubVolatile(input: string): string {
  return input
    .replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z/g, '<timestamp>')
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '<uuid>');
}

/** Absolute paths differ per machine; tests assert on repo-relative output. */
export function scrubRoot(input: string, root: string): string {
  return input.split(root).join('<root>');
}
