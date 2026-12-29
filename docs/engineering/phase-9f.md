# Phase 9F integration and release checks

[Engineering](README.md) · [Developer kit](../api/developer-kit.md) · [Manual walkthrough](manual-testing.md)

The local release candidate exposes the same read-only vault check through the SDK, HTTP API and MCP. The public Cloudflare preview still serves Phase 9A. The SDK artifact is for local installation.

## Verify a payment

Use the [standalone example](../../examples/vault-review/README.md) and the [recorded testnet payment](https://stellar.expert/explorer/testnet/tx/92d35497e6db61973dcfcbba468755ecd4e4122e56001c40a1bee0f3edb9edf6). The original owner is `GB32T66PMLNQJOLQMSXRC2OKC3ESH4IY5S6SZY2IEIRW73HANMVEI6JO` and the contract is `CBXSZWFRXJSGSW5OCVWU6ABHZGZTDOROKDRAUJHLIYG2VBBGK4TOMFZO`.

The SDK, MCP and HTTP reads agreed on the paid state, recipient, original deposit of 10,000,000 stroops, seal at ledger 6502810 and cutoff at ledger 6502817. The transaction settled at ledger 6502823. The vault reader handles the single-deposit, owner-operated workflow. A failed or mismatched read leaves the result unknown.

## Reproduce the local checks

Use Node 24.19.0 and npm 11.17.0. Run from the root. The browser history checks require the Neon reader, Chrome and Playwright Firefox.

```sh
npm ci
npm run lint
npm run typecheck
npm test
npm run pack:sdk
npm run test:integration
npm run build
node scripts/smoke.mjs
npm run test:ui -- --live --real-only
npm run test:history
node scripts/release-check.mjs
```

With the production build running locally on port 3111, run `node scripts/real-user.mjs http://127.0.0.1:3111` and `node scripts/check-site.mjs http://127.0.0.1:3111`. The browser checks use public accounts and real RPC reads. The [Cloudflare guide](../operations/cloudflare.md) covers the isolated Worker build. Without a reader, the history endpoint returns 503 while direct reads remain available.

## Results on 29 December 2026

The production build, 11 unit tests, TypeScript, live UI and integration tests passed. Lint reported 40 warnings. Chrome and Firefox passed live account, history, offline retry and accessibility checks. The isolated application executed the exact SDK example from the developer page. Invalid identifiers, wrong owners, unexpected contract code and extra query parameters were rejected.

The clean OpenNext build passed the Wrangler dry run. The local Worker returned the same live registry and vault states as the SDK. The no-reader check returned HTTP 503 for indexed history. These checks ran locally. The updated GitHub workflows still need a hosted run.

## Release decisions

The [Phase 9G verification](phase-9g.md) supersedes the npm availability and audit results below.

The standalone example passed its production audit with zero findings after applying the Axios override in its own package manifest. The override belongs to the consuming project. The npm registry returned 404 for the SDK version. Confirm scope ownership before publishing.

The app audit initially flagged 33 packages. Updating es-toolkit to 1.54.0 and consolidating semver at 7.8.6 reduced this to 27 packages, including nine high, five moderate and 13 low findings. The high findings remain in the Stellar Wallets Kit dependency tree, which includes Reown and Zod. The audit's suggested kit downgrade crosses a major version. Review compatibility and resolve the outstanding findings before release. The audit counts affected packages and does not establish whether a particular browser path is exposed.

The owner verified Varial connection. The installed signing walkthroughs for [enrollment](browser-enrollment.md#phase-9d-account-management) and [recovery](manual-testing.md#phase-9e--recovery-vault), independent key-handling review, and release approval remain open. Automated live rehearsals used disposable in-memory signers. The browser checks did not sign through an installed wallet.
