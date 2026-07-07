/**
 * OAuth token manager — automatic fetch, in-memory cache, and refresh.
 *
 * Daraja rate-limits `/oauth/v1/generate`, so the SDK never re-auths per request. A
 * single access token is cached in memory and reused until shortly before it expires
 * (a clock-skew guard). Concurrent calls that arrive during a refresh share ONE
 * in-flight request rather than stampeding the endpoint.
 *
 * The token lives only in memory on this client instance — nothing is persisted.
 */

import { DarajaError } from "./errors.js";
import { basicAuth } from "./primitives.js";
import { getWithAuth, type HttpContext } from "./http.js";

/** Refresh this many ms BEFORE the cached token actually expires (clock-skew guard). */
const EARLY_REFRESH_MS = 60_000; // 1 min
/** Cap the cache TTL well under Daraja's ~1h even if it reports the full window. */
const MAX_TTL_MS = 55 * 60_000;

const OAUTH_PATH = "/oauth/v1/generate?grant_type=client_credentials";

interface DarajaOAuthResponse {
  readonly access_token?: string;
  readonly expires_in?: string | number; // Daraja returns a string, e.g. "3599"
}

interface CachedToken {
  readonly token: string;
  readonly expiresAt: number; // epoch ms
}

/** Manages a single Daraja OAuth token with in-memory caching + shared refresh. */
export class TokenManager {
  private cached: CachedToken | undefined;
  private inflight: Promise<string> | undefined;

  constructor(
    private readonly consumerKey: string,
    private readonly consumerSecret: string,
    private readonly clock: () => number = Date.now,
  ) {}

  /** Return a valid access token, fetching or refreshing transparently. */
  async get(ctx: HttpContext): Promise<string> {
    const now = this.clock();
    if (this.cached && this.cached.expiresAt - EARLY_REFRESH_MS > now) {
      return this.cached.token;
    }
    // Coalesce concurrent refreshes into a single in-flight request.
    if (!this.inflight) {
      this.inflight = this.refresh(ctx).finally(() => {
        this.inflight = undefined;
      });
    }
    return this.inflight;
  }

  /** Drop the cached token so the next {@link get} forces a fresh fetch. */
  invalidate(): void {
    this.cached = undefined;
  }

  private async refresh(ctx: HttpContext): Promise<string> {
    const authorization = `Basic ${basicAuth(this.consumerKey, this.consumerSecret)}`;
    const body = await getWithAuth<DarajaOAuthResponse>(ctx, OAUTH_PATH, authorization);

    const expiresInSec = Number(body.expires_in);
    if (!body.access_token || !Number.isFinite(expiresInSec)) {
      throw new DarajaError("Daraja OAuth returned a malformed token response.", {
        code: "OAUTH_MALFORMED",
        raw: body,
      });
    }

    const ttlMs = Math.min(expiresInSec * 1000, MAX_TTL_MS);
    this.cached = { token: body.access_token, expiresAt: this.clock() + ttlMs };
    return body.access_token;
  }
}
