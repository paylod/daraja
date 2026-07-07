# Contributing to @paylodhq/daraja

Thanks for helping make Daraja integrations less painful for everyone. 🙏

This SDK is open source (MIT) and maintained by [paylod](https://paylod.dev). We welcome
issues, bug reports, and pull requests.

## Getting started

```bash
git clone https://github.com/paylodhq/daraja.git
cd daraja
npm install
npm test
```

## Development scripts

| Script              | What it does                              |
| ------------------- | ----------------------------------------- |
| `npm test`          | Run the vitest suite once                 |
| `npm run test:watch`| Watch mode                                |
| `npm run coverage`  | Run tests with a coverage report          |
| `npm run typecheck` | Type-check with `tsc --noEmit`            |
| `npm run build`     | Build ESM + CJS + `.d.ts` with tsup       |

## Ground rules

1. **Tests first.** Every behavior change needs a test. The pure logic (phone
   normalization, error decoding, callback parsing, request builders) must stay at
   80%+ coverage. Network calls are tested with a mocked `fetch`.
2. **Stay runtime-agnostic.** No Node-only APIs (`Buffer`, `crypto`, `http`). Use the
   global `fetch` and Web-standard APIs so the SDK runs on Node 18+, Deno, Bun and edge
   runtimes. Keep runtime dependencies at zero.
3. **Never invent Daraja endpoints or fields.** Match Safaricom's real paths and (yes,
   sometimes misspelled) field names exactly. Cite the source in your PR.
4. **No secrets.** Never commit real consumer keys, passkeys, or shortcodes — not even
   in tests or examples.
5. **Conventional commits.** Use `feat:`, `fix:`, `docs:`, `test:`, `refactor:`, `chore:`.

## Adding a new API

The initiator-credential APIs (B2C, Reversal, Transaction Status, Account Balance, B2B)
are the main "coming soon" area. They share an RSA `SecurityCredential` flow and an async
`ResultURL` receiver — see `src/initiator.ts` for the typed builders already in place.
Open an issue before starting so we can align on the design.

## Reporting a bug

Open an issue with: the SDK version, runtime (Node/Deno/Bun + version), a minimal repro,
and the **redacted** request/response (never paste live credentials).

## Code of conduct

By participating you agree to abide by our [Code of Conduct](./CODE_OF_CONDUCT.md).
