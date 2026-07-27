import { createHash } from 'node:crypto';

/**
 * Deterministic JSON: object keys sorted, arrays left in their given order.
 *
 * Everything that gets hashed goes through here first. Without it, two scans of
 * an identical tree could serialize keys in a different order and produce
 * different hashes, and `ballast check` would flag drift that does not exist.
 */
export function canonicalize(value: unknown): string {
  return JSON.stringify(sortValue(value));
}

function sortValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortValue);
  if (value === null || typeof value !== 'object') return value;

  const source = value as Record<string, unknown>;
  const sorted: Record<string, unknown> = {};
  for (const key of Object.keys(source).sort()) {
    const entry = source[key];
    // Dropping undefined keeps `{a: 1}` and `{a: 1, b: undefined}` equivalent,
    // which matters because optional fields come and go between detector runs.
    if (entry !== undefined) sorted[key] = sortValue(entry);
  }
  return sorted;
}

export function sha256(input: string): string {
  return createHash('sha256').update(input, 'utf8').digest('hex');
}

/** Content hash of any value, canonicalized first. Truncated for readability. */
export function contentHash(value: unknown, length = 16): string {
  return sha256(canonicalize(value)).slice(0, length);
}
