import type { Confidence } from '../../schema/surface.js';

export type SdkCapability =
  | 'completion'
  | 'embedding'
  | 'tool-calling'
  | 'local-inference'
  | 'vector-store'
  | 'agent-framework'
  | 'guardrails';

export interface KnownSdk {
  id: string;
  vendor: string;
  /**
   * Exact distribution names. Never substrings: `ai` is a real npm package and
   * `aioli` is a different one, so every lookup is an equality test.
   */
  packages: { npm?: string[]; pypi?: string[] };
  /** Regex sources matched against an import specifier, compiled once. */
  importPatterns: { lang: 'js' | 'py'; pattern: string }[];
  /** Environment variable names. `*` matches any run of name characters. */
  envVarPatterns: string[];
  capabilities: SdkCapability[];
  /**
   * Confidence for dependency and import evidence. Defaults to `high` — the
   * package name is right there in the manifest. Lowered only for general
   * numerical libraries, where the presence of the package says a model may be
   * running locally but not that one is.
   */
  baseConfidence?: Confidence;
}

/**
 * The built-in SDK registry: pure data, no behaviour.
 *
 * Two packages a reader will look for and not find, with the reasoning:
 *
 * `boto3` is not listed under aws-bedrock. It is the entire AWS SDK; the vast
 * majority of repositories that depend on it never call Bedrock. Claiming an
 * AI surface from `boto3` would poison every downstream compliance artifact
 * with false positives, so Python Bedrock usage is instead surfaced by the
 * model-id detector (`anthropic.claude-*-v1:0`, `amazon.titan-*`) and by the
 * `BEDROCK_*` environment variables below. A dependency line is not evidence
 * unless it is specific.
 *
 * `numpy`, `scipy` and `pandas` are absent for the same reason one level up:
 * they are data tooling, not inference.
 */
export const KNOWN_SDKS: readonly KnownSdk[] = [
  {
    id: 'openai',
    vendor: 'OpenAI',
    packages: { npm: ['openai'], pypi: ['openai'] },
    importPatterns: [
      { lang: 'js', pattern: '^openai(?:/|$)' },
      { lang: 'py', pattern: '^openai(?:\\.|$)' },
    ],
    envVarPatterns: ['OPENAI_*'],
    capabilities: ['completion', 'embedding', 'tool-calling'],
  },
  {
    id: 'anthropic',
    vendor: 'Anthropic',
    packages: {
      npm: ['@anthropic-ai/sdk', '@anthropic-ai/bedrock-sdk', '@anthropic-ai/vertex-sdk'],
      pypi: ['anthropic'],
    },
    importPatterns: [
      { lang: 'js', pattern: '^@anthropic-ai/' },
      { lang: 'py', pattern: '^anthropic(?:\\.|$)' },
    ],
    envVarPatterns: ['ANTHROPIC_*', 'CLAUDE_API_KEY'],
    capabilities: ['completion', 'tool-calling'],
  },
  {
    id: 'google-genai',
    vendor: 'Google',
    packages: {
      npm: ['@google/generative-ai', '@google/genai', '@google-cloud/vertexai'],
      pypi: ['google-generativeai', 'google-genai', 'google-cloud-aiplatform'],
    },
    importPatterns: [
      { lang: 'js', pattern: '^@google(?:-cloud)?/(?:generative-ai|genai|vertexai)' },
      { lang: 'py', pattern: '^(?:google\\.(?:generativeai|genai)|vertexai)(?:\\.|$)' },
    ],
    envVarPatterns: ['GOOGLE_API_KEY', 'GEMINI_API_KEY', 'GOOGLE_GENAI_*', 'VERTEX_*'],
    capabilities: ['completion', 'embedding', 'tool-calling'],
  },
  {
    id: 'vercel-ai-sdk',
    vendor: 'Vercel',
    // `ai` is the shortest package name in this registry and the reason every
    // lookup is exact-match: substring matching would claim `aioli`, `ai-cli`
    // and `openai-mock` as Vercel AI SDK dependencies.
    packages: { npm: ['ai'] },
    importPatterns: [
      { lang: 'js', pattern: '^ai$' },
      { lang: 'js', pattern: '^@ai-sdk/' },
    ],
    envVarPatterns: [],
    capabilities: ['completion', 'embedding', 'tool-calling', 'agent-framework'],
  },
  {
    id: 'langchain',
    vendor: 'LangChain',
    packages: {
      npm: ['langchain', '@langchain/core', '@langchain/openai', '@langchain/anthropic'],
      pypi: [
        'langchain',
        'langchain-core',
        'langchain-community',
        'langchain-openai',
        'langchain-anthropic',
        'langchain-google-genai',
        'langchain-aws',
        'langgraph',
      ],
    },
    importPatterns: [
      { lang: 'js', pattern: '^@langchain/' },
      { lang: 'js', pattern: '^langchain(?:/|$)' },
      { lang: 'py', pattern: '^lang(?:chain|graph|smith)[a-z0-9_]*(?:\\.|$)' },
    ],
    envVarPatterns: ['LANGCHAIN_*', 'LANGSMITH_*'],
    capabilities: ['completion', 'embedding', 'tool-calling', 'agent-framework'],
  },
  {
    id: 'llamaindex',
    vendor: 'LlamaIndex',
    packages: {
      npm: ['llamaindex', '@llamaindex/core'],
      pypi: ['llama-index', 'llama-index-core', 'llama-index-llms-openai'],
    },
    importPatterns: [
      { lang: 'js', pattern: '^(?:llamaindex|@llamaindex/)' },
      { lang: 'py', pattern: '^llama_index(?:\\.|$)' },
    ],
    envVarPatterns: ['LLAMA_CLOUD_API_KEY'],
    capabilities: ['completion', 'embedding', 'agent-framework'],
  },
  {
    id: 'huggingface',
    vendor: 'Hugging Face',
    packages: {
      npm: ['@huggingface/inference', '@huggingface/transformers'],
      pypi: ['transformers', 'huggingface-hub', 'datasets', 'accelerate'],
    },
    importPatterns: [
      { lang: 'js', pattern: '^@huggingface/' },
      { lang: 'py', pattern: '^(?:transformers|huggingface_hub)(?:\\.|$)' },
    ],
    envVarPatterns: ['HF_TOKEN', 'HUGGINGFACE_*', 'HUGGING_FACE_HUB_TOKEN'],
    capabilities: ['completion', 'embedding', 'local-inference'],
  },
  {
    id: 'cohere',
    vendor: 'Cohere',
    packages: { npm: ['cohere-ai'], pypi: ['cohere'] },
    importPatterns: [
      { lang: 'js', pattern: '^cohere-ai(?:/|$)' },
      { lang: 'py', pattern: '^cohere(?:\\.|$)' },
    ],
    envVarPatterns: ['COHERE_API_KEY', 'CO_API_KEY'],
    capabilities: ['completion', 'embedding', 'tool-calling'],
  },
  {
    id: 'mistral',
    vendor: 'Mistral AI',
    packages: { npm: ['@mistralai/mistralai'], pypi: ['mistralai'] },
    importPatterns: [
      { lang: 'js', pattern: '^@mistralai/' },
      { lang: 'py', pattern: '^mistralai(?:\\.|$)' },
    ],
    envVarPatterns: ['MISTRAL_API_KEY'],
    capabilities: ['completion', 'embedding', 'tool-calling'],
  },
  {
    id: 'groq',
    vendor: 'Groq',
    packages: { npm: ['groq-sdk'], pypi: ['groq'] },
    importPatterns: [
      { lang: 'js', pattern: '^groq-sdk(?:/|$)' },
      { lang: 'py', pattern: '^groq(?:\\.|$)' },
    ],
    envVarPatterns: ['GROQ_API_KEY'],
    capabilities: ['completion', 'tool-calling'],
  },
  {
    id: 'together',
    vendor: 'Together AI',
    packages: { npm: ['together-ai'], pypi: ['together'] },
    importPatterns: [
      { lang: 'js', pattern: '^together-ai(?:/|$)' },
      { lang: 'py', pattern: '^together(?:\\.|$)' },
    ],
    envVarPatterns: ['TOGETHER_API_KEY'],
    capabilities: ['completion', 'embedding'],
  },
  {
    id: 'replicate',
    vendor: 'Replicate',
    packages: { npm: ['replicate'], pypi: ['replicate'] },
    importPatterns: [
      { lang: 'js', pattern: '^replicate(?:/|$)' },
      { lang: 'py', pattern: '^replicate(?:\\.|$)' },
    ],
    envVarPatterns: ['REPLICATE_API_TOKEN'],
    capabilities: ['completion', 'local-inference'],
  },
  {
    id: 'ollama',
    vendor: 'Ollama',
    packages: { npm: ['ollama', 'ollama-ai-provider'], pypi: ['ollama'] },
    importPatterns: [
      { lang: 'js', pattern: '^ollama(?:-ai-provider)?(?:/|$)' },
      { lang: 'py', pattern: '^ollama(?:\\.|$)' },
    ],
    envVarPatterns: ['OLLAMA_*'],
    capabilities: ['completion', 'embedding', 'local-inference'],
  },
  {
    id: 'azure-openai',
    vendor: 'Microsoft Azure',
    packages: {
      npm: ['@azure/openai', '@azure-rest/ai-inference'],
      pypi: ['azure-ai-inference', 'azure-ai-ml'],
    },
    importPatterns: [
      { lang: 'js', pattern: '^@azure(?:-rest)?/(?:openai|ai-inference)' },
      { lang: 'py', pattern: '^azure\\.ai\\.(?:inference|openai)(?:\\.|$)' },
    ],
    envVarPatterns: ['AZURE_OPENAI_*'],
    capabilities: ['completion', 'embedding', 'tool-calling'],
  },
  {
    id: 'aws-bedrock',
    vendor: 'Amazon Web Services',
    packages: {
      npm: [
        '@aws-sdk/client-bedrock',
        '@aws-sdk/client-bedrock-runtime',
        '@aws-sdk/client-bedrock-agent-runtime',
      ],
    },
    importPatterns: [{ lang: 'js', pattern: '^@aws-sdk/client-bedrock' }],
    envVarPatterns: ['BEDROCK_*', 'AWS_BEDROCK_*'],
    capabilities: ['completion', 'embedding', 'tool-calling'],
  },
  {
    id: 'litellm',
    vendor: 'BerriAI',
    packages: { pypi: ['litellm'] },
    importPatterns: [{ lang: 'py', pattern: '^litellm(?:\\.|$)' }],
    envVarPatterns: ['LITELLM_*'],
    capabilities: ['completion', 'embedding', 'tool-calling'],
  },
  {
    id: 'instructor',
    vendor: 'Instructor',
    packages: { npm: ['@instructor-ai/instructor'], pypi: ['instructor'] },
    importPatterns: [
      { lang: 'js', pattern: '^@instructor-ai/' },
      { lang: 'py', pattern: '^instructor(?:\\.|$)' },
    ],
    envVarPatterns: [],
    capabilities: ['completion', 'tool-calling'],
  },
  {
    id: 'guardrails-ai',
    vendor: 'Guardrails AI',
    packages: { pypi: ['guardrails-ai'] },
    importPatterns: [{ lang: 'py', pattern: '^guardrails(?:\\.|$)' }],
    envVarPatterns: ['GUARDRAILS_*'],
    capabilities: ['guardrails'],
  },
  {
    id: 'chromadb',
    vendor: 'Chroma',
    packages: { npm: ['chromadb'], pypi: ['chromadb', 'chromadb-client'] },
    importPatterns: [
      { lang: 'js', pattern: '^chromadb(?:/|$)' },
      { lang: 'py', pattern: '^chromadb(?:\\.|$)' },
    ],
    envVarPatterns: ['CHROMA_*'],
    capabilities: ['vector-store', 'embedding'],
  },
  {
    id: 'pinecone',
    vendor: 'Pinecone',
    packages: { npm: ['@pinecone-database/pinecone'], pypi: ['pinecone', 'pinecone-client'] },
    importPatterns: [
      { lang: 'js', pattern: '^@pinecone-database/' },
      { lang: 'py', pattern: '^pinecone(?:\\.|$)' },
    ],
    envVarPatterns: ['PINECONE_*'],
    capabilities: ['vector-store'],
  },
  {
    id: 'weaviate',
    vendor: 'Weaviate',
    packages: { npm: ['weaviate-client', 'weaviate-ts-client'], pypi: ['weaviate-client'] },
    importPatterns: [
      { lang: 'js', pattern: '^weaviate-(?:ts-)?client(?:/|$)' },
      { lang: 'py', pattern: '^weaviate(?:\\.|$)' },
    ],
    envVarPatterns: ['WEAVIATE_*'],
    capabilities: ['vector-store'],
  },
  {
    id: 'qdrant',
    vendor: 'Qdrant',
    packages: { npm: ['@qdrant/js-client-rest'], pypi: ['qdrant-client'] },
    importPatterns: [
      { lang: 'js', pattern: '^@qdrant/' },
      { lang: 'py', pattern: '^qdrant_client(?:\\.|$)' },
    ],
    envVarPatterns: ['QDRANT_*'],
    capabilities: ['vector-store'],
  },
  {
    id: 'sentence-transformers',
    vendor: 'UKP Lab',
    packages: { pypi: ['sentence-transformers'] },
    importPatterns: [{ lang: 'py', pattern: '^sentence_transformers(?:\\.|$)' }],
    envVarPatterns: [],
    capabilities: ['embedding', 'local-inference'],
  },
  {
    id: 'pytorch',
    vendor: 'PyTorch Foundation',
    packages: { pypi: ['torch', 'torchvision', 'torchaudio'] },
    importPatterns: [{ lang: 'py', pattern: '^torch(?:vision|audio)?(?:\\.|$)' }],
    envVarPatterns: [],
    capabilities: ['local-inference'],
    // Torch is a tensor library. Its presence means a model *could* run in this
    // process, not that one does — the classifier should weigh it accordingly.
    baseConfidence: 'medium',
  },
  {
    id: 'tensorflow',
    vendor: 'Google',
    packages: { npm: ['@tensorflow/tfjs', '@tensorflow/tfjs-node'], pypi: ['tensorflow', 'keras'] },
    importPatterns: [
      { lang: 'js', pattern: '^@tensorflow/' },
      { lang: 'py', pattern: '^(?:tensorflow|keras)(?:\\.|$)' },
    ],
    envVarPatterns: [],
    capabilities: ['local-inference'],
    baseConfidence: 'medium',
  },
];
