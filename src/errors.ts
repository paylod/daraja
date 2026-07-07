/**
 * Typed, decoded Daraja errors.
 *
 * Every failure surfaced by the SDK is a {@link DarajaError}. Where Daraja gives us a
 * cryptic result code (e.g. `2001`), we decode it into a human message plus structured
 * metadata (category, retryable, a customer-facing message) via the error catalog.
 */

/** WHO/what is at fault — lets a merchant tell their config apart from the customer or M-Pesa. */
export type DarajaErrorCategory =
  | "customer"
  | "balance"
  | "limit"
  | "credentials"
  | "network"
  | "mpesa_system"
  | "validation"
  | "success";

/** A decoded, human-readable Daraja result code. */
export interface DecodedResult {
  /** The original ResultCode, normalized to a string. */
  code: string;
  title: string;
  cause: string;
  fix: string;
  category: DarajaErrorCategory;
  retryable: boolean;
  /** A message safe to show the paying customer. */
  customerMessage: string;
}

/** Options for constructing a {@link DarajaError}. */
export interface DarajaErrorOptions {
  /** Short machine code, e.g. a Daraja ResultCode or an SDK code like `INVALID_PHONE`. */
  code?: string;
  /** HTTP status, when the error originated from a Daraja HTTP response. */
  httpStatus?: number;
  /** The decoded result-code metadata, when available. */
  decoded?: DecodedResult;
  /** Whether the operation may reasonably be retried. */
  retryable?: boolean;
  /** The raw response body or upstream error for debugging. */
  raw?: unknown;
  /** The underlying error, preserved for stack traces. */
  cause?: unknown;
}

/**
 * The single error type thrown by the SDK.
 *
 * Inspect `.code`, `.decoded`, and `.retryable` to branch programmatically; log `.raw`
 * for the untouched Daraja payload.
 */
export class DarajaError extends Error {
  readonly code: string | undefined;
  readonly httpStatus: number | undefined;
  readonly decoded: DecodedResult | undefined;
  readonly retryable: boolean;
  readonly raw: unknown;

  constructor(message: string, options: DarajaErrorOptions = {}) {
    super(message, options.cause !== undefined ? { cause: options.cause } : undefined);
    this.name = "DarajaError";
    this.code = options.code ?? options.decoded?.code;
    this.httpStatus = options.httpStatus;
    this.decoded = options.decoded;
    this.retryable = options.retryable ?? options.decoded?.retryable ?? false;
    this.raw = options.raw;
    // Keep instanceof working across the ES target boundary.
    Object.setPrototypeOf(this, DarajaError.prototype);
  }

  /** Type guard for `catch (e)` blocks. */
  static is(value: unknown): value is DarajaError {
    return value instanceof DarajaError;
  }
}
