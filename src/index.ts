/**
 * Programmatic entry point.
 *
 * Ballast is a CLI first, but the scanner and diff are useful on their own —
 * a platform team wanting to inventory AI usage across a hundred repositories
 * should not have to shell out and parse stdout to do it.
 */

export {
  buildManifest,
  readManifest,
  readSurfaceBaseline,
  writeManifest,
} from './artifacts/manifest.js';
export { outputPaths } from './artifacts/paths.js';
export { loadConfig } from './config/load.js';
export { diffSurfaces, summarizeDrift } from './diff/index.js';
export {
  getProvision,
  KNOWLEDGE_BASE,
  KNOWLEDGE_BASE_VERSION,
  obligationsFor,
} from './knowledge/index.js';
export { scanRepo } from './scanner/index.js';
export { buildRegistry } from './scanner/registry/index.js';
export * from './schema/index.js';
export { BALLAST_VERSION } from './version.js';
