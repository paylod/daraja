/**
 * The `Daraja` client — the tiny public surface.
 *
 * Construct once with your Daraja app credentials, then call `stkPush`, `stkQuery`,
 * `generateQr`, `registerC2BUrls` or `simulateC2B`. OAuth is handled for you: a token is
 * fetched, cached in memory, and refreshed automatically before every call.
 */

import { isEnvironment, type Environment } from "./hosts.js";
import { DarajaError } from "./errors.js";
import { TokenManager } from "./token.js";
import { postJson, type HttpContext } from "./http.js";
import { buildStkPushBody, buildStkQueryBody, STK_PUSH_PATH, STK_QUERY_PATH } from "./stk.js";
import { buildQrBody, QR_GENERATE_PATH } from "./qr.js";
import {
  buildC2bRegisterBody,
  buildC2bSimulateBody,
  C2B_REGISTER_PATH,
  C2B_SIMULATE_PATH,
} from "./c2b.js";
import { parseStkCallback, type StkCallbackResult } from "./callbacks.js";
import type {
  C2bRegisterInput,
  C2bRegisterResponse,
  C2bSimulateInput,
  C2bSimulateResponse,
  DarajaConfig,
  QrInput,
  QrResponse,
  StkPushInput,
  StkPushResponse,
  StkQueryInput,
  StkQueryResponse,
} from "./types.js";

const DEFAULT_TIMEOUT_MS = 30_000;

export class Daraja {
  private readonly http: HttpContext;
  private readonly tokens: TokenManager;
  private readonly environment: Environment;
  private readonly shortcode: string | undefined;
  private readonly passkey: string | undefined;

  constructor(config: DarajaConfig) {
    if (!config || !config.consumerKey || !config.consumerSecret) {
      throw new DarajaError("`consumerKey` and `consumerSecret` are required.", {
        code: "INVALID_CONFIG",
      });
    }
    const environment = config.environment ?? "sandbox";
    if (!isEnvironment(environment)) {
      throw new DarajaError(`Invalid environment "${environment}" (use "sandbox" or "production").`, {
        code: "INVALID_CONFIG",
      });
    }

    const fetchImpl = config.fetch ?? globalThis.fetch;
    if (typeof fetchImpl !== "function") {
      throw new DarajaError(
        "No global `fetch` found. Use Node 18+, or pass a `fetch` implementation in the config.",
        { code: "INVALID_CONFIG" },
      );
    }

    this.environment = environment;
    this.shortcode = config.shortcode;
    this.passkey = config.passkey;
    this.http = {
      env: environment,
      // Bind to preserve `this` for runtimes where fetch is a bound global.
      fetch: fetchImpl.bind(globalThis),
      timeoutMs: config.timeoutMs ?? DEFAULT_TIMEOUT_MS,
    };
    this.tokens = new TokenManager(config.consumerKey, config.consumerSecret);
  }

  /**
   * Fetch (or return a cached) OAuth access token. You normally never call this — every
   * method obtains a token automatically — but it's exposed for advanced use.
   */
  async getAccessToken(): Promise<string> {
    return this.tokens.get(this.http);
  }

  /**
   * Initiate an STK Push (Lipa na M-Pesa Online). Returns Daraja's synchronous ack; the
   * real payment result arrives asynchronously at your `callbackUrl` — parse it with
   * {@link Daraja.parseStkCallback}.
   */
  async stkPush(input: StkPushInput): Promise<StkPushResponse> {
    const shortcode = this.requireShortcode(input.shortcode);
    const passkey = this.requirePasskey(input.passkey);
    const body = buildStkPushBody({
      shortcode,
      passkey,
      transactionType: input.transactionType ?? "CustomerPayBillOnline",
      amount: input.amount,
      phoneNumber: input.phoneNumber,
      callbackUrl: input.callbackUrl,
      accountReference: input.accountReference,
      transactionDesc: input.transactionDesc ?? input.accountReference,
      ...(input.partyB !== undefined ? { partyB: input.partyB } : {}),
      ...(input.now !== undefined ? { now: input.now } : {}),
    });
    return this.post<StkPushResponse>(STK_PUSH_PATH, body);
  }

  /** Query the status of an STK Push synchronously (missed-callback reconciliation). */
  async stkQuery(input: StkQueryInput): Promise<StkQueryResponse> {
    const shortcode = this.requireShortcode(input.shortcode);
    const passkey = this.requirePasskey(input.passkey);
    const body = buildStkQueryBody({
      shortcode,
      passkey,
      checkoutRequestId: input.checkoutRequestId,
      ...(input.now !== undefined ? { now: input.now } : {}),
    });
    return this.post<StkQueryResponse>(STK_QUERY_PATH, body);
  }

  /** Generate a dynamic QR code (synchronous). The `QRCode` field is a base64 image payload. */
  async generateQr(input: QrInput): Promise<QrResponse> {
    const cpi = input.cpi ?? this.shortcode;
    if (!cpi) {
      throw new DarajaError("A `cpi` (or a client `shortcode`) is required to generate a QR.", {
        code: "INVALID_CONFIG",
      });
    }
    const body = buildQrBody({
      merchantName: input.merchantName,
      refNo: input.refNo,
      amount: input.amount,
      trxCode: input.trxCode,
      cpi,
      ...(input.size !== undefined ? { size: input.size } : {}),
    });
    return this.post<QrResponse>(QR_GENERATE_PATH, body);
  }

  /** Register your C2B Confirmation + Validation URLs for a shortcode (synchronous ack). */
  async registerC2BUrls(input: C2bRegisterInput): Promise<C2bRegisterResponse> {
    const shortcode = this.requireShortcode(input.shortcode);
    const body = buildC2bRegisterBody({
      shortcode,
      confirmationUrl: input.confirmationUrl,
      validationUrl: input.validationUrl,
      ...(input.responseType !== undefined ? { responseType: input.responseType } : {}),
    });
    return this.post<C2bRegisterResponse>(C2B_REGISTER_PATH, body);
  }

  /**
   * Simulate a C2B payment (SANDBOX ONLY). Fires your registered Confirmation URL with a
   * fake payment so you can test the flow without a real handset.
   *
   * @throws {DarajaError} if called against the production environment.
   */
  async simulateC2B(input: C2bSimulateInput): Promise<C2bSimulateResponse> {
    if (this.environment !== "sandbox") {
      throw new DarajaError("simulateC2B is only available in the sandbox environment.", {
        code: "SANDBOX_ONLY",
      });
    }
    const shortcode = this.requireShortcode(input.shortcode);
    const body = buildC2bSimulateBody({
      shortcode,
      amount: input.amount,
      phoneNumber: input.phoneNumber,
      ...(input.commandId !== undefined ? { commandId: input.commandId } : {}),
      ...(input.billRefNumber !== undefined ? { billRefNumber: input.billRefNumber } : {}),
    });
    return this.post<C2bSimulateResponse>(C2B_SIMULATE_PATH, body);
  }

  /**
   * Parse an STK Push callback body into a clean, typed result. Also available as the
   * standalone import `parseStkCallback` for use in callback handlers.
   */
  static parseStkCallback(body: unknown): StkCallbackResult {
    return parseStkCallback(body);
  }

  // ---- internals ------------------------------------------------------------------

  private async post<T>(path: string, body: unknown): Promise<T> {
    const token = await this.tokens.get(this.http);
    try {
      return await postJson<T>(this.http, path, token, body);
    } catch (err) {
      // A stale token is the classic transient failure — refresh once and retry.
      if (DarajaError.is(err) && err.httpStatus === 401) {
        this.tokens.invalidate();
        const fresh = await this.tokens.get(this.http);
        return await postJson<T>(this.http, path, fresh, body);
      }
      throw err;
    }
  }

  private requireShortcode(override?: string): string {
    const value = override ?? this.shortcode;
    if (!value) {
      throw new DarajaError(
        "A `shortcode` is required — set it in the constructor or pass it per-call.",
        { code: "INVALID_CONFIG" },
      );
    }
    return value;
  }

  private requirePasskey(override?: string): string {
    const value = override ?? this.passkey;
    if (!value) {
      throw new DarajaError(
        "A `passkey` is required for STK — set it in the constructor or pass it per-call.",
        { code: "INVALID_CONFIG" },
      );
    }
    return value;
  }
}
