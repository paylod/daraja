/**
 * STK Push (Lipa na M-Pesa Online) + STK Query — pure request builders.
 *
 *   - STK Push  POST /mpesa/stkpush/v1/processrequest   → async, result to CallBackURL.
 *   - STK Query POST /mpesa/stkpushquery/v1/query       → FULLY SYNCHRONOUS (no callback).
 *
 * STK uses `BusinessShortCode` (NOT `ShortCode`) and `CallBackURL` (NOT ResultURL).
 * Password = base64(Shortcode + Passkey + Timestamp); Timestamp = YYYYMMDDHHMMSS (EAT).
 */

import { assertAmount, normalizePhone } from "./phone.js";
import { stkPassword, timestamp } from "./primitives.js";
import type { StkTransactionType } from "./types.js";

export const STK_PUSH_PATH = "/mpesa/stkpush/v1/processrequest";
export const STK_QUERY_PATH = "/mpesa/stkpushquery/v1/query";

export interface StkPushBodyParams {
  readonly shortcode: string;
  readonly passkey: string;
  readonly transactionType: StkTransactionType;
  readonly amount: number;
  readonly phoneNumber: string;
  readonly callbackUrl: string;
  readonly accountReference: string;
  readonly transactionDesc: string;
  readonly partyB?: string;
  readonly now?: Date;
}

/** Build the STK Push request JSON (pure — no network). Exposed for testing + reuse. */
export function buildStkPushBody(p: StkPushBodyParams): Record<string, unknown> {
  const ts = timestamp(p.now);
  const phone = normalizePhone(p.phoneNumber);
  return {
    BusinessShortCode: p.shortcode,
    Password: stkPassword(p.shortcode, p.passkey, ts),
    Timestamp: ts,
    TransactionType: p.transactionType,
    Amount: assertAmount(p.amount),
    PartyA: phone,
    PartyB: p.partyB ?? p.shortcode,
    PhoneNumber: phone,
    CallBackURL: p.callbackUrl,
    AccountReference: p.accountReference,
    TransactionDesc: p.transactionDesc,
  };
}

export interface StkQueryBodyParams {
  readonly shortcode: string;
  readonly passkey: string;
  readonly checkoutRequestId: string;
  readonly now?: Date;
}

/** Build the STK Query request JSON (pure). */
export function buildStkQueryBody(p: StkQueryBodyParams): Record<string, unknown> {
  const ts = timestamp(p.now);
  return {
    BusinessShortCode: p.shortcode,
    Password: stkPassword(p.shortcode, p.passkey, ts),
    Timestamp: ts,
    CheckoutRequestID: p.checkoutRequestId,
  };
}
