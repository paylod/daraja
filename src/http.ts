/**
 * Runtime-agnostic HTTP layer.
 *
 * A single JSON-POST/GET helper used by every Daraja product module. It uses the global
 * `fetch` (Node 18+, Deno, Bun, edge/workers) unless a custom `fetch` is injected, adds
 * a timeout via `AbortController`, and turns non-OK responses into a {@link DarajaError}.
 */

import { DarajaError } from "./errors.js";
import { darajaUrl, type Environment } from "./hosts.js";

/** Shared request context threaded through the product modules. */
export interface HttpContext {
  readonly env: Environment;
  readonly fetch: typeof fetch;
  readonly timeoutMs: number;
}

interface RequestOptions {
  readonly method: "GET" | "POST";
  readonly path: string;
  readonly headers?: Record<string, string>;
  readonly body?: unknown;
}

async function doFetch(ctx: HttpContext, opts: RequestOptions): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ctx.timeoutMs);
  try {
    return await ctx.fetch(darajaUrl(ctx.env, opts.path), {
      method: opts.method,
      headers: opts.headers,
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
      signal: controller.signal,
    });
  } catch (cause) {
    const aborted = cause instanceof Error && cause.name === "AbortError";
    throw new DarajaError(
      aborted
        ? `Daraja request timed out after ${ctx.timeoutMs}ms: ${opts.path}`
        : `Network error calling Daraja ${opts.path}: ${
            cause instanceof Error ? cause.message : String(cause)
          }`,
      { code: aborted ? "TIMEOUT" : "NETWORK_ERROR", retryable: true, cause },
    );
  } finally {
    clearTimeout(timer);
  }
}

async function readJson(res: Response, path: string): Promise<unknown> {
  const text = await res.text();
  if (!text) return {};
  try {
    return JSON.parse(text) as unknown;
  } catch {
    if (!res.ok) {
      throw new DarajaError(
        `Daraja ${path} failed (${res.status}) with a non-JSON body.`,
        { code: "HTTP_ERROR", httpStatus: res.status, retryable: res.status >= 500, raw: text },
      );
    }
    throw new DarajaError(`Daraja ${path} returned a non-JSON response.`, {
      code: "BAD_RESPONSE",
      httpStatus: res.status,
      raw: text,
    });
  }
}

/** Read a Daraja `errorCode`/`errorMessage` envelope if present. */
function extractDarajaError(body: unknown): { code?: string; message?: string } {
  if (typeof body !== "object" || body === null) return {};
  const o = body as Record<string, unknown>;
  const code = typeof o.errorCode === "string" ? o.errorCode : undefined;
  const message =
    typeof o.errorMessage === "string"
      ? o.errorMessage
      : typeof o.ResponseDescription === "string"
        ? o.ResponseDescription
        : undefined;
  return { code, message };
}

/** POST JSON and return the parsed body, or throw a {@link DarajaError} on failure. */
export async function postJson<T>(
  ctx: HttpContext,
  path: string,
  accessToken: string,
  body: unknown,
): Promise<T> {
  const res = await doFetch(ctx, {
    method: "POST",
    path,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body,
  });
  const parsed = await readJson(res, path);
  if (!res.ok) {
    const { code, message } = extractDarajaError(parsed);
    throw new DarajaError(
      `Daraja ${path} failed (${res.status})${message ? `: ${message}` : ""}.`,
      { code: code ?? "HTTP_ERROR", httpStatus: res.status, retryable: res.status >= 500, raw: parsed },
    );
  }
  return parsed as T;
}

/** GET with a raw `Authorization` header (used for the OAuth Basic exchange). */
export async function getWithAuth<T>(
  ctx: HttpContext,
  path: string,
  authorization: string,
): Promise<T> {
  const res = await doFetch(ctx, {
    method: "GET",
    path,
    headers: { Authorization: authorization },
  });
  const parsed = await readJson(res, path);
  if (!res.ok) {
    const { code, message } = extractDarajaError(parsed);
    throw new DarajaError(
      `Daraja ${path} failed (${res.status})${message ? `: ${message}` : ""}.`,
      { code: code ?? "HTTP_ERROR", httpStatus: res.status, retryable: res.status >= 500, raw: parsed },
    );
  }
  return parsed as T;
}
