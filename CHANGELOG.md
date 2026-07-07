# Changelog

All notable changes to `@paylodhq/daraja` are documented here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] — 2026-07-07

Initial public release.

### Added

- `Daraja` client with automatic OAuth token fetching, in-memory caching, and refresh.
- **STK Push** (`stkPush`) — initiate a Lipa na M-Pesa Online prompt.
- **STK Query** (`stkQuery`) — synchronously reconcile a push status.
- **Dynamic QR** (`generateQr`) — generate a scannable base64 QR payload.
- **C2B Register URL** (`registerC2BUrls`) — register Confirmation/Validation URLs.
- **C2B Simulate** (`simulateC2B`) — inject a sandbox payment for testing.
- **Callback parser** (`parseStkCallback`) — flatten the nested `CallbackMetadata`
  into a clean, typed `StkCallbackResult`.
- **Decoded errors** — `DarajaError` plus `decodeResultCode` turn cryptic result codes
  (e.g. `2001` → "Wrong M-Pesa PIN") into human-readable, categorized errors.
- **Phone normalization** (`normalizePhone`) and amount validation (`assertAmount`).
- Runtime-agnostic: global `fetch` only, zero runtime dependencies (Node 18+, Deno, Bun, edge).
- Full TypeScript types and shipped `.d.ts`.
- Typed, unit-tested request builders for **Transaction Status** and **Account Balance**
  (initiator-credential live calls are marked "coming soon").
