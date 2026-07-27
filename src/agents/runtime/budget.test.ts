import { describe, expect, it } from 'vitest';
import { MODEL_PRICES_USD, priceFor, TokenBudget } from './budget.js';
import { BudgetExceededError } from './errors.js';

describe('TokenBudget.assertWithin', () => {
  it('refuses the call that would cross the cap, before it is made', () => {
    // A budget checked after the fact is a receipt, not a cap: the money is
    // already spent by the time it reads over.
    const budget = new TokenBudget(10_000);
    const spend = (projected: number): void => {
      budget.assertWithin(projected);
      budget.record('claude-sonnet-5', { inputTokens: 5_000, outputTokens: 900 });
    };

    spend(6_000);
    expect(() => spend(6_000)).toThrow(BudgetExceededError);

    expect(budget.usedTokens).toBe(5_900);
    expect(budget.calls).toBe(1);
  });

  it('allows a call that lands exactly on the cap', () => {
    const budget = new TokenBudget(1_000);
    budget.record('claude-sonnet-5', { inputTokens: 400, outputTokens: 100 });

    expect(() => budget.assertWithin(500)).not.toThrow();
    expect(() => budget.assertWithin(501)).toThrow(BudgetExceededError);
  });

  it('says what was spent, what was projected and where the cap is set', () => {
    const budget = new TokenBudget(10_000);
    budget.record('claude-sonnet-5', { inputTokens: 9_000, outputTokens: 500 });

    let thrown: unknown;
    try {
      budget.assertWithin(2_000);
    } catch (error) {
      thrown = error;
    }

    expect(thrown).toBeInstanceOf(BudgetExceededError);
    const failure = thrown as BudgetExceededError;
    expect(failure.code).toBe('budget-exceeded');
    expect(failure.detail).toEqual({
      usedTokens: 9_500,
      projectedTokens: 2_000,
      maxTokens: 10_000,
    });
    expect(failure.message).toContain('9,500');
    expect(failure.message).toContain('10,000');
    expect(failure.message).toContain('agents.maxTokenBudget');
  });
});

describe('TokenBudget accounting', () => {
  it('accumulates across models and prices each at its own rate', () => {
    const budget = new TokenBudget(10_000_000);

    budget.record('claude-sonnet-5', { inputTokens: 1_000_000, outputTokens: 100_000 });
    budget.record('claude-sonnet-5', { inputTokens: 0, outputTokens: 100_000 });
    budget.record('claude-haiku-4-5', { inputTokens: 500_000, outputTokens: 100_000 });

    expect(budget.calls).toBe(3);
    expect(budget.inputTokens).toBe(1_500_000);
    expect(budget.outputTokens).toBe(300_000);
    expect(budget.usedTokens).toBe(1_800_000);

    // sonnet: 1.0 MTok in × $3 + 0.2 MTok out × $15 = $6.00
    // haiku:  0.5 MTok in × $1 + 0.1 MTok out × $5  = $1.00
    expect(budget.estimateCostUsd()).toBeCloseTo(7, 10);
  });

  it('counts tokens for a model it cannot price, and says so', () => {
    const budget = new TokenBudget(1_000_000);

    budget.record('claude-sonnet-5', { inputTokens: 1_000_000, outputTokens: 0 });
    budget.record('some-future-model', { inputTokens: 400_000, outputTokens: 200_000 });
    budget.record('another-unknown', { inputTokens: 1, outputTokens: 1 });

    expect(budget.usedTokens).toBe(1_600_002);
    // The estimate covers what it can rather than guessing or throwing; the
    // report has to make clear it is a floor.
    expect(budget.estimateCostUsd()).toBeCloseTo(3, 10);
    expect(budget.unpricedModels()).toEqual(['another-unknown', 'some-future-model']);
  });

  it('starts empty and estimates nothing', () => {
    const budget = new TokenBudget(1_000);

    expect(budget.calls).toBe(0);
    expect(budget.usedTokens).toBe(0);
    expect(budget.estimateCostUsd()).toBe(0);
    expect(budget.unpricedModels()).toEqual([]);
    expect(budget.formatCostReport()).toBe('0 calls · 0 in / 0 out · ~$0.00');
  });
});

describe('priceFor', () => {
  it('resolves a dated snapshot to its family by longest prefix', () => {
    expect(priceFor('claude-haiku-4-5-20251001')).toBe(MODEL_PRICES_USD['claude-haiku-4-5']);
    expect(priceFor('claude-haiku-4-5')).toEqual({ inputPerMTok: 1, outputPerMTok: 5 });
    expect(priceFor('claude-opus-4-8-20260210')).toEqual({ inputPerMTok: 5, outputPerMTok: 25 });
    expect(priceFor('claude-sonnet-5-20260101')).toEqual({ inputPerMTok: 3, outputPerMTok: 15 });
  });

  it('will not stretch a prefix across a version boundary', () => {
    // `claude-sonnet-50` is not a snapshot of `claude-sonnet-5`. Guessing here
    // would report a confident price for a model nobody has priced.
    expect(priceFor('claude-sonnet-50')).toBeUndefined();
    expect(priceFor('claude-sonnet')).toBeUndefined();
  });

  it('returns undefined rather than a fallback price for an unknown model', () => {
    expect(priceFor('gpt-4o')).toBeUndefined();
    expect(priceFor('')).toBeUndefined();
  });
});

describe('formatCostReport', () => {
  it('reports call count, token totals and the estimate', () => {
    const budget = new TokenBudget(1_000_000);
    budget.record('claude-sonnet-5', { inputTokens: 30_000, outputTokens: 1_000 });
    budget.record('claude-sonnet-5', { inputTokens: 30_000, outputTokens: 1_000 });
    budget.record('claude-haiku-4-5', { inputTokens: 620, outputTokens: 590 });
    budget.record('claude-haiku-4-5', { inputTokens: 620, outputTokens: 590 });

    // sonnet $0.21 + haiku $0.00714, rounded for display.
    expect(budget.formatCostReport()).toBe('4 calls · 61,240 in / 3,180 out · ~$0.22');
  });

  it('marks the estimate as a floor when a model has no price', () => {
    const budget = new TokenBudget(1_000_000);
    budget.record('claude-sonnet-5', { inputTokens: 1_000_000, outputTokens: 0 });
    budget.record('some-future-model', { inputTokens: 1_000, outputTokens: 100 });

    const report = budget.formatCostReport();

    expect(report).toContain('~$3.00+');
    expect(report).toContain('no price for some-future-model');
  });

  it('does not round a real cost down to zero, or pluralize a single call', () => {
    const budget = new TokenBudget(1_000_000);
    budget.record('claude-haiku-4-5', { inputTokens: 100, outputTokens: 10 });

    expect(budget.formatCostReport()).toBe('1 call · 100 in / 10 out · ~<$0.01');
  });
});
