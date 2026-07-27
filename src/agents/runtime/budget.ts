import { BudgetExceededError } from './errors.js';

/**
 * Session token accounting and a cost estimate for the run summary.
 *
 * The budget is a hard stop checked *before* a call, not a total tallied after
 * one: an agent loop that has already blown the cap has already spent the
 * money. The cost figure is an estimate and is printed as one.
 */

export interface ModelPrice {
  inputPerMTok: number;
  outputPerMTok: number;
}

/**
 * List prices in USD per million tokens, as of 2026-07-28.
 *
 * Update this table when prices move; it is a table so that doing so is a
 * one-line diff a reviewer can check against the pricing page rather than a
 * hunt through arithmetic. Ids are matched by longest prefix, so dated
 * snapshots (`claude-haiku-4-5-20251001`) resolve to their family.
 *
 * Sonnet 5 carries introductory pricing of $2/$10 per MTok through 2026-08-31;
 * the list price below is the one that will be in force for most of a run's
 * life, so the estimate errs high rather than low.
 */
export const MODEL_PRICES_USD: Readonly<Record<string, ModelPrice>> = {
  'claude-fable-5': { inputPerMTok: 10, outputPerMTok: 50 },
  'claude-mythos-5': { inputPerMTok: 10, outputPerMTok: 50 },
  'claude-opus-5': { inputPerMTok: 5, outputPerMTok: 25 },
  'claude-opus-4-8': { inputPerMTok: 5, outputPerMTok: 25 },
  'claude-opus-4-7': { inputPerMTok: 5, outputPerMTok: 25 },
  'claude-opus-4-6': { inputPerMTok: 5, outputPerMTok: 25 },
  'claude-sonnet-5': { inputPerMTok: 3, outputPerMTok: 15 },
  'claude-sonnet-4-6': { inputPerMTok: 3, outputPerMTok: 15 },
  'claude-haiku-4-5': { inputPerMTok: 1, outputPerMTok: 5 },
};

export function priceFor(model: string): ModelPrice | undefined {
  const match = Object.keys(MODEL_PRICES_USD)
    .filter((id) => model === id || model.startsWith(`${id}-`))
    .sort((a, b) => b.length - a.length)[0];
  return match === undefined ? undefined : MODEL_PRICES_USD[match];
}

interface ModelUsage {
  inputTokens: number;
  outputTokens: number;
  calls: number;
}

export class TokenBudget {
  private readonly perModel = new Map<string, ModelUsage>();

  constructor(readonly maxTokens: number) {}

  get calls(): number {
    return this.sum((usage) => usage.calls);
  }

  get inputTokens(): number {
    return this.sum((usage) => usage.inputTokens);
  }

  get outputTokens(): number {
    return this.sum((usage) => usage.outputTokens);
  }

  get usedTokens(): number {
    return this.inputTokens + this.outputTokens;
  }

  /**
   * Call before dispatching, passing what the call could cost at worst — the
   * prompt size plus the output cap. Overshooting here is cheap; the failure
   * mode it prevents is a runaway loop billing past a ceiling the user set.
   */
  assertWithin(projectedTokens: number): void {
    const projected = this.usedTokens + projectedTokens;
    if (projected <= this.maxTokens) return;
    throw new BudgetExceededError(
      `Token budget exhausted: this run has used ${format(this.usedTokens)} tokens and the ` +
        `next call could add ${format(projectedTokens)}, over the ${format(this.maxTokens)} ` +
        'cap. Raise `agents.maxTokenBudget` in ballast.config.yaml or narrow the scan.',
      { usedTokens: this.usedTokens, projectedTokens, maxTokens: this.maxTokens },
    );
  }

  record(model: string, usage: { inputTokens: number; outputTokens: number }): void {
    const current = this.perModel.get(model) ?? { inputTokens: 0, outputTokens: 0, calls: 0 };
    this.perModel.set(model, {
      inputTokens: current.inputTokens + usage.inputTokens,
      outputTokens: current.outputTokens + usage.outputTokens,
      calls: current.calls + 1,
    });
  }

  /**
   * Estimate only. It applies list prices to billed tokens and ignores cache
   * reads and writes, which the API prices differently and reports separately,
   * so a cache-heavy run costs less than this says.
   */
  estimateCostUsd(): number {
    let total = 0;
    for (const [model, usage] of this.perModel) {
      const price = priceFor(model);
      if (!price) continue;
      total += (usage.inputTokens / 1e6) * price.inputPerMTok;
      total += (usage.outputTokens / 1e6) * price.outputPerMTok;
    }
    return total;
  }

  /** Models this run used that the price table does not know about. */
  unpricedModels(): string[] {
    return [...this.perModel.keys()].filter((model) => priceFor(model) === undefined).sort();
  }

  /** e.g. `4 calls · 61,240 in / 3,180 out · ~$0.28` */
  formatCostReport(): string {
    const unpriced = this.unpricedModels();
    const cost = formatUsd(this.estimateCostUsd()) + (unpriced.length > 0 ? '+' : '');
    const parts = [
      `${this.calls} call${this.calls === 1 ? '' : 's'}`,
      `${format(this.inputTokens)} in / ${format(this.outputTokens)} out`,
      `~${cost}`,
    ];
    if (unpriced.length > 0) parts.push(`no price for ${unpriced.join(', ')}`);
    return parts.join(' · ');
  }

  private sum(pick: (usage: ModelUsage) => number): number {
    let total = 0;
    for (const usage of this.perModel.values()) total += pick(usage);
    return total;
  }
}

function format(tokens: number): string {
  return tokens.toLocaleString('en-US');
}

function formatUsd(amount: number): string {
  if (amount > 0 && amount < 0.01) return '<$0.01';
  return `$${amount.toFixed(2)}`;
}
