/**
 * Callback parsing — the part devs struggle with most.
 *
 * Daraja delivers STK results as a deeply nested envelope where the useful fields
 * (amount, receipt, phone) are buried in a `CallbackMetadata.Item[]` array of
 * `{Name, Value}` pairs — and on FAILURE that array is omitted entirely. This module
 * flattens the mess into one clean, typed {@link StkCallbackResult}.
 *
 * It also decodes the ResultCode into a human-readable error (see error-catalog).
 */

import { decodeResultCode, isSuccessCode } from "./error-catalog.js";
import type { DecodedResult } from "./errors.js";
import { DarajaError } from "./errors.js";

/** Clean, flattened STK callback result. */
export interface StkCallbackResult {
  /** `true` when ResultCode is 0. */
  readonly success: boolean;
  /** Daraja ResultCode (number). */
  readonly resultCode: number;
  /** Raw ResultDesc string from Daraja. */
  readonly resultDesc: string;
  /** M-Pesa receipt number (e.g. `NLJ7RT61SV`) — only present on success. */
  readonly mpesaReceiptNumber?: string;
  /** Amount paid (whole KES) — only present on success. */
  readonly amount?: number;
  /** Payer MSISDN (e.g. `254708374149`) — only present on success. */
  readonly phoneNumber?: string;
  /** Daraja's transaction date as an integer `YYYYMMDDHHMMSS` — only on success. */
  readonly transactionDate?: number;
  readonly merchantRequestId?: string;
  readonly checkoutRequestId?: string;
  /** Decoded, human-readable version of the ResultCode. */
  readonly decoded: DecodedResult;
  /** The untouched callback body, for logging/auditing. */
  readonly raw: unknown;
}

type Json = Record<string, unknown>;

function isObject(v: unknown): v is Json {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function asString(v: unknown): string | undefined {
  if (typeof v === "string") return v;
  if (typeof v === "number") return String(v);
  return undefined;
}

function asNumber(v: unknown): number | undefined {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v))) return Number(v);
  return undefined;
}

/** Flatten a `CallbackMetadata.Item[]` (`{Name, Value}`) array into a plain lookup. */
function flattenMetadata(items: unknown): Map<string, unknown> {
  const out = new Map<string, unknown>();
  if (!Array.isArray(items)) return out;
  for (const it of items) {
    if (!isObject(it)) continue;
    const name = asString(it.Name);
    if (name === undefined) continue;
    if ("Value" in it && it.Value !== undefined && it.Value !== null) out.set(name, it.Value);
  }
  return out;
}

/** Locate the `stkCallback` object whether it's wrapped in `Body` or posted at the top level. */
function findStkCallback(body: Json): Json | undefined {
  if (isObject(body.Body) && isObject((body.Body as Json).stkCallback)) {
    return (body.Body as Json).stkCallback as Json;
  }
  if (isObject(body.stkCallback)) return body.stkCallback as Json;
  return undefined;
}

/**
 * Parse an STK Push callback body into a clean, typed {@link StkCallbackResult}.
 *
 * Accepts `unknown` and narrows internally, so you can pass `await req.json()` (or an
 * already-parsed object) directly. On failure callbacks the metadata fields are absent
 * but `decoded` still explains what went wrong.
 *
 * @throws {DarajaError} with code `UNRECOGNIZED_CALLBACK` if the body is not an STK
 *   callback envelope.
 */
export function parseStkCallback(body: unknown): StkCallbackResult {
  if (typeof body === "string") {
    try {
      body = JSON.parse(body) as unknown;
    } catch {
      throw new DarajaError("Callback body is a string but not valid JSON.", {
        code: "UNRECOGNIZED_CALLBACK",
        raw: body,
      });
    }
  }
  if (!isObject(body)) {
    throw new DarajaError("Callback body is not a JSON object.", {
      code: "UNRECOGNIZED_CALLBACK",
      raw: body,
    });
  }

  const cb = findStkCallback(body);
  if (!cb) {
    throw new DarajaError("Body is not an STK Push callback (no stkCallback found).", {
      code: "UNRECOGNIZED_CALLBACK",
      raw: body,
    });
  }

  const resultCode = asNumber(cb.ResultCode) ?? -1;
  const resultDesc = asString(cb.ResultDesc) ?? "";
  const meta = isObject(cb.CallbackMetadata)
    ? flattenMetadata((cb.CallbackMetadata as Json).Item)
    : new Map<string, unknown>();

  const result: Mutable<StkCallbackResult> = {
    success: isSuccessCode(resultCode),
    resultCode,
    resultDesc,
    decoded: decodeResultCode(resultCode, resultDesc),
    raw: body,
  };

  const receipt = asString(meta.get("MpesaReceiptNumber"));
  const amount = asNumber(meta.get("Amount"));
  const phone = asString(meta.get("PhoneNumber"));
  const txDate = asNumber(meta.get("TransactionDate"));
  const merchantRequestId = asString(cb.MerchantRequestID);
  const checkoutRequestId = asString(cb.CheckoutRequestID);

  if (receipt !== undefined) result.mpesaReceiptNumber = receipt;
  if (amount !== undefined) result.amount = amount;
  if (phone !== undefined) result.phoneNumber = phone;
  if (txDate !== undefined) result.transactionDate = txDate;
  if (merchantRequestId !== undefined) result.merchantRequestId = merchantRequestId;
  if (checkoutRequestId !== undefined) result.checkoutRequestId = checkoutRequestId;

  return Object.freeze(result);
}

type Mutable<T> = { -readonly [K in keyof T]: T[K] };

/** `true` if `body` looks like an STK Push callback envelope. */
export function isStkCallback(body: unknown): boolean {
  return isObject(body) && findStkCallback(body) !== undefined;
}
