/**
 * Runnable STK Push example.
 *
 * Prerequisites:
 *   1. Copy `.env.example` to `.env` and fill in your Daraja sandbox credentials.
 *   2. Install a dotenv loader, or export the vars into your shell.
 *
 * Run (from the repo root):
 *   npm run build
 *   node --env-file=.env --experimental-strip-types examples/stk-push.ts
 *
 * Or with tsx:
 *   npx tsx --env-file=.env examples/stk-push.ts
 */

import { Daraja, DarajaError, parseStkCallback } from "../src/index.js";

async function main(): Promise<void> {
  const {
    DARAJA_CONSUMER_KEY,
    DARAJA_CONSUMER_SECRET,
    DARAJA_SHORTCODE = "174379",
    DARAJA_PASSKEY,
    DARAJA_CALLBACK_URL = "https://example.com/callback",
  } = process.env;

  if (!DARAJA_CONSUMER_KEY || !DARAJA_CONSUMER_SECRET || !DARAJA_PASSKEY) {
    throw new Error("Set DARAJA_CONSUMER_KEY, DARAJA_CONSUMER_SECRET and DARAJA_PASSKEY in your .env");
  }

  const daraja = new Daraja({
    consumerKey: DARAJA_CONSUMER_KEY,
    consumerSecret: DARAJA_CONSUMER_SECRET,
    environment: "sandbox",
    shortcode: DARAJA_SHORTCODE,
    passkey: DARAJA_PASSKEY,
  });

  try {
    const res = await daraja.stkPush({
      amount: 10,
      phoneNumber: "254708374149", // Safaricom's sandbox test MSISDN
      accountReference: "INV-1",
      transactionDesc: "Test payment",
      callbackUrl: DARAJA_CALLBACK_URL,
    });

    console.log("STK Push sent ✅");
    console.log("  CheckoutRequestID:", res.CheckoutRequestID);
    console.log("  CustomerMessage:  ", res.CustomerMessage);
    console.log("\nApprove the prompt on the handset. Daraja will POST the result to your callbackUrl.");
  } catch (err) {
    if (DarajaError.is(err)) {
      console.error("Daraja error:", err.message, "(code:", err.code, ", retryable:", err.retryable, ")");
    } else {
      throw err;
    }
  }
}

// For reference: this is how you'd parse the callback Daraja POSTs to `callbackUrl`.
export function handleCallback(rawBody: unknown): void {
  const result = parseStkCallback(rawBody);
  if (result.success) {
    console.log(`Paid KES ${result.amount} — receipt ${result.mpesaReceiptNumber} from ${result.phoneNumber}`);
  } else {
    console.log(`Failed (${result.resultCode}): ${result.decoded.title} — tell the customer: ${result.decoded.customerMessage}`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
