/**
 * C2B — Register URL + Simulate (sandbox). Pure request builders.
 *
 *   - Register URL POST /mpesa/c2b/v1/registerurl → registers the merchant's
 *     Confirmation + Validation callback URLs for a shortcode.
 *   - Simulate    POST /mpesa/c2b/v1/simulate    → SANDBOX ONLY; injects a fake C2B
 *     payment so your Confirmation URL fires (there's no real handset in sandbox).
 *
 * CRITICAL: C2B uses `ShortCode` (NOT `BusinessShortCode`, which is STK-only) and
 * `ResponseType:"Completed"` (auto-complete the transaction when your Validation URL is
 * unreachable — vs "Cancelled" which would reject on timeout).
 */

import { assertAmount, normalizePhone } from "./phone.js";
import type { C2bCommandId, C2bResponseType } from "./types.js";

export const C2B_REGISTER_PATH = "/mpesa/c2b/v1/registerurl";
export const C2B_SIMULATE_PATH = "/mpesa/c2b/v1/simulate";

export interface C2bRegisterBodyParams {
  readonly shortcode: string;
  readonly confirmationUrl: string;
  readonly validationUrl: string;
  readonly responseType?: C2bResponseType;
}

/** Build the C2B Register URL request JSON (pure — no network). */
export function buildC2bRegisterBody(p: C2bRegisterBodyParams): Record<string, unknown> {
  return {
    ShortCode: p.shortcode, // C2B uses ShortCode, NOT BusinessShortCode
    ResponseType: p.responseType ?? "Completed",
    ConfirmationURL: p.confirmationUrl,
    ValidationURL: p.validationUrl,
  };
}

export interface C2bSimulateBodyParams {
  readonly shortcode: string;
  readonly commandId?: C2bCommandId;
  readonly amount: number;
  readonly phoneNumber: string;
  readonly billRefNumber?: string;
}

/** Build the C2B Simulate request JSON (pure — sandbox only). */
export function buildC2bSimulateBody(p: C2bSimulateBodyParams): Record<string, unknown> {
  return {
    ShortCode: p.shortcode,
    CommandID: p.commandId ?? "CustomerPayBillOnline",
    Amount: assertAmount(p.amount),
    Msisdn: normalizePhone(p.phoneNumber),
    BillRefNumber: p.billRefNumber ?? "",
  };
}
