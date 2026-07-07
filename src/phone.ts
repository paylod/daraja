/**
 * Phone-number normalization for Kenyan MSISDNs.
 *
 * Daraja expects the `2547XXXXXXXX` / `2541XXXXXXXX` MSISDN form. Humans type
 * `0712345678`, `+254712345678`, `254712345678`, or `712345678` — we accept all of
 * them and fail loudly on anything that is not a valid Kenyan mobile number.
 */

import { DarajaError } from "./errors.js";

/**
 * Normalize a Kenyan phone number to the MSISDN form Daraja expects: `2547XXXXXXXX`
 * (also supports the `2541X` range). Accepts common input forms:
 * `0712345678`, `+254712345678`, `254712345678`, `712345678`.
 *
 * @throws {DarajaError} with code `INVALID_PHONE` if the input cannot be resolved to a
 *   valid 12-digit `2547`/`2541` MSISDN.
 */
export function normalizePhone(input: string): string {
  if (typeof input !== "string" || input.trim() === "") {
    throw new DarajaError("A phone number is required.", { code: "INVALID_PHONE" });
  }

  const digits = input.replace(/\D+/g, "");

  let msisdn: string;
  if (digits.startsWith("254")) {
    msisdn = digits;
  } else if (digits.startsWith("0")) {
    msisdn = `254${digits.slice(1)}`;
  } else if (digits.startsWith("7") || digits.startsWith("1")) {
    msisdn = `254${digits}`;
  } else {
    throw new DarajaError(
      `Unrecognized phone number format: "${input}". Use 07…, +2547…, or 2547….`,
      { code: "INVALID_PHONE" },
    );
  }

  if (!/^254[17]\d{8}$/.test(msisdn)) {
    throw new DarajaError(
      `"${input}" is not a valid Kenyan mobile number (expected 12 digits like 254712345678).`,
      { code: "INVALID_PHONE" },
    );
  }
  return msisdn;
}

/** Returns `true` if `input` normalizes to a valid Kenyan MSISDN. */
export function isValidPhone(input: string): boolean {
  try {
    normalizePhone(input);
    return true;
  } catch {
    return false;
  }
}

/**
 * Validate a whole-KES amount for STK / QR / C2B.
 *
 * @throws {DarajaError} with code `INVALID_AMOUNT` when the amount is not a positive
 *   whole number. Daraja rejects zero, negatives, and (for STK) decimals.
 */
export function assertAmount(amount: number): number {
  if (typeof amount !== "number" || !Number.isFinite(amount)) {
    throw new DarajaError("Amount must be a finite number.", { code: "INVALID_AMOUNT" });
  }
  if (amount <= 0) {
    throw new DarajaError("Amount must be greater than zero.", { code: "INVALID_AMOUNT" });
  }
  if (!Number.isInteger(amount)) {
    throw new DarajaError(
      `Amount must be a whole number of KES (got ${amount}).`,
      { code: "INVALID_AMOUNT" },
    );
  }
  return amount;
}
