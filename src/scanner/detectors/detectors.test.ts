import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../../schema/config.js';
import type { Finding } from '../../schema/surface.js';
import { buildRegistry } from '../registry/index.js';
import type { Detector, FileContext } from '../types.js';
import { langForExtension } from '../types.js';
import { dependenciesDetector } from './dependencies.js';
import { envVarsDetector } from './env-vars.js';
import { importsDetector } from './imports.js';
import { modelIdsDetector } from './model-ids.js';
import { promptsDetector } from './prompts.js';
import { toolDefinitionsDetector } from './tool-definitions.js';

const registry = buildRegistry(DEFAULT_CONFIG);

function context(repoPath: string, content: string): FileContext {
  const ext = path.posix.extname(repoPath).toLowerCase();
  return { path: `/repo/${repoPath}`, repoPath, content, ext, lang: langForExtension(ext) };
}

async function run(detector: Detector, repoPath: string, content: string): Promise<Finding[]> {
  const ctx = context(repoPath, content);
  if (!detector.appliesTo(ctx)) return [];
  const result = await detector.detect(ctx, registry);
  return Array.isArray(result) ? result : result.findings;
}

describe('dependencies detector', () => {
  it('reads AI packages out of package.json', async () => {
    const findings = await run(
      dependenciesDetector,
      'package.json',
      JSON.stringify({ dependencies: { openai: '^4.68.0', express: '^4.19.2' } }),
    );

    expect(findings.map((f) => f.sdk)).toEqual(['openai']);
    expect(findings[0]?.confidence).toBe('high');
    expect(findings[0]?.category).toBe('sdk-dependency');
  });

  it('reads requirements.txt and pyproject.toml', async () => {
    const requirements = await run(
      dependenciesDetector,
      'requirements.txt',
      'langchain-openai==0.2.4\nrequests>=2.31.0\n',
    );
    const pyproject = await run(
      dependenciesDetector,
      'pyproject.toml',
      '[project]\nname = "x"\ndependencies = [\n  "anthropic>=0.40",\n  "httpx",\n]\n',
    );

    expect(requirements.map((f) => f.sdk)).toEqual(['langchain']);
    expect(pyproject.map((f) => f.sdk)).toEqual(['anthropic']);
  });

  it('does not mistake aioli for the ai package', async () => {
    const findings = await run(
      dependenciesDetector,
      'package.json',
      JSON.stringify({ dependencies: { aioli: '^1.2.0', 'openai-mock': '^0.3.0' } }),
    );

    expect(findings).toEqual([]);
  });
});

describe('imports detector', () => {
  it('resolves JavaScript and Python imports to SDKs', async () => {
    const js = await run(
      importsDetector,
      'src/agent.ts',
      "import OpenAI from 'openai';\nimport { tool } from 'ai';\n",
    );
    const py = await run(
      importsDetector,
      'app/agent.py',
      'from langchain_openai import ChatOpenAI\nimport requests\n',
    );

    expect(new Set(js.map((f) => f.sdk))).toEqual(new Set(['openai', 'vercel-ai-sdk']));
    expect(py.map((f) => f.sdk)).toEqual(['langchain']);
  });

  it('ignores commented-out imports', async () => {
    const findings = await run(
      importsDetector,
      'src/legacy.js',
      "// import OpenAI from 'openai';\n/* require('anthropic'); */\nexport const x = 1;\n",
    );

    expect(findings).toEqual([]);
  });

  it('does not match aioli against the ai package', async () => {
    const findings = await run(importsDetector, 'src/blend.js', "import aioli from 'aioli';\n");

    expect(findings).toEqual([]);
  });
});

describe('model-ids detector', () => {
  it('reports a model assigned to a model parameter at high confidence', async () => {
    const findings = await run(
      modelIdsDetector,
      'src/call.ts',
      "const res = await client.responses.create({ model: 'gpt-4o' });\n",
    );

    expect(findings).toHaveLength(1);
    expect(findings[0]?.model).toEqual({ id: 'gpt-4o', vendor: 'OpenAI', family: 'gpt-4o' });
    expect(findings[0]?.confidence).toBe('high');
  });

  it('promotes any literal in a file that imports a known SDK', async () => {
    const findings = await run(
      modelIdsDetector,
      'src/call.ts',
      "import Anthropic from '@anthropic-ai/sdk';\nconst ids = ['claude-sonnet-4-5'];\n",
    );

    expect(findings[0]?.confidence).toBe('high');
    expect(findings[0]?.model?.vendor).toBe('Anthropic');
  });

  it('hedges to medium for a bare mention in an unrelated file', async () => {
    const findings = await run(
      modelIdsDetector,
      'src/pipeline.test.js',
      "assert.equal(record.tag, 'gpt-4o');\n",
    );

    expect(findings).toHaveLength(1);
    expect(findings[0]?.confidence).toBe('medium');
  });

  it('ignores model ids in comments and outside string literals', async () => {
    const findings = await run(
      modelIdsDetector,
      'src/notes.ts',
      '// migrate off gpt-4o before Q3\nconst gpt4o = 1;\n',
    );

    expect(findings).toEqual([]);
  });

  it('reads unquoted model ids out of config files', async () => {
    const findings = await run(
      modelIdsDetector,
      'config/models.yaml',
      'default:\n  model: gemini-2.0-flash\n# fallback: claude-opus-4-1\n',
    );

    expect(findings.map((f) => f.model?.id)).toEqual(['gemini-2.0-flash']);
    expect(findings[0]?.confidence).toBe('high');
  });

  /**
   * Generous on purpose. The bound being defended is 49 seconds — what these
   * two inputs cost before the scan windows were capped — so anything in this
   * range proves the fix holds. Leaving it on vitest's 5s default made the test
   * flake on a loaded machine, which is worse than useless: a suite that goes
   * red for reasons unrelated to the code teaches people to rerun it.
   */
  const LINEAR_SCAN_TIMEOUT_MS = 20_000;

  /**
   * A minified bundle is one line, and both the assignment check and the
   * evidence lookup used to walk it from the start on every match. That is
   * quadratic in file size: a 470KB one-liner took 49 seconds, well inside the
   * 512KB the default config admits. These two run in milliseconds now, and the
   * suite's own timeout is the assertion — restore either unbounded scan and
   * this test hangs rather than merely slowing down.
   */
  it(
    'stays linear on a minified single-line file',
    async () => {
      const quoted = await run(
        modelIdsDetector,
        'public/bundle.js',
        'const a="gpt-4o";var b="claude-opus-4-1";'.repeat(12_000),
      );
      const unquoted = await run(
        modelIdsDetector,
        'config/models.yaml',
        'a: {model: gpt-4o, alt: claude-opus-4-1}, '.repeat(11_000),
      );

      expect(new Set(quoted.map((f) => f.model?.id))).toEqual(
        new Set(['gpt-4o', 'claude-opus-4-1']),
      );
      expect(unquoted.length).toBeGreaterThan(0);
      // Evidence is capped, so one enormous line cannot smuggle a whole file
      // into the surface and from there into an agent's context window.
      for (const finding of [...quoted, ...unquoted]) {
        expect(finding.evidence.length).toBeLessThanOrEqual(200);
      }
    },
    LINEAR_SCAN_TIMEOUT_MS,
  );

  it('still requires a word boundary before a model key', async () => {
    // The assignment window is capped at 200 characters, which means it can
    // open mid-identifier. `supermodel:` must not read as `model:`.
    const findings = await run(
      modelIdsDetector,
      'src/app.ts',
      `const x = 1; ${'/* pad */'.repeat(30)} const supermodel = "gpt-4o";\n`,
    );

    expect(findings[0]?.confidence).toBe('medium');
  });
});

describe('env-vars detector', () => {
  it('matches registry credentials at high confidence', async () => {
    const findings = await run(
      envVarsDetector,
      'src/client.ts',
      "new OpenAI({ apiKey: process.env.OPENAI_API_KEY });\nconst b = process.env['ANTHROPIC_API_KEY'];\n",
    );

    expect(findings.map((f) => f.evidence)).toEqual(['OPENAI_API_KEY', 'ANTHROPIC_API_KEY']);
    expect(findings.every((f) => f.confidence === 'high')).toBe(true);
    expect(findings[0]?.sdk).toBe('openai');
  });

  it('reads every Python accessor form', async () => {
    const findings = await run(
      envVarsDetector,
      'app/settings.py',
      'import os\n' +
        'a = os.environ["OPENAI_API_KEY"]\n' +
        'b = os.environ.get("COHERE_API_KEY")\n' +
        'c = os.getenv("GROQ_API_KEY")\n',
    );

    expect(findings.map((f) => f.evidence)).toEqual([
      'OPENAI_API_KEY',
      'COHERE_API_KEY',
      'GROQ_API_KEY',
    ]);
  });

  it('reads dotenv example files and records the name, not the value', async () => {
    const findings = await run(
      envVarsDetector,
      '.env.example',
      '# secrets\nOPENAI_API_KEY=put-yours-here\nPORT=3000\n',
    );

    expect(findings.map((f) => f.evidence)).toEqual(['OPENAI_API_KEY']);
    expect(findings[0]?.evidence).not.toContain('put-yours-here');
  });

  it('reads docker-compose environment blocks in both YAML forms', async () => {
    const findings = await run(
      envVarsDetector,
      'docker-compose.yml',
      'services:\n' +
        '  api:\n' +
        '    environment:\n' +
        // biome-ignore lint/suspicious/noTemplateCurlyInString: compose interpolation is the fixture.
        '      - ANTHROPIC_API_KEY=${ANTHROPIC_API_KEY}\n' +
        '  worker:\n' +
        '    environment:\n' +
        // biome-ignore lint/suspicious/noTemplateCurlyInString: compose interpolation is the fixture.
        '      MISTRAL_API_KEY: ${MISTRAL_API_KEY}\n',
    );

    expect(findings.map((f) => f.evidence)).toEqual(['ANTHROPIC_API_KEY', 'MISTRAL_API_KEY']);
  });

  it('leaves a GitHub Actions deployment environment alone', async () => {
    const findings = await run(
      envVarsDetector,
      '.github/workflows/deploy.yml',
      'jobs:\n  deploy:\n    environment:\n      name: production\n      url: https://example.com\n',
    );

    expect(findings).toEqual([]);
  });

  it('falls back to low confidence for a vendor-shaped secret it cannot place', async () => {
    const findings = await run(
      envVarsDetector,
      'src/config.ts',
      'const a = process.env.INTERNAL_LLM_TOKEN;\nconst b = process.env.SESSION_SECRET;\n',
    );

    expect(findings.map((f) => f.evidence)).toEqual(['INTERNAL_LLM_TOKEN']);
    expect(findings[0]?.confidence).toBe('low');
    expect(findings[0]?.sdk).toBeUndefined();
  });
});

describe('prompts detector', () => {
  it('flags prompt-shaped filenames at medium confidence', async () => {
    const byDirectory = await run(promptsDetector, 'prompts/triage.md', 'You are helpful.\n');
    const byName = await run(promptsDetector, 'src/screening.prompt.md', 'You are helpful.\n');
    const byTemplate = await run(promptsDetector, 'src/system.j2', '{{ role }}\n');

    for (const findings of [byDirectory, byName, byTemplate]) {
      expect(findings).toHaveLength(1);
      expect(findings[0]?.confidence).toBe('medium');
      expect(findings[0]?.category).toBe('prompt');
      expect(findings[0]?.line).toBeUndefined();
    }
  });

  it('flags long literals carrying a role marker at low confidence', async () => {
    const prompt = `You are a claims adjuster. ${'Assess the evidence carefully. '.repeat(8)}`;
    const findings = await run(promptsDetector, 'src/agent.ts', `const SYSTEM = \`${prompt}\`;\n`);

    expect(findings).toHaveLength(1);
    expect(findings[0]?.confidence).toBe('low');
  });

  it('ignores long literals with no role marker and short ones with', async () => {
    const long = await run(
      promptsDetector,
      'src/sql.ts',
      `const Q = \`${'select id, total from invoices where tenant = $1 '.repeat(6)}\`;\n`,
    );
    const short = await run(promptsDetector, 'src/copy.ts', "const T = 'You are almost done';\n");

    expect(long).toEqual([]);
    expect(short).toEqual([]);
  });

  it('never rises above medium', async () => {
    const findings = await run(
      promptsDetector,
      'prompt_templates/system.jinja',
      'You are a router.\n',
    );

    expect(findings.every((f) => f.confidence !== 'high')).toBe(true);
  });
});

describe('tool-definitions detector', () => {
  it('finds a Vercel AI SDK tool call', async () => {
    const findings = await run(
      toolDefinitionsDetector,
      'src/tools.ts',
      "export const weather = tool({\n  description: 'Get the weather',\n  parameters: schema,\n});\n",
    );

    expect(findings).toHaveLength(1);
    expect(findings[0]?.confidence).toBe('medium');
    expect(findings[0]?.category).toBe('tool-definition');
  });

  it('finds an OpenAI function schema and the array holding it', async () => {
    const findings = await run(
      toolDefinitionsDetector,
      'src/tools.ts',
      'export const tools = [\n' +
        '  {\n' +
        "    name: 'lookup_order',\n" +
        "    description: 'Look up an order.',\n" +
        "    parameters: { type: 'object', properties: {} },\n" +
        '  },\n' +
        '];\n',
    );

    expect(findings.map((f) => f.note)).toEqual([
      'tool array handed to a model call',
      'name + description + parameters schema',
    ]);
  });

  it('finds an Anthropic input_schema', async () => {
    const findings = await run(
      toolDefinitionsDetector,
      'src/tools.ts',
      "const t = { name: 'search', input_schema: { type: 'object' } };\n",
    );

    expect(findings.map((f) => f.note)).toEqual(['input_schema']);
  });

  it('finds LangChain decorators and StructuredTool subclasses', async () => {
    const decorated = await run(
      toolDefinitionsDetector,
      'app/tools.py',
      '@tool\ndef lookup(topic: str) -> str:\n    return ""\n',
    );
    const subclass = await run(
      toolDefinitionsDetector,
      'app/tools.py',
      'class RefundTool(StructuredTool):\n    name = "refund"\n',
    );

    expect(decorated.map((f) => f.note)).toEqual(['LangChain @tool decorator']);
    expect(subclass.map((f) => f.note)).toEqual(['StructuredTool subclass']);
  });

  it('ignores a parameters field that describes no tool', async () => {
    const findings = await run(
      toolDefinitionsDetector,
      'src/http.ts',
      'const req = { url, parameters: query, retries: 3 };\n',
    );

    expect(findings).toEqual([]);
  });
});
