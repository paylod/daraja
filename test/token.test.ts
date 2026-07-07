import { describe, it, expect, vi } from "vitest";
import { TokenManager } from "../src/token.js";
import { DarajaError } from "../src/errors.js";
import type { HttpContext } from "../src/http.js";

function ctxWith(responses: Array<{ status?: number; body: unknown }>): {
  ctx: HttpContext;
  count: () => number;
} {
  let i = 0;
  const fetchImpl = vi.fn(async () => {
    const r = responses[Math.min(i, responses.length - 1)]!;
    i += 1;
    return new Response(JSON.stringify(r.body), {
      status: r.status ?? 200,
      headers: { "Content-Type": "application/json" },
    });
  });
  return {
    ctx: { env: "sandbox", fetch: fetchImpl as unknown as typeof fetch, timeoutMs: 5000 },
    count: () => i,
  };
}

describe("TokenManager", () => {
  it("fetches and returns an access token", async () => {
    const { ctx } = ctxWith([{ body: { access_token: "abc", expires_in: "3599" } }]);
    const tm = new TokenManager("k", "s");
    expect(await tm.get(ctx)).toBe("abc");
  });

  it("caches the token and does not refetch while fresh", async () => {
    const { ctx, count } = ctxWith([{ body: { access_token: "abc", expires_in: "3599" } }]);
    const tm = new TokenManager("k", "s");
    await tm.get(ctx);
    await tm.get(ctx);
    expect(count()).toBe(1);
  });

  it("coalesces concurrent refreshes into one request", async () => {
    const { ctx, count } = ctxWith([{ body: { access_token: "abc", expires_in: "3599" } }]);
    const tm = new TokenManager("k", "s");
    await Promise.all([tm.get(ctx), tm.get(ctx), tm.get(ctx)]);
    expect(count()).toBe(1);
  });

  it("refetches after invalidate()", async () => {
    const { ctx, count } = ctxWith([
      { body: { access_token: "a", expires_in: "3599" } },
      { body: { access_token: "b", expires_in: "3599" } },
    ]);
    const tm = new TokenManager("k", "s");
    expect(await tm.get(ctx)).toBe("a");
    tm.invalidate();
    expect(await tm.get(ctx)).toBe("b");
    expect(count()).toBe(2);
  });

  it("refreshes when the cached token is near expiry", async () => {
    let now = 1_000_000;
    const clock = () => now;
    const { ctx, count } = ctxWith([
      { body: { access_token: "a", expires_in: "60" } }, // 60s TTL
      { body: { access_token: "b", expires_in: "3599" } },
    ]);
    const tm = new TokenManager("k", "s", clock);
    expect(await tm.get(ctx)).toBe("a");
    now += 30_000; // advance 30s — inside the 60s early-refresh window
    expect(await tm.get(ctx)).toBe("b");
    expect(count()).toBe(2);
  });

  it("throws a DarajaError on a malformed token response", async () => {
    const { ctx } = ctxWith([{ body: { nope: true } }]);
    const tm = new TokenManager("k", "s");
    await expect(tm.get(ctx)).rejects.toThrow(DarajaError);
  });

  it("throws a DarajaError on an HTTP failure", async () => {
    const { ctx } = ctxWith([{ status: 401, body: { errorMessage: "Invalid credentials" } }]);
    const tm = new TokenManager("k", "s");
    await expect(tm.get(ctx)).rejects.toThrow(/Invalid credentials/);
  });
});
