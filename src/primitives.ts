/**
 * Daraja request primitives — pure, side-effect-free, unit-tested.
 *
 * These encode the exact shapes Daraja demands:
 *   - Timestamp: `YYYYMMDDHHMMSS` in East Africa Time (UTC+3, no DST).
 *   - Password (STK): `base64(Shortcode + Passkey + Timestamp)`.
 *   - Basic auth header: `base64(consumerKey:consumerSecret)`.
 *
 * `base64` is implemented with a runtime-agnostic helper so this works identically on
 * Node 18+, Deno, Bun and edge/workers (no `Buffer` dependency).
 */

/** East Africa Time is a fixed UTC+3 offset year-round (no daylight saving). */
const EAT_OFFSET_MINUTES = 3 * 60;

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/**
 * Encode a UTF-8 string to standard base64 without relying on Node's `Buffer`.
 * Prefers the global `btoa`; falls back to `Buffer` only if `btoa` is unavailable.
 */
export function base64(input: string): string {
  const g = globalThis as { btoa?: (s: string) => string };
  if (typeof g.btoa === "function") {
    // btoa operates on binary strings; encode UTF-8 to bytes first.
    const bytes = new TextEncoder().encode(input);
    let binary = "";
    for (const b of bytes) binary += String.fromCharCode(b);
    return g.btoa(binary);
  }
  // Last-resort fallback for exotic runtimes that lack btoa but expose Buffer.
  const maybeBuffer = (globalThis as { Buffer?: { from(s: string, enc: string): { toString(enc: string): string } } }).Buffer;
  if (maybeBuffer) return maybeBuffer.from(input, "utf-8").toString("base64");
  throw new Error("No base64 encoder available in this runtime.");
}

/**
 * Daraja timestamp `YYYYMMDDHHMMSS` in East Africa Time.
 *
 * @param at instant to format (defaults to now). Accepts a Date for testability.
 */
export function timestamp(at: Date = new Date()): string {
  // Shift the absolute instant into EAT, then read UTC fields off the shifted value.
  const eat = new Date(at.getTime() + EAT_OFFSET_MINUTES * 60_000);
  const y = eat.getUTCFullYear();
  const mo = pad2(eat.getUTCMonth() + 1);
  const d = pad2(eat.getUTCDate());
  const h = pad2(eat.getUTCHours());
  const mi = pad2(eat.getUTCMinutes());
  const s = pad2(eat.getUTCSeconds());
  return `${y}${mo}${d}${h}${mi}${s}`;
}

/**
 * STK Push `Password` = `base64(Shortcode + Passkey + Timestamp)`.
 * The three parts are concatenated with NO separator, then base64-encoded.
 */
export function stkPassword(shortcode: string, passkey: string, ts: string): string {
  return base64(`${shortcode}${passkey}${ts}`);
}

/** HTTP Basic credential for the OAuth endpoint: `base64(consumerKey:consumerSecret)`. */
export function basicAuth(consumerKey: string, consumerSecret: string): string {
  return base64(`${consumerKey}:${consumerSecret}`);
}
