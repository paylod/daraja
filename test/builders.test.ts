import { describe, it, expect } from "vitest";
import { buildStkPushBody, buildStkQueryBody } from "../src/stk.js";
import { buildQrBody } from "../src/qr.js";
import { buildC2bRegisterBody, buildC2bSimulateBody } from "../src/c2b.js";
import { buildTransactionStatusBody, buildAccountBalanceBody } from "../src/initiator.js";
import { timestamp, stkPassword, basicAuth, base64 } from "../src/primitives.js";

const FIXED = new Date("2024-01-02T09:04:05Z"); // 12:04:05 EAT

describe("primitives", () => {
  it("timestamp formats in EAT (UTC+3)", () => {
    expect(timestamp(FIXED)).toBe("20240102120405");
  });
  it("stkPassword = base64(shortcode+passkey+timestamp)", () => {
    const ts = "20240102120405";
    expect(stkPassword("174379", "PASS", ts)).toBe(base64(`174379PASS${ts}`));
  });
  it("basicAuth = base64(key:secret)", () => {
    expect(basicAuth("k", "s")).toBe(base64("k:s"));
  });
  it("base64 round-trips ASCII", () => {
    expect(base64("hello")).toBe("aGVsbG8=");
  });
});

describe("buildStkPushBody", () => {
  const body = buildStkPushBody({
    shortcode: "174379",
    passkey: "PASS",
    transactionType: "CustomerPayBillOnline",
    amount: 10,
    phoneNumber: "0712345678",
    callbackUrl: "https://example.com/cb",
    accountReference: "INV-1",
    transactionDesc: "Payment",
    now: FIXED,
  });

  it("uses BusinessShortCode and CallBackURL (STK spelling)", () => {
    expect(body.BusinessShortCode).toBe("174379");
    expect(body.CallBackURL).toBe("https://example.com/cb");
  });
  it("normalizes phone into PartyA and PhoneNumber", () => {
    expect(body.PartyA).toBe("254712345678");
    expect(body.PhoneNumber).toBe("254712345678");
  });
  it("defaults PartyB to the shortcode", () => {
    expect(body.PartyB).toBe("174379");
  });
  it("computes the timestamp + password deterministically", () => {
    expect(body.Timestamp).toBe("20240102120405");
    expect(body.Password).toBe(stkPassword("174379", "PASS", "20240102120405"));
  });
  it("honors an explicit partyB (till)", () => {
    const b = buildStkPushBody({
      shortcode: "174379",
      passkey: "PASS",
      transactionType: "CustomerBuyGoodsOnline",
      amount: 10,
      phoneNumber: "254712345678",
      callbackUrl: "https://x/cb",
      accountReference: "R",
      transactionDesc: "D",
      partyB: "5555",
    });
    expect(b.PartyB).toBe("5555");
  });
  it("rejects a bad amount", () => {
    expect(() =>
      buildStkPushBody({
        shortcode: "1",
        passkey: "P",
        transactionType: "CustomerPayBillOnline",
        amount: 0,
        phoneNumber: "254712345678",
        callbackUrl: "u",
        accountReference: "R",
        transactionDesc: "D",
      }),
    ).toThrow();
  });
});

describe("buildStkQueryBody", () => {
  it("builds the query body", () => {
    const b = buildStkQueryBody({
      shortcode: "174379",
      passkey: "PASS",
      checkoutRequestId: "ws_CO_1",
      now: FIXED,
    });
    expect(b).toMatchObject({ BusinessShortCode: "174379", CheckoutRequestID: "ws_CO_1" });
    expect(b.Password).toBe(stkPassword("174379", "PASS", "20240102120405"));
  });
});

describe("buildQrBody", () => {
  it("maps fields and defaults Size to 300", () => {
    const b = buildQrBody({
      merchantName: "Shop",
      refNo: "INV-1",
      amount: 10,
      trxCode: "PB",
      cpi: "174379",
    });
    expect(b).toMatchObject({ MerchantName: "Shop", TrxCode: "PB", CPI: "174379", Size: "300" });
  });
});

describe("buildC2bRegisterBody", () => {
  it("uses ShortCode (not BusinessShortCode) and defaults ResponseType Completed", () => {
    const b = buildC2bRegisterBody({
      shortcode: "600000",
      confirmationUrl: "https://x/conf",
      validationUrl: "https://x/val",
    });
    expect(b.ShortCode).toBe("600000");
    expect(b.BusinessShortCode).toBeUndefined();
    expect(b.ResponseType).toBe("Completed");
  });
});

describe("buildC2bSimulateBody", () => {
  it("normalizes Msisdn and defaults CommandID", () => {
    const b = buildC2bSimulateBody({
      shortcode: "600000",
      amount: 5,
      phoneNumber: "0712345678",
    });
    expect(b.Msisdn).toBe("254712345678");
    expect(b.CommandID).toBe("CustomerPayBillOnline");
    expect(b.BillRefNumber).toBe("");
  });
});

describe("initiator builders", () => {
  it("builds a Transaction Status body with fixed CommandID", () => {
    const b = buildTransactionStatusBody({
      initiator: "op",
      securityCredential: "sec",
      shortcode: "600000",
      transactionId: "ABC123",
      resultUrl: "https://x/r",
      queueTimeOutUrl: "https://x/t",
    });
    expect(b.CommandID).toBe("TransactionStatusQuery");
    expect(b.IdentifierType).toBe("4");
  });
  it("builds an Account Balance body", () => {
    const b = buildAccountBalanceBody({
      initiator: "op",
      securityCredential: "sec",
      shortcode: "600000",
      resultUrl: "https://x/r",
      queueTimeOutUrl: "https://x/t",
    });
    expect(b.CommandID).toBe("AccountBalance");
  });
});
