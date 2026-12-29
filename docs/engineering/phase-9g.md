# Phase 9G release review

[Engineering](README.md) · [Developer kit](../api/developer-kit.md) · [CI](../operations/ci-and-docker.md)

## Published SDK

The npm latest tag resolved to [@keyvora/sdk 0.1.0](https://www.npmjs.com/package/@keyvora/sdk/v/0.1.0). The downloaded SHA-512 matched registry integrity. All five JavaScript exports and their five declaration files matched the local 0.1.1 candidate byte for byte. The web, CLI and MCP workspaces use the local candidate. The [independent consumer](../../examples/vault-review/README.md) pins the published version and applies the Axios 1.23.0 override in its own manifest.

The published package returned the same paid vault as the local HTTP API. MCP agreed with the direct Stellar read. The seal at ledger 6502810 preceded the freeze at 6502817. The [payment](https://stellar.expert/explorer/testnet/tx/92d35497e6db61973dcfcbba468755ecd4e4122e56001c40a1bee0f3edb9edf6) settled one test XLM. The consumer production audit reported zero findings.

## Dependency review

The production workspace audit went from 27 affected packages to 19. The scoped Reown wallet override resolves Zod 4.6.7, above the affected range in [the collection validation advisory](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5). The intermediate 3.25.76 trial still failed the audit. The replacement crosses a major version. The schema loaded, the browser wallet controls passed, and installed signing needs a fresh walkthrough.

The remaining findings comprise five moderate and 14 low, with zero high or critical. The app selects Varial, Scopuly and Cactus Link. The remaining dependency chains include other wallet providers and Stellar SDK dependencies. The public account and vault routes take bounded identifiers. Review the remaining stream-json parser paths, UUID buffer calls and elliptic consumers before expanding wallet support. The audit alone cannot establish runtime exposure. Keep hosted personal signing disabled pending independent key-handling review.

## Verification

The isolated build, lint with 40 warnings, typecheck, 11 unit tests, smoke, live UI, MCP integration and saved evidence checks passed. Chrome and Firefox passed wallet controls and paid vault inspection. The clean build returned 503 for history without a reader. See the [review branch](https://github.com/thisisouvik/Keyvora/tree/review/phase-9g) for hosted checks. The public preview is still on 9A.
