import type { Finding } from '../schema/surface.js';
import { contentHash } from '../util/canonical.js';
import type { Registry } from './registry/index.js';

export type SourceLang = 'js' | 'py' | 'other';

export interface FileContext {
  /** Absolute path on this machine. Never recorded in a finding. */
  path: string;
  /** Repo-relative, POSIX separators. This is what findings carry. */
  repoPath: string;
  content: string;
  /** Lowercased, including the leading dot. Empty for extensionless files. */
  ext: string;
  lang: SourceLang;
}

/** The subset of a file a detector needs to decide whether it wants the body. */
export type FileSelector = Pick<FileContext, 'repoPath' | 'ext' | 'lang'>;

/**
 * What a detector hands back.
 *
 * `incomplete` is how a detector admits it read a file it only partly
 * understood — an unsupported TOML construct, a package.json that will not
 * parse. The orchestrator folds those notes into `AISurface.skipped` so the
 * scan never claims coverage it does not have. A detector that has nothing to
 * confess can return the findings array directly.
 */
export interface DetectorOutput {
  findings: Finding[];
  incomplete?: string[];
}

export type DetectResult = Finding[] | DetectorOutput;

/**
 * A single unit of static evidence gathering.
 *
 * `detect` may return a promise so that a future AST-based detector can await
 * a parser without the orchestrator learning anything new. v1 detectors are
 * line- and regex-based on purpose: a large share of the repositories Ballast
 * targets are Python, so a real AST story means shipping tree-sitter WASM
 * grammars for every supported language — a heavy dependency and a slower
 * install, bought for marginal accuracy on import statements and string
 * literals, which are line-oriented anyway. The interface below is the seam:
 * when the accuracy gap justifies the weight, an AST detector slots in beside
 * the regex ones and the orchestrator is untouched.
 */
export interface Detector {
  name: string;
  /** Which files this detector wants. Called before the body is handed over. */
  appliesTo(ctx: FileSelector): boolean;
  detect(ctx: FileContext, registry: Registry): DetectResult | Promise<DetectResult>;
}

/**
 * Builds a finding with a content-addressed id.
 *
 * The id covers the detector, the file and the normalized evidence, and
 * nothing else. Two consequences are intentional: reformatting a line does not
 * change its id, and the same evidence found twice in one file collapses to a
 * single finding rather than two near-identical ones.
 */
export function makeFinding(fields: Omit<Finding, 'id'>): Finding {
  const evidence = normalizeEvidence(fields.evidence);
  return {
    ...fields,
    evidence,
    id: contentHash({ detector: fields.detector, file: fields.file, evidence }),
  };
}

export function normalizeEvidence(text: string, maxLength = 200): string {
  const collapsed = text.replace(/\s+/g, ' ').trim();
  return collapsed.length > maxLength ? `${collapsed.slice(0, maxLength - 1)}…` : collapsed;
}

export function langForExtension(ext: string): SourceLang {
  if (JS_EXTENSIONS.has(ext)) return 'js';
  if (PY_EXTENSIONS.has(ext)) return 'py';
  return 'other';
}

const JS_EXTENSIONS = new Set(['.js', '.jsx', '.mjs', '.cjs', '.ts', '.tsx', '.mts', '.cts']);
const PY_EXTENSIONS = new Set(['.py', '.pyi']);
