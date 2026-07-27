/**
 * Every failure the runtime can produce, as a class the CLI can switch on.
 *
 * A `code` travels with each error so the CLI can map a failure to an exit code
 * and a remediation line without string-matching messages, and so the audit log
 * can record what went wrong without recording the prompt that caused it.
 */
export type BallastErrorCode =
  | 'schema-validation'
  | 'cassette-mismatch'
  | 'cassette-invalid'
  | 'missing-api-key'
  | 'budget-exceeded'
  | 'transport';

export class BallastError extends Error {
  /**
   * Process exit code when this error reaches the CLI boundary.
   *
   * One for everything so far: a failed run is a failed run. The seam is here
   * because `check` already distinguishes drift (1) from a missing baseline
   * (2), and a subclass that wants its own code should not have to string-match
   * its way out of the CLI's error handler. Nothing overrides it yet.
   */
  readonly exitCode: number = 1;

  constructor(
    readonly code: BallastErrorCode,
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = 'BallastError';
  }
}

/**
 * A model returned a `submit_result` payload that its schema rejected.
 *
 * The payload rides on the error rather than in the message: the message is
 * safe to write to the audit log and to print, the payload is not (it can carry
 * excerpts of the customer source the agent was reasoning about).
 */
export class SchemaValidationError extends BallastError {
  constructor(
    message: string,
    readonly detail: {
      role: string;
      schemaName: string;
      attempts: number;
      issues: string;
      /** Exactly what the model sent, for a `--debug` dump. Never logged. */
      payload: unknown;
    },
    options?: ErrorOptions,
  ) {
    super('schema-validation', message, options);
    this.name = 'SchemaValidationError';
  }
}

export class CassetteMismatchError extends BallastError {
  constructor(message: string) {
    super('cassette-mismatch', message);
    this.name = 'CassetteMismatchError';
  }
}

export class MissingApiKeyError extends BallastError {
  constructor() {
    super(
      'missing-api-key',
      'ANTHROPIC_API_KEY is not set. Export a key to run the agents against the ' +
        'live API, or pass `--offline <cassette>` to replay a recorded session. ' +
        '`ballast scan`, `ballast check` and `ballast demo` need no key at all.',
    );
    this.name = 'MissingApiKeyError';
  }
}

export class BudgetExceededError extends BallastError {
  constructor(
    message: string,
    readonly detail: { usedTokens: number; projectedTokens: number; maxTokens: number },
  ) {
    super('budget-exceeded', message);
    this.name = 'BudgetExceededError';
  }
}

/** The model API failed in a way retrying did not fix. `cause` holds the SDK error. */
export class TransportError extends BallastError {
  constructor(
    message: string,
    readonly detail: { role: string; attempts: number; status?: number },
    options?: ErrorOptions,
  ) {
    super('transport', message, options);
    this.name = 'TransportError';
  }
}
