import { describe, expect, it } from 'vitest';
import { TokenBudget } from './budget.js';
import { BudgetedTransport, projectedTokens } from './budgeted.js';
import { BudgetExceededError } from './errors.js';
import type { ModelTransport, NormalizedRequest, NormalizedResponse } from './transport.js';

class CountingTransport implements ModelTransport {
  readonly kind = 'replay';
  calls = 0;

  constructor(private readonly usage = { inputTokens: 1_000, outputTokens: 500 }) {}

  requestHash(): string {
    return 'hash';
  }

  async complete(req: NormalizedRequest): Promise<NormalizedResponse> {
    this.calls++;
    return {
      content: [],
      stopReason: 'end_turn',
      usage: this.usage,
      model: req.model,
    };
  }
}

function request(overrides: Partial<NormalizedRequest> = {}): NormalizedRequest {
  return {
    role: 'drafter',
    promptVersion: '1',
    model: 'claude-sonnet-5',
    system: 'You are a drafter.',
    messages: [{ role: 'user', content: 'Write the assessment.' }],
    maxTokens: 1_000,
    ...overrides,
  };
}

describe('BudgetedTransport', () => {
  it('passes calls through while there is budget left', async () => {
    const inner = new CountingTransport();
    const transport = new BudgetedTransport(inner, new TokenBudget(100_000));

    await transport.complete(request());
    await transport.complete(request());

    expect(inner.calls).toBe(2);
  });

  it('refuses the call that would exceed the ceiling, before spending it', async () => {
    // The point of a ceiling is that it stops the spend, not that it reports
    // the overspend afterwards. The inner transport must never see the request.
    // The first call fits and consumes the whole ceiling; the second is refused
    // on its projection alone, before the transport is ever reached.
    const inner = new CountingTransport({ inputTokens: 40_000, outputTokens: 10_000 });
    const transport = new BudgetedTransport(inner, new TokenBudget(50_000));

    await transport.complete(request());

    await expect(transport.complete(request())).rejects.toThrow(BudgetExceededError);
    expect(inner.calls).toBe(1);
  });

  it('records what each call actually cost, not what it projected', async () => {
    const budget = new TokenBudget(100_000);
    const transport = new BudgetedTransport(new CountingTransport(), budget);

    await transport.complete(request());

    expect(budget.inputTokens).toBe(1_000);
    expect(budget.outputTokens).toBe(500);
    expect(budget.calls).toBe(1);
  });

  it('attributes usage to the model the response came from', async () => {
    // A response may name a dated snapshot of the model that was requested, and
    // the cost estimate should follow the one that was actually billed.
    const budget = new TokenBudget(100_000);
    const transport = new BudgetedTransport(new CountingTransport(), budget);

    await transport.complete(request({ model: 'claude-haiku-4-5-20251001' }));

    expect(budget.formatCostReport()).toContain('1 call');
    expect(budget.unpricedModels()).toEqual([]);
  });

  it('reports the transport kind it wraps, so offline runs still read as offline', () => {
    const transport = new BudgetedTransport(new CountingTransport(), new TokenBudget(1));

    expect(transport.kind).toBe('replay');
  });
});

describe('projectedTokens', () => {
  it('counts the prompt and the output cap, since both get billed', () => {
    const small = projectedTokens(request({ maxTokens: 100 }));
    const large = projectedTokens(request({ maxTokens: 8_000 }));

    expect(large - small).toBe(7_900);
  });

  it('grows with the size of the conversation', () => {
    const short = projectedTokens(request());
    const long = projectedTokens(
      request({ messages: [{ role: 'user', content: 'x'.repeat(40_000) }] }),
    );

    expect(long).toBeGreaterThan(short + 9_000);
  });

  it('includes tool definitions, which are part of every request that carries them', () => {
    const withoutTools = projectedTokens(request());
    const withTools = projectedTokens(
      request({
        tools: [
          {
            name: 'read_file',
            description: 'x'.repeat(4_000),
            input_schema: { type: 'object', properties: {} },
          },
        ],
      }),
    );

    expect(withTools).toBeGreaterThan(withoutTools + 900);
  });
});
