import type { TokenBudget } from './budget.js';
import type { ModelTransport, NormalizedRequest, NormalizedResponse } from './transport.js';

/**
 * Enforces a token ceiling on whatever transport it wraps.
 *
 * The budget lives here rather than being threaded through the orchestrator and
 * every role because the transport is already the one place every model call
 * passes through. A ceiling that each caller has to remember to check is a
 * ceiling that the next role added to the pipeline quietly escapes.
 *
 * The check happens before dispatch, on a projection rather than on the real
 * cost, because the real cost is only known once the money is spent. The
 * projection is the prompt as measured plus the output cap — pessimistic on
 * purpose, since the failure it exists to prevent is a runaway loop billing past
 * a limit the user set deliberately.
 */
export class BudgetedTransport implements ModelTransport {
  readonly kind: ModelTransport['kind'];

  constructor(
    private readonly inner: ModelTransport,
    private readonly budget: TokenBudget,
  ) {
    this.kind = inner.kind;
  }

  requestHash(req: NormalizedRequest): string {
    return this.inner.requestHash(req);
  }

  async complete(req: NormalizedRequest): Promise<NormalizedResponse> {
    this.budget.assertWithin(projectedTokens(req));
    const response = await this.inner.complete(req);
    this.budget.record(response.model, response.usage);
    return response;
  }
}

/**
 * A rough upper bound on what one call will cost.
 *
 * Four characters per token is the usual English approximation and it is close
 * enough for a ceiling: being wrong by twenty percent moves when the limit
 * trips, not whether it exists. Counting properly would mean a tokenizer
 * dependency and a network round trip per call, to defend a number the user
 * chose as an order of magnitude.
 */
export function projectedTokens(req: NormalizedRequest): number {
  const promptChars =
    req.system.length +
    JSON.stringify(req.messages).length +
    (req.tools ? JSON.stringify(req.tools).length : 0);
  return Math.ceil(promptChars / 4) + req.maxTokens;
}
