import { describe, it, expect, vi } from "vitest";
import { Daraja } from "../src/client.js";
import { DarajaError } from "../src/errors.js";

interface Call {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: unknown;
}

/** Build a fake fetch that records calls and returns queued responses. */
function mockFetch(handler: (call: Call) => { status?: number; body: unknown }) {
  const calls: Call[] = [];
  const fetchImpl = vi.fn(async (url: string | URL, init?: RequestInit) => {
    const headers = (init?.headers ?? {}) as Record<string, string>;
    const call: Call = {
      url: String(url),
      method: init?.method ?? "GET",
      headers,
      body: init?.body ? JSON.parse(init.body as string) : undefined,
    };
    calls.push(call);
    const { status = 200, body } = handler(call);
    return new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  });
  return { fetchImpl: fetchImpl as unknown as typeof fetch, calls };
}

const OAUTH = { access_token: "tok-123", expires_in: "3599" };

function newClient(fetchImpl: typeof fetch, overrides = {}) {
  return new Daraja({
    consumerKey: "ck",
    consumerSecret: "cs",
    environment: "sandbox",
    shortcode: "174379",
    passkey: "PASS",
    fetch: fetchImpl,
    ...overrides,
  });
}

describe("Daraja construction", () => {
  it("throws without credentials", () => {
    // @ts-expect-error intentionally missing
    expect(() => new Daraja({})).toThrow(DarajaError);
  });
  it("rejects an invalid environment", () => {
    expect(
      // @ts-expect-error bad env
      () => new Daraja({ consumerKey: "a", consumerSecret: "b", environment: "prod" }),
    ).toThrow(DarajaError);
  });
});

describe("stkPush", () => {
  it("fetches a token then posts to the STK endpoint with a Bearer token", async () => {
    const { fetchImpl, calls } = mockFetch((call) =>
      call.url.includes("/oauth/") ? { body: OAUTH } : { body: { CheckoutRequestID: "ws_CO_1" } },
    );
    const daraja = newClient(fetchImpl);
    const res = await daraja.stkPush({
      amount: 10,
      phoneNumber: "0712345678",
      accountReference: "INV-1",
      callbackUrl: "https://example.com/cb",
    });
    expect(res.CheckoutRequestID).toBe("ws_CO_1");

    expect(calls[0]!.url).toContain("/oauth/v1/generate");
    expect(calls[0]!.headers.Authorization).toMatch(/^Basic /);

    const stk = calls[1]!;
    expect(stk.url).toContain("/mpesa/stkpush/v1/processrequest");
    expect(stk.headers.Authorization).toBe("Bearer tok-123");
    expect(stk.body).toMatchObject({
      BusinessShortCode: "174379",
      Amount: 10,
      PhoneNumber: "254712345678",
      CallBackURL: "https://example.com/cb",
    });
  });

  it("caches the token across calls (only one OAuth request)", async () => {
    const { fetchImpl, calls } = mockFetch((call) =>
      call.url.includes("/oauth/") ? { body: OAUTH } : { body: { ok: true } },
    );
    const daraja = newClient(fetchImpl);
    const input = {
      amount: 5,
      phoneNumber: "254712345678",
      accountReference: "R",
      callbackUrl: "https://x/cb",
    };
    await daraja.stkPush(input);
    await daraja.stkPush(input);
    const oauthCalls = calls.filter((c) => c.url.includes("/oauth/"));
    expect(oauthCalls).toHaveLength(1);
  });

  it("requires a passkey", async () => {
    const { fetchImpl } = mockFetch(() => ({ body: OAUTH }));
    const daraja = new Daraja({ consumerKey: "ck", consumerSecret: "cs", shortcode: "1", fetch: fetchImpl });
    await expect(
      daraja.stkPush({
        amount: 1,
        phoneNumber: "254712345678",
        accountReference: "R",
        callbackUrl: "https://x/cb",
      }),
    ).rejects.toThrow(/passkey/);
  });

  it("surfaces a decoded HTTP error from Daraja", async () => {
    const { fetchImpl } = mockFetch((call) =>
      call.url.includes("/oauth/")
        ? { body: OAUTH }
        : { status: 400, body: { errorCode: "400.002.02", errorMessage: "Bad Request - Invalid Amount" } },
    );
    const daraja = newClient(fetchImpl);
    try {
      await daraja.stkPush({
        amount: 10,
        phoneNumber: "254712345678",
        accountReference: "R",
        callbackUrl: "https://x/cb",
      });
      throw new Error("should have thrown");
    } catch (e) {
      expect(DarajaError.is(e)).toBe(true);
      expect((e as DarajaError).httpStatus).toBe(400);
      expect((e as DarajaError).code).toBe("400.002.02");
      expect((e as DarajaError).message).toContain("Invalid Amount");
    }
  });

  it("refreshes the token and retries once on a 401", async () => {
    let stkCalls = 0;
    const { fetchImpl, calls } = mockFetch((call) => {
      if (call.url.includes("/oauth/")) return { body: OAUTH };
      stkCalls += 1;
      return stkCalls === 1 ? { status: 401, body: { errorCode: "401.002.01" } } : { body: { CheckoutRequestID: "ok" } };
    });
    const daraja = newClient(fetchImpl);
    const res = await daraja.stkPush({
      amount: 10,
      phoneNumber: "254712345678",
      accountReference: "R",
      callbackUrl: "https://x/cb",
    });
    expect(res.CheckoutRequestID).toBe("ok");
    expect(calls.filter((c) => c.url.includes("/oauth/"))).toHaveLength(2);
  });
});

describe("stkQuery / generateQr / C2B", () => {
  it("stkQuery posts to the query endpoint", async () => {
    const { fetchImpl, calls } = mockFetch((call) =>
      call.url.includes("/oauth/") ? { body: OAUTH } : { body: { ResultCode: "0" } },
    );
    const daraja = newClient(fetchImpl);
    await daraja.stkQuery({ checkoutRequestId: "ws_CO_1" });
    expect(calls[1]!.url).toContain("/mpesa/stkpushquery/v1/query");
    expect(calls[1]!.body).toMatchObject({ CheckoutRequestID: "ws_CO_1" });
  });

  it("generateQr defaults CPI to the client shortcode", async () => {
    const { fetchImpl, calls } = mockFetch((call) =>
      call.url.includes("/oauth/") ? { body: OAUTH } : { body: { QRCode: "base64qr" } },
    );
    const daraja = newClient(fetchImpl);
    const res = await daraja.generateQr({ merchantName: "Shop", refNo: "INV-1", amount: 10, trxCode: "PB" });
    expect(res.QRCode).toBe("base64qr");
    expect(calls[1]!.body).toMatchObject({ CPI: "174379" });
  });

  it("registerC2BUrls posts ShortCode + URLs", async () => {
    const { fetchImpl, calls } = mockFetch((call) =>
      call.url.includes("/oauth/") ? { body: OAUTH } : { body: { ResponseDescription: "success" } },
    );
    const daraja = newClient(fetchImpl);
    await daraja.registerC2BUrls({ confirmationUrl: "https://x/c", validationUrl: "https://x/v" });
    expect(calls[1]!.url).toContain("/mpesa/c2b/v1/registerurl");
    expect(calls[1]!.body).toMatchObject({ ShortCode: "174379", ResponseType: "Completed" });
  });

  it("simulateC2B works in sandbox and normalizes the msisdn", async () => {
    const { fetchImpl, calls } = mockFetch((call) =>
      call.url.includes("/oauth/") ? { body: OAUTH } : { body: { ConversationID: "AG_1" } },
    );
    const daraja = newClient(fetchImpl);
    await daraja.simulateC2B({ amount: 5, phoneNumber: "0712345678", billRefNumber: "INV-1" });
    expect(calls[1]!.url).toContain("/mpesa/c2b/v1/simulate");
    expect(calls[1]!.body).toMatchObject({ Msisdn: "254712345678", BillRefNumber: "INV-1" });
  });

  it("simulateC2B refuses production", async () => {
    const { fetchImpl } = mockFetch(() => ({ body: OAUTH }));
    const daraja = newClient(fetchImpl, { environment: "production" });
    await expect(daraja.simulateC2B({ amount: 5, phoneNumber: "254712345678" })).rejects.toThrow(
      /sandbox/,
    );
  });
});

describe("static parseStkCallback", () => {
  it("is exposed on the class", () => {
    const r = Daraja.parseStkCallback({ stkCallback: { ResultCode: 0, ResultDesc: "ok" } });
    expect(r.success).toBe(true);
  });
});
