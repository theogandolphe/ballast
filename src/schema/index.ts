/**
 * The single source of truth for every Ballast artifact.
 *
 * Each type is declared once as a Zod schema and used three ways: as a
 * TypeScript type at compile time, as a runtime validator when reading files
 * a user may have edited by hand, and as the JSON Schema handed to the model
 * when an agent is asked to produce that artifact. One definition, three jobs,
 * no drift between them.
 */
export * from './audit.js';
export * from './classification.js';
export * from './compliance.js';
export * from './config.js';
export * from './documents.js';
export * from './drift.js';
export * from './manifest.js';
export * from './surface.js';
