import { describe, it, expect } from "vitest";
import { DarajaError } from "../src/errors.js";
import { decodeResultCode, isSuccessCode, ERROR_CATALOG } from "../src/error-catalog.js";

describe("decodeResultCode", () => {
  it("decodes 0 as success", () => {
    const d = decodeResultCode(0);
    expect(d.category).toBe("success");
    expect(d.retryable).toBe(false);
    expect(d.code).toBe("0");
  });

  it("decodes 2001 as Wrong M-Pesa PIN (customer, not credentials)", () => {
    const d = decodeResultCode(2001);
    expect(d.title).toBe("Wrong M-Pesa PIN");
    expect(d.category).toBe("customer");
    expect(d.retryable).toBe(true);
  });

  it("decodes 1032 as cancelled by customer", () => {
    expect(decodeResultCode("1032").title).toContain("cancelled");
  });

  it("accepts string and number codes identically", () => {
    expect(decodeResultCode(1).title).toBe(decodeResultCode("1").title);
  });

  it("falls back for unknown codes and uses rawDesc as cause", () => {
    const d = decodeResultCode(123456, "Some raw description");
    expect(d.title).toBe("Payment failed");
    expect(d.cause).toBe("Some raw description");
    expect(d.code).toBe("123456");
  });

  it("handles null/undefined as unknown failure", () => {
    expect(decodeResultCode(null).code).toBe("unknown");
    expect(decodeResultCode(undefined).category).toBe("mpesa_system");
  });

  it("every catalog entry has a customerMessage", () => {
    for (const [code, entry] of Object.entries(ERROR_CATALOG)) {
      expect(entry.customerMessage, code).toBeTruthy();
    }
  });
});

describe("isSuccessCode", () => {
  it.each([
    [0, true],
    ["0", true],
    [1, false],
    ["1032", false],
    [null, false],
    [undefined, false],
  ])("isSuccessCode(%s) === %s", (code, expected) => {
    expect(isSuccessCode(code)).toBe(expected);
  });
});

describe("DarajaError", () => {
  it("is an Error and instanceof works", () => {
    const e = new DarajaError("boom", { code: "X" });
    expect(e).toBeInstanceOf(Error);
    expect(DarajaError.is(e)).toBe(true);
    expect(e.name).toBe("DarajaError");
    expect(e.code).toBe("X");
  });

  it("derives retryable + code from a decoded result", () => {
    const decoded = decodeResultCode(1);
    const e = new DarajaError(decoded.title, { decoded });
    expect(e.retryable).toBe(true);
    expect(e.code).toBe("1");
    expect(e.decoded?.category).toBe("balance");
  });

  it("DarajaError.is returns false for non-errors", () => {
    expect(DarajaError.is(new Error("x"))).toBe(false);
    expect(DarajaError.is("nope")).toBe(false);
  });
});
