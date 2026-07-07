import { describe, it, expect, vi } from "vitest";
import { postJson, getWithAuth, type HttpContext } from "../src/http.js";
import { DarajaError } from "../src/errors.js";
import { comingSoon } from "../src/initiator.js";

function ctx(fetchImpl: typeof fetch, timeoutMs = 5000): HttpContext {
  return { env: "sandbox", fetch: fetchImpl, timeoutMs };
}

describe("http error handling", () => {
  it("wraps a network error as a retryable DarajaError", async () => {
    const fetchImpl = (async () => {
      throw new TypeError("connection refused");
    }) as unknown as typeof fetch;
    try {
      await postJson(ctx(fetchImpl), "/x", "tok", {});
      throw new Error("should have thrown");
    } catch (e) {
      expect(DarajaError.is(e)).toBe(true);
      expect((e as DarajaError).code).toBe("NETWORK_ERROR");
      expect((e as DarajaError).retryable).toBe(true);
    }
  });

  it("wraps an aborted request as a TIMEOUT error", async () => {
    const fetchImpl = (async () => {
      const err = new Error("aborted");
      err.name = "AbortError";
      throw err;
    }) as unknown as typeof fetch;
    await expect(postJson(ctx(fetchImpl), "/x", "tok", {})).rejects.toMatchObject({
      code: "TIMEOUT",
    });
  });

  it("handles a non-JSON error body", async () => {
    const fetchImpl = (async () =>
      new Response("<html>502</html>", { status: 502 })) as unknown as typeof fetch;
    await expect(postJson(ctx(fetchImpl), "/x", "tok", {})).rejects.toMatchObject({
      code: "HTTP_ERROR",
      httpStatus: 502,
    });
  });

  it("treats an empty body as {}", async () => {
    const fetchImpl = (async () => new Response("", { status: 200 })) as unknown as typeof fetch;
    const out = await postJson(ctx(fetchImpl), "/x", "tok", {});
    expect(out).toEqual({});
  });

  it("getWithAuth surfaces an HTTP failure", async () => {
    const fetchImpl = (async () =>
      new Response(JSON.stringify({ errorMessage: "no" }), { status: 403 })) as unknown as typeof fetch;
    await expect(getWithAuth(ctx(fetchImpl), "/x", "Basic z")).rejects.toThrow(DarajaError);
  });

  it("actually times out via AbortController", async () => {
    const fetchImpl = ((_url: string, init?: RequestInit) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          const err = new Error("aborted");
          err.name = "AbortError";
          reject(err);
        });
      })) as unknown as typeof fetch;
    await expect(postJson(ctx(fetchImpl, 10), "/slow", "tok", {})).rejects.toMatchObject({
      code: "TIMEOUT",
    });
  });
});

describe("initiator comingSoon", () => {
  it("throws NOT_IMPLEMENTED", () => {
    expect(() => comingSoon("B2C")).toThrow(DarajaError);
    try {
      comingSoon("B2C");
    } catch (e) {
      expect((e as DarajaError).code).toBe("NOT_IMPLEMENTED");
    }
  });
});
