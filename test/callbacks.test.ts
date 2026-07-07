import { describe, it, expect } from "vitest";
import { parseStkCallback, isStkCallback } from "../src/callbacks.js";
import { DarajaError } from "../src/errors.js";

const successBody = {
  Body: {
    stkCallback: {
      MerchantRequestID: "29115-34620561-1",
      CheckoutRequestID: "ws_CO_191220191020363925",
      ResultCode: 0,
      ResultDesc: "The service request is processed successfully.",
      CallbackMetadata: {
        Item: [
          { Name: "Amount", Value: 1.0 },
          { Name: "MpesaReceiptNumber", Value: "NLJ7RT61SV" },
          { Name: "TransactionDate", Value: 20191219102115 },
          { Name: "PhoneNumber", Value: 254708374149 },
        ],
      },
    },
  },
};

const cancelledBody = {
  Body: {
    stkCallback: {
      MerchantRequestID: "29115-34620561-1",
      CheckoutRequestID: "ws_CO_191220191020363925",
      ResultCode: 1032,
      ResultDesc: "Request cancelled by user",
    },
  },
};

describe("parseStkCallback", () => {
  it("flattens a success callback into clean fields", () => {
    const r = parseStkCallback(successBody);
    expect(r.success).toBe(true);
    expect(r.resultCode).toBe(0);
    expect(r.amount).toBe(1);
    expect(r.mpesaReceiptNumber).toBe("NLJ7RT61SV");
    expect(r.phoneNumber).toBe("254708374149");
    expect(r.transactionDate).toBe(20191219102115);
    expect(r.checkoutRequestId).toBe("ws_CO_191220191020363925");
    expect(r.decoded.category).toBe("success");
    expect(r.raw).toBe(successBody);
  });

  it("handles a failure callback with no metadata and still decodes", () => {
    const r = parseStkCallback(cancelledBody);
    expect(r.success).toBe(false);
    expect(r.resultCode).toBe(1032);
    expect(r.amount).toBeUndefined();
    expect(r.mpesaReceiptNumber).toBeUndefined();
    expect(r.decoded.title).toContain("cancelled");
    expect(r.decoded.retryable).toBe(true);
  });

  it("accepts stkCallback posted at the top level (no Body wrapper)", () => {
    const r = parseStkCallback({ stkCallback: successBody.Body.stkCallback });
    expect(r.mpesaReceiptNumber).toBe("NLJ7RT61SV");
  });

  it("accepts a raw JSON string body", () => {
    const r = parseStkCallback(JSON.stringify(successBody));
    expect(r.success).toBe(true);
  });

  it("returns a frozen object", () => {
    const r = parseStkCallback(successBody);
    expect(Object.isFrozen(r)).toBe(true);
  });

  it.each([null, undefined, 42, "not json", { foo: "bar" }, { Result: {} }])(
    "throws UNRECOGNIZED_CALLBACK for %s",
    (bad) => {
      try {
        parseStkCallback(bad);
        throw new Error("should have thrown");
      } catch (e) {
        expect(DarajaError.is(e)).toBe(true);
        expect((e as DarajaError).code).toBe("UNRECOGNIZED_CALLBACK");
      }
    },
  );
});

describe("isStkCallback", () => {
  it("detects STK envelopes", () => {
    expect(isStkCallback(successBody)).toBe(true);
    expect(isStkCallback({ stkCallback: {} })).toBe(true);
  });
  it("rejects non-STK bodies", () => {
    expect(isStkCallback({ TransID: "x" })).toBe(false);
    expect(isStkCallback(null)).toBe(false);
  });
});
