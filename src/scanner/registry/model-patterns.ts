export interface ModelIdPattern {
  pattern: RegExp;
  vendor: string;
  family: string;
  /**
   * Real model ids this pattern is expected to match. The registry test walks
   * every entry and asserts each example resolves back to this family, so a
   * pattern edit that quietly stops matching — or starts shadowing a
   * neighbour — fails the build instead of the next scan.
   */
  examples: string[];
}

/**
 * Model ids are matched inside string literals, not in prose.
 *
 * Each pattern is fenced by lookarounds instead of `\b` so that it still fires
 * on the prefixed forms providers actually use — `openai/gpt-4o`,
 * `models/gemini-2.0-flash`, `anthropic.claude-3-sonnet-20240229-v1:0` — while
 * refusing to match a longer identifier that merely contains the id, such as
 * `gpt-4omega` or `my_claude_wrapper`.
 */
function modelPattern(body: string, flags = ''): RegExp {
  return new RegExp(`(?<![A-Za-z0-9])(?:${body})(?![A-Za-z0-9])`, flags);
}

/**
 * The o-series is two characters long, so it gets a stricter left fence: a
 * hyphen or underscore before it means we are in the middle of some other
 * identifier, not at the start of a model id.
 */
function shortModelPattern(body: string, flags = ''): RegExp {
  return new RegExp(`(?<![A-Za-z0-9_-])(?:${body})(?![A-Za-z0-9_])`, flags);
}

export const MODEL_ID_PATTERNS: readonly ModelIdPattern[] = [
  {
    pattern: modelPattern('claude-(?:opus|sonnet|haiku|fable)-\\d+(?:-\\d+)*'),
    vendor: 'Anthropic',
    family: 'claude',
    examples: [
      'claude-opus-4-1',
      'claude-sonnet-4-5',
      'claude-haiku-4-5',
      'claude-fable-5',
      'claude-opus-4-1-20250805',
    ],
  },
  {
    pattern: modelPattern(
      'claude-(?:3(?:[.-]\\d)?-(?:opus|sonnet|haiku)|2(?:\\.\\d)?|instant-1(?:\\.\\d)?)' +
        '(?:-\\d{8}|-latest)?(?:-v\\d+:\\d+)?',
    ),
    vendor: 'Anthropic',
    family: 'claude-legacy',
    examples: [
      'claude-3-opus-20240229',
      'claude-3-5-sonnet-20241022',
      'claude-3-7-sonnet-latest',
      'claude-3-haiku-20240307',
      'claude-2.1',
    ],
  },
  {
    pattern: modelPattern(
      'gpt-4o(?:-(?:mini|audio|realtime|transcribe|tts|search)(?:-preview)?)*' +
        '(?:-\\d{4}-\\d{2}-\\d{2})?',
    ),
    vendor: 'OpenAI',
    family: 'gpt-4o',
    examples: ['gpt-4o', 'gpt-4o-mini', 'gpt-4o-2024-08-06', 'gpt-4o-mini-2024-07-18'],
  },
  {
    pattern: modelPattern('gpt-4\\.1(?:-(?:mini|nano))?(?:-\\d{4}-\\d{2}-\\d{2})?'),
    vendor: 'OpenAI',
    family: 'gpt-4.1',
    examples: ['gpt-4.1', 'gpt-4.1-mini', 'gpt-4.1-nano'],
  },
  {
    pattern: modelPattern('gpt-5(?:\\.\\d)?(?:-(?:mini|nano|chat|pro|codex)(?:-latest)?)*'),
    vendor: 'OpenAI',
    family: 'gpt-5',
    examples: ['gpt-5', 'gpt-5-mini', 'gpt-5.1', 'gpt-5-codex', 'gpt-5-chat-latest'],
  },
  {
    pattern: modelPattern(
      'gpt-(?:3\\.5-turbo|4)(?:-turbo)?(?:-\\d{1,3}k|-\\d{4})?(?:-preview)?' +
        '(?:-\\d{4}-\\d{2}-\\d{2})?',
    ),
    vendor: 'OpenAI',
    family: 'gpt-legacy',
    examples: ['gpt-3.5-turbo', 'gpt-4', 'gpt-4-turbo', 'gpt-4-32k', 'gpt-4-1106-preview'],
  },
  {
    pattern: shortModelPattern('o[134](?:-(?:mini|pro|preview))?'),
    vendor: 'OpenAI',
    family: 'o-series',
    examples: ['o1', 'o1-mini', 'o3', 'o3-mini', 'o4-mini'],
  },
  {
    pattern: modelPattern('text-embedding-(?:3-small|3-large|ada-002)'),
    vendor: 'OpenAI',
    family: 'text-embedding',
    examples: ['text-embedding-3-small', 'text-embedding-3-large', 'text-embedding-ada-002'],
  },
  {
    pattern: modelPattern(
      'gemini-\\d+(?:\\.\\d+)?-(?:pro|flash|ultra|nano)(?:-lite)?(?:-\\d+b)?' +
        '(?:-(?:exp|latest|preview)(?:-\\d{2}-\\d{2})?)?',
    ),
    vendor: 'Google',
    family: 'gemini',
    examples: [
      'gemini-1.5-pro',
      'gemini-2.0-flash',
      'gemini-2.5-flash-lite',
      'gemini-3-pro-preview',
      'gemini-1.5-flash-8b',
    ],
  },
  {
    pattern: modelPattern('(?:gemini-embedding-\\d{3}|text-embedding-00\\d)'),
    vendor: 'Google',
    family: 'gemini-embedding',
    examples: ['gemini-embedding-001', 'text-embedding-004'],
  },
  {
    pattern: modelPattern(
      '(?:meta-)?llama-?\\d+(?:\\.\\d+)?-?(?:\\d+b)?' +
        '(?:-(?:instruct|chat|vision|instant|guard|versatile|turbo|preview))*',
      'i',
    ),
    vendor: 'Meta',
    family: 'llama',
    examples: [
      'llama-3.1-8b-instruct',
      'llama3-70b',
      'Meta-Llama-3-8B-Instruct',
      'llama-3.3-70b-versatile',
    ],
  },
  {
    pattern: modelPattern(
      '(?:open-)?(?:mistral|mixtral|ministral|codestral|magistral|devstral|pixtral)' +
        '(?:-(?:tiny|small|medium|large|nemo|saba|latest|instruct|v\\d(?:\\.\\d)?|' +
        '\\d+x\\d+b|\\d+b|\\d{4,6}))+',
      'i',
    ),
    vendor: 'Mistral AI',
    family: 'mistral',
    examples: [
      'mistral-large-latest',
      'mistral-small-2503',
      'mixtral-8x7b',
      'codestral-latest',
      'pixtral-12b-2409',
      'open-mistral-nemo',
    ],
  },
  {
    pattern: modelPattern('deepseek-(?:chat|reasoner|coder|v\\d(?:\\.\\d)?|r\\d)(?:-v\\d)?', 'i'),
    vendor: 'DeepSeek',
    family: 'deepseek',
    examples: ['deepseek-chat', 'deepseek-reasoner', 'deepseek-r1', 'deepseek-coder-v2'],
  },
  {
    pattern: modelPattern(
      '(?:qwen-?\\d+(?:\\.\\d+)?(?:-\\d+b)?(?:-(?:instruct|chat|coder|vl|thinking))*' +
        '|qwen-(?:plus|turbo|max|long))',
      'i',
    ),
    vendor: 'Alibaba',
    family: 'qwen',
    examples: ['qwen2.5-72b-instruct', 'qwen3-32b', 'qwen-plus', 'Qwen2.5-7B-Instruct'],
  },
  {
    pattern: modelPattern('command-(?:r(?:-plus)?|a|light|nightly)(?:-\\d{2}-\\d{4})?'),
    vendor: 'Cohere',
    family: 'command',
    examples: ['command-r', 'command-r-plus', 'command-r-08-2024', 'command-a-03-2025'],
  },
  {
    pattern: modelPattern('embed-(?:english|multilingual)(?:-light)?-v\\d(?:\\.\\d)?'),
    vendor: 'Cohere',
    family: 'embed',
    examples: ['embed-english-v3.0', 'embed-multilingual-light-v3.0'],
  },
  {
    pattern: modelPattern('grok-\\d+(?:\\.\\d+)?(?:-(?:mini|fast|beta|vision|reasoning))*'),
    vendor: 'xAI',
    family: 'grok',
    examples: ['grok-4', 'grok-3-mini', 'grok-2-vision'],
  },
  {
    pattern: modelPattern(
      'voyage-(?:\\d(?:\\.\\d)?|(?:code|law|finance|multilingual|large|lite)-\\d(?:\\.\\d)?)' +
        '(?:-lite|-instruct)?',
    ),
    vendor: 'Voyage AI',
    family: 'voyage',
    examples: ['voyage-3', 'voyage-3.5', 'voyage-code-3', 'voyage-law-2'],
  },
  {
    pattern: modelPattern(
      '(?:all-(?:MiniLM-L\\d+|mpnet-base|distilroberta)-v\\d|nomic-embed-text(?:-v\\d(?:\\.\\d)?)?)',
      'i',
    ),
    vendor: 'Open source',
    family: 'sentence-embedding',
    examples: ['all-MiniLM-L6-v2', 'all-mpnet-base-v2', 'nomic-embed-text-v1.5'],
  },
  {
    pattern: modelPattern(
      '(?:amazon\\.titan-(?:text|embed)-[a-z0-9-]+|amazon\\.nova-(?:micro|lite|pro|premier)-v\\d:\\d)',
    ),
    vendor: 'Amazon Web Services',
    family: 'bedrock-native',
    examples: [
      'amazon.titan-text-express-v1',
      'amazon.titan-embed-text-v2',
      'amazon.nova-pro-v1:0',
    ],
  },
];
