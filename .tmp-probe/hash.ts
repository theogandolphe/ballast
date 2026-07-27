import { computeRequestHash, type NormalizedRequest } from '../src/agents/runtime/transport.js';

const root = '/Users/ci-runner/checkout';
const req: NormalizedRequest = {
  role: 'surveyor',
  promptVersion: 'surveyor@1',
  model: 'claude-sonnet-5',
  system: `Audit this repository. Its entry point is ${root}/src/index.ts.`,
  messages: [
    { role: 'user', content: [{ type: 'text', text: `Read ${root}/src/agent.ts and report.` }] },
  ],
  maxTokens: 4096,
};

const entry = {
  seq: 0,
  role: 'surveyor',
  promptVersion: 'surveyor@1',
  requestHash: computeRequestHash(req, root),
  model: 'claude-sonnet-5',
  response: {
    content: [
      { type: 'text', text: 'The surface is one model call behind one route.', citations: null },
    ],
    stopReason: 'end_turn',
    usage: { inputTokens: 812, outputTokens: 64 },
    model: 'claude-sonnet-5',
  },
  recordedAt: '2026-07-01T09:15:00.000Z',
};
console.log(JSON.stringify(entry));
