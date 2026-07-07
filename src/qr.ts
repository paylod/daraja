/**
 * Dynamic QR — generate. Pure request builder.
 *
 *   - Generate POST /mpesa/qrcode/v1/generate → SYNCHRONOUS; returns a base64 `QRCode`
 *     string the merchant renders in-person for the customer to scan and pay.
 *
 * TrxCode selects the transaction the scan initiates:
 *   BG = Buy Goods (till) · PB = Pay Bill · WA = Withdraw at Agent · SB = Send to Business ·
 *   SM = Send Money (to mobile).
 */

import { assertAmount } from "./phone.js";
import type { QrTransactionType } from "./types.js";

export const QR_GENERATE_PATH = "/mpesa/qrcode/v1/generate";

export interface QrBodyParams {
  readonly merchantName: string;
  readonly refNo: string;
  readonly amount: number;
  readonly trxCode: QrTransactionType;
  readonly cpi: string;
  readonly size?: string;
}

/** Build the QR generate request JSON (pure — no network). Exposed for testing + reuse. */
export function buildQrBody(p: QrBodyParams): Record<string, unknown> {
  return {
    MerchantName: p.merchantName,
    RefNo: p.refNo,
    Amount: assertAmount(p.amount),
    TrxCode: p.trxCode,
    CPI: p.cpi,
    Size: p.size ?? "300",
  };
}
