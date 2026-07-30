import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';

/**
 * The site is static and the nav version is a literal, so nothing moved it when
 * a release did. 0.1.1 shipped to npm while ballast.theogandolphe.com kept
 * announcing v0.1.0 — the exact drift this tool sells protection from, on its
 * own front page. Release runs `pnpm verify`, so a stale nav now fails the
 * publish instead of surviving it.
 */
it('the site nav announces the version package.json is about to publish', async () => {
  const root = (p: string) => fileURLToPath(new URL(`../${p}`, import.meta.url));
  const { version } = JSON.parse(await readFile(root('package.json'), 'utf8'));
  const html = await readFile(root('site/index.html'), 'utf8');

  const nav = html.match(/<b>BALLAST<\/b> v(\d+\.\d+\.\d+)/);
  expect(
    nav,
    'site/index.html no longer contains the "<b>BALLAST</b> vX.Y.Z" nav line',
  ).not.toBeNull();
  expect(nav?.[1]).toBe(version);
});
