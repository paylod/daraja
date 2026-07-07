/**
 * Shared public types for the Daraja SDK.
 *
 * Request/response shapes are named to mirror Daraja's own field names so the mapping
 * is obvious. The ergonomic method inputs (camelCase) live alongside the raw Daraja
 * responses (PascalCase, exactly as returned).
 */

import type { Environment } from "./hosts.js";

export type { Environment } from "./hosts.js";

/** STK transaction type. Paybill = CustomerPayBillOnline; Till = CustomerBuyGoodsOnline. */
export type StkTransactionType = "CustomerPayBillOnline" | "CustomerBuyGoodsOnline";

/** Transaction the scanned dynamic QR initiates. */
export type QrTransactionType = "BG" | "PB" | "WA" | "SB" | "SM";

/** C2B command IDs used by the sandbox simulate endpoint. */
export type C2bCommandId = "CustomerPayBillOnline" | "CustomerBuyGoodsOnline";

/**
 * ResponseType governs what Safaricom does when your Validation URL is unreachable:
 *   - "Completed"  → auto-complete the payment (recommended for collections).
 *   - "Cancelled"  → reject/reverse the payment.
 */
export type C2bResponseType = "Completed" | "Cancelled";

/** Credentials + configuration for a {@link Daraja} client. */
export interface DarajaConfig {
  /** Daraja app Consumer Key. */
  readonly consumerKey: string;
  /** Daraja app Consumer Secret. */
  readonly consumerSecret: string;
  /** `"sandbox"` (default) or `"production"`. */
  readonly environment?: Environment;
  /**
   * Business shortcode (Paybill or Till). Required for STK; used as a default for QR/C2B.
   * Can also be supplied per-call.
   */
  readonly shortcode?: string;
  /** Lipa na M-Pesa Online passkey. Required for STK Push / STK Query. */
  readonly passkey?: string;
  /**
   * Inject a custom `fetch` (for tests, proxies, or custom retry policies). Defaults to
   * the global `fetch`.
   */
  readonly fetch?: typeof fetch;
  /** Request timeout in milliseconds (default 30000). */
  readonly timeoutMs?: number;
}

// ---- STK Push ---------------------------------------------------------------------

export interface StkPushInput {
  /** Amount in whole KES (Daraja rejects decimals for STK). */
  readonly amount: number;
  /** Payer phone in any accepted form (07…, +2547…, 2547…). Normalized automatically. */
  readonly phoneNumber: string;
  /** Absolute HTTPS URL Daraja POSTs the async result to. */
  readonly callbackUrl: string;
  /** Account/invoice reference shown on the customer's handset & statement (max 12 chars). */
  readonly accountReference: string;
  /** Free-text description shown to the customer (max 13 chars recommended). */
  readonly transactionDesc?: string;
  /** Transaction type. Defaults to `CustomerPayBillOnline`. */
  readonly transactionType?: StkTransactionType;
  /** Override the client's default shortcode for this call. */
  readonly shortcode?: string;
  /** Override the client's default passkey for this call. */
  readonly passkey?: string;
  /** Receiving shortcode/till (PartyB). Defaults to `shortcode`. */
  readonly partyB?: string;
  /** Injectable clock for deterministic tests. */
  readonly now?: Date;
}

/** Synchronous acknowledgement returned by the STK Push endpoint. */
export interface StkPushResponse {
  readonly MerchantRequestID: string;
  readonly CheckoutRequestID: string;
  readonly ResponseCode: string;
  readonly ResponseDescription: string;
  readonly CustomerMessage: string;
}

export interface StkQueryInput {
  readonly checkoutRequestId: string;
  readonly shortcode?: string;
  readonly passkey?: string;
  readonly now?: Date;
}

/** Synchronous body returned by the STK Query endpoint. */
export interface StkQueryResponse {
  readonly ResponseCode: string;
  readonly ResponseDescription: string;
  readonly MerchantRequestID: string;
  readonly CheckoutRequestID: string;
  /** "0" on success; e.g. "1032" cancelled; "500.001.1001" still-processing. */
  readonly ResultCode: string;
  readonly ResultDesc: string;
}

// ---- Dynamic QR -------------------------------------------------------------------

export interface QrInput {
  /** Name shown to the payer (e.g. the merchant/store name). */
  readonly merchantName: string;
  /** Merchant reference (invoice/account) echoed on the payment. */
  readonly refNo: string;
  /** Amount in whole KES. */
  readonly amount: number;
  /** Transaction type the QR encodes (BG/PB/WA/SB/SM). */
  readonly trxCode: QrTransactionType;
  /** Credit Party Identifier — the receiving till/paybill/shortcode. Defaults to `shortcode`. */
  readonly cpi?: string;
  /** QR image size in px (Daraja expects a string). Defaults to "300". */
  readonly size?: string;
}

/** Synchronous body returned by the QR generate endpoint. */
export interface QrResponse {
  readonly ResponseCode?: string;
  readonly RequestID?: string;
  readonly ResponseDescription?: string;
  /** Base64-encoded QR image payload the merchant renders for scanning. */
  readonly QRCode?: string;
}

// ---- C2B --------------------------------------------------------------------------

export interface C2bRegisterInput {
  /** The shortcode receiving C2B payments. Defaults to `shortcode`. */
  readonly shortcode?: string;
  /** Absolute URL Safaricom POSTs the confirmed payment to. */
  readonly confirmationUrl: string;
  /** Absolute URL Safaricom POSTs the pre-payment validation request to. */
  readonly validationUrl: string;
  /** Defaults to "Completed" (auto-complete on unreachable validation). */
  readonly responseType?: C2bResponseType;
}

/** Synchronous acknowledgement returned by the C2B Register URL endpoint. */
export interface C2bRegisterResponse {
  /** Safaricom misspells this on some payloads ("Coversation") — surface both. */
  readonly OriginatorCoversationID?: string;
  readonly OriginatorConversationID?: string;
  readonly ResponseCode?: string;
  readonly ResponseDescription?: string;
}

export interface C2bSimulateInput {
  /** The shortcode to simulate a payment into. Defaults to `shortcode`. */
  readonly shortcode?: string;
  /** Command ID. Defaults to `CustomerPayBillOnline`. */
  readonly commandId?: C2bCommandId;
  /** Amount in whole KES. */
  readonly amount: number;
  /** Paying phone number in any accepted form. */
  readonly phoneNumber: string;
  /** Bill reference (account number). Required for Paybill; ignored for Till. */
  readonly billRefNumber?: string;
}

/** Synchronous acknowledgement returned by the C2B simulate endpoint (sandbox). */
export interface C2bSimulateResponse {
  readonly OriginatorCoversationID?: string;
  readonly OriginatorConversationID?: string;
  readonly ConversationID?: string;
  readonly ResponseDescription?: string;
}
