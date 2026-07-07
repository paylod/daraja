/**
 * Initiator-credential APIs — COMING SOON (typed extension point).
 *
 * B2C, Reversal, Transaction Status, Account Balance and B2B all share the same
 * "initiator" harness: a plaintext `Initiator` username plus a `SecurityCredential`
 * (the initiator password RSA-encrypted with Safaricom's public cert, then base64'd),
 * and they reply ASYNCHRONOUSLY to a `ResultURL` / `QueueTimeOutURL` (NOT a CallBackURL).
 *
 * The request-body builders below are implemented and unit-testable so the shapes are
 * pinned down. The RSA `SecurityCredential` flow and the async result receiver are
 * deliberately NOT implemented in v1 — `securityCredential` is taken as a pre-computed
 * string, and the live callers throw a clear "coming soon" error.
 *
 * Track progress: https://github.com/paylodhq/daraja/issues
 */

import { DarajaError } from "./errors.js";

/** IdentifierType 4 = shortcode/organization (the common case). */
export type IdentifierType = "1" | "2" | "4";

export interface TransactionStatusParams {
  readonly initiator: string;
  readonly securityCredential: string;
  readonly shortcode: string;
  readonly transactionId: string;
  readonly resultUrl: string;
  readonly queueTimeOutUrl: string;
  readonly identifierType?: IdentifierType;
  readonly remarks?: string;
  readonly occasion?: string;
}

export interface AccountBalanceParams {
  readonly initiator: string;
  readonly securityCredential: string;
  readonly shortcode: string;
  readonly resultUrl: string;
  readonly queueTimeOutUrl: string;
  readonly identifierType?: IdentifierType;
  readonly remarks?: string;
}

export const TRANSACTION_STATUS_PATH = "/mpesa/transactionstatus/v1/query";
export const ACCOUNT_BALANCE_PATH = "/mpesa/accountbalance/v1/query";

/** Build the Transaction Status request body (pure). CommandID is fixed. */
export function buildTransactionStatusBody(p: TransactionStatusParams): Record<string, unknown> {
  return {
    Initiator: p.initiator,
    SecurityCredential: p.securityCredential,
    CommandID: "TransactionStatusQuery",
    TransactionID: p.transactionId,
    PartyA: p.shortcode,
    IdentifierType: p.identifierType ?? "4",
    ResultURL: p.resultUrl,
    QueueTimeOutURL: p.queueTimeOutUrl,
    Remarks: p.remarks ?? "Transaction status query",
    Occasion: p.occasion ?? "",
  };
}

/** Build the Account Balance request body (pure). CommandID is fixed. */
export function buildAccountBalanceBody(p: AccountBalanceParams): Record<string, unknown> {
  return {
    Initiator: p.initiator,
    SecurityCredential: p.securityCredential,
    CommandID: "AccountBalance",
    PartyA: p.shortcode,
    IdentifierType: p.identifierType ?? "4",
    ResultURL: p.resultUrl,
    QueueTimeOutURL: p.queueTimeOutUrl,
    Remarks: p.remarks ?? "Account balance query",
  };
}

/** Thrown by the not-yet-implemented initiator-credential live calls. */
export function comingSoon(feature: string): never {
  throw new DarajaError(
    `${feature} is coming soon. It needs the RSA SecurityCredential flow + an async ResultURL receiver. Follow https://github.com/paylodhq/daraja/issues`,
    { code: "NOT_IMPLEMENTED" },
  );
}
