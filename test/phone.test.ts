import { describe, it, expect } from "vitest";
import { normalizePhone, isValidPhone, assertAmount } from "../src/phone.js";
import { DarajaError } from "../src/errors.js";

describe("normalizePhone", () => {
  it.each([
    ["0712345678", "254712345678"],
    ["+254712345678", "254712345678"],
    ["254712345678", "254712345678"],
    ["712345678", "254712345678"],
    ["0112345678", "254112345678"],
    ["254112345678", "254112345678"],
    ["  0712 345 678 ", "254712345678"],
    ["+254-712-345-678", "254712345678"],
  ])("normalizes %s -> %s", (input, expected) => {
    expect(normalizePhone(input)).toBe(expected);
  });

  it.each(["", "   ", "12345", "0812345678", "254812345678", "254712345", "abc", "25471234567890"])(
    "rejects invalid input %s",
    (input) => {
      expect(() => normalizePhone(input)).toThrow(DarajaError);
    },
  );

  it("throws a DarajaError with code INVALID_PHONE", () => {
    try {
      normalizePhone("nope");
      throw new Error("should have thrown");
    } catch (e) {
      expect(DarajaError.is(e)).toBe(true);
      expect((e as DarajaError).code).toBe("INVALID_PHONE");
    }
  });
});

describe("isValidPhone", () => {
  it("returns true for valid numbers", () => {
    expect(isValidPhone("0712345678")).toBe(true);
  });
  it("returns false for invalid numbers", () => {
    expect(isValidPhone("0812345678")).toBe(false);
  });
});

describe("assertAmount", () => {
  it("returns valid whole amounts", () => {
    expect(assertAmount(10)).toBe(10);
    expect(assertAmount(1)).toBe(1);
  });

  it.each([0, -5, 10.5, NaN, Infinity])("rejects %s", (amount) => {
    expect(() => assertAmount(amount)).toThrow(DarajaError);
  });

  it("uses code INVALID_AMOUNT", () => {
    try {
      assertAmount(0);
    } catch (e) {
      expect((e as DarajaError).code).toBe("INVALID_AMOUNT");
    }
  });
});
