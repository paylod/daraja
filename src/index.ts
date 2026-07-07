/**
 * @paylodhq/daraja — a tiny, typed, runtime-agnostic SDK for Safaricom's Daraja (M-Pesa) API.
 *
 * ```ts
 * import { Daraja } from "@paylodhq/daraja";
 *
 * const daraja = new Daraja({ consumerKey, consumerSecret, environment: "sandbox", shortcode, passkey });
 * const res = await daraja.stkPush({
 *   amount: 10, phoneNumber: "254708374149", accountReference: "INV-1", callbackUrl: "https://example.com/cb",
 * });
 * console.log(res.CheckoutRequestID);
 * ```
 *
 * Maintained by paylod (https://paylod.dev). MIT licensed.
 */

// Client
export { Daraja } from "./client.js";

// Errors + decoding
export { DarajaError } from "./errors.js";
export type {
  DarajaErrorOptions,
  DarajaErrorCategory,
  DecodedResult,
} from "./errors.js";
export { decodeResultCode, isSuccessCode, ERROR_CATALOG } from "./error-catalog.js";

// Callback parsing
export { parseStkCallback, isStkCallback } from "./callbacks.js";
export type { StkCallbackResult } from "./callbacks.js";

// Helpers
export { normalizePhone, isValidPhone, assertAmount } from "./phone.js";
export { timestamp, stkPassword, basicAuth, base64 } from "./primitives.js";
export { darajaHost, darajaUrl, isEnvironment } from "./hosts.js";

// Pure request builders (advanced / testing)
export { buildStkPushBody, buildStkQueryBody, STK_PUSH_PATH, STK_QUERY_PATH } from "./stk.js";
export { buildQrBody, QR_GENERATE_PATH } from "./qr.js";
export {
  buildC2bRegisterBody,
  buildC2bSimulateBody,
  C2B_REGISTER_PATH,
  C2B_SIMULATE_PATH,
} from "./c2b.js";

// Coming-soon initiator-credential builders (B2C / Reversal / etc.)
export {
  buildTransactionStatusBody,
  buildAccountBalanceBody,
  TRANSACTION_STATUS_PATH,
  ACCOUNT_BALANCE_PATH,
} from "./initiator.js";
export type {
  TransactionStatusParams,
  AccountBalanceParams,
  IdentifierType,
} from "./initiator.js";

// Public types
export type {
  Environment,
  DarajaConfig,
  StkTransactionType,
  QrTransactionType,
  C2bCommandId,
  C2bResponseType,
  StkPushInput,
  StkPushResponse,
  StkQueryInput,
  StkQueryResponse,
  QrInput,
  QrResponse,
  C2bRegisterInput,
  C2bRegisterResponse,
  C2bSimulateInput,
  C2bSimulateResponse,
} from "./types.js";
