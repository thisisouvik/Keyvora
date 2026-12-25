# 06 · Architecture and stack

[Review index](../README.md) / Technical design

## Proposed system

```mermaid
flowchart LR
    Owner[Owner device and wallet] --> Client[Local CLI or browser client]
    Client --> RPC[Stellar testnet RPC]
    RPC --> Registry[Registry contract]
    RPC --> Drill[Drill vault]
    Drill --> Registry
    Drill --> Asset[Test asset contract]
    Reader[Bounded event importer] --> RPC
    Reader --> DB[(Neon Postgres)]
    API[Vercel read API] --> DB
    Web[Next.js on Vercel] --> API
    Web --> RPC
```

The owner signs on their device. Stellar decides authorization and contract state. A read service can be unavailable without preventing a direct registry query or a claim. Every balance-changing decision must use contract state.

## Technology choices

| Layer | Recommendation | Reason and constraint |
|---|---|---|
| Contracts | Rust, Soroban SDK 30, Wasm | Native ML-DSA verification. Confirm CLI, SDK and network compatibility before deploy. |
| Client and tests | TypeScript, Node.js 24 LTS, npm lockfile, Vitest | One typed client for CLI, browser and tests. Keep signing out of server routes. |
| Stellar | Official Stellar JavaScript SDK and testnet RPC | Simulate, inspect authorizations, submit and poll. Verify current SDK support with a real invocation. |
| Local signing | Evaluate @noble/post-quantum with ML-DSA-65 against the host | Must pass a byte-for-byte interoperability test before adoption. Keep signer behind a narrow interface. |
| Wallet | One browser wallet through a supported Stellar adapter | Select after confirming testnet transaction signing and rejection behavior |
| Web | Next.js App Router, React, CSS Modules | Static evidence pages first. Node route handlers only for optional history. No paid UI kit. |
| Persistence | Neon Postgres, serverless driver and versioned SQL migrations | Relational event deduplication and transaction boundaries with minimal infrastructure |
| Delivery | Vercel previews and one reviewed testnet site | Use a qualifying free plan only. Preserve a local fallback. |
| Browser QA | Playwright after core integration | Reproduce pending, rejected, stale and sealed states on desktop and mobile |

These are recommendations awaiting approval. Recheck package maintenance, licenses and compatibility before locking versions. No paid analytics, external auth provider, Redis, always-on server or wallet custody service is required.

## Proposed boundaries

| Component | Responsibility | May never do |
|---|---|---|
| Registry | Maintain commitments and validate possession | Hold assets or control an account |
| Drill | Enforce policy and release its test deposit once | Accept a database flag as authorization |
| Client library | Construct and validate messages and receipts | Send signing secrets to telemetry |
| CLI | Coordinate local keys, test fixtures and reproducible scenarios | Ship funded secrets in the repository |
| Web | Explain evidence and surface freshness | Equate an unavailable response with an empty record |
| Importer | Validate event origin and store public history | Sign transactions or overwrite authoritative state |

## End-to-end paths

**Write** — fetch network and contract identifiers, build and simulate the operation, present the intended action, obtain local authorization, submit, poll to finality and reread state. Store transaction references only after confirmation. If confirmation is ambiguous, reconcile before retrying.

**Read** — obtain the latest registry state via RPC. Enrich it with optional Neon history and display the indexed-through ledger. If the two disagree, surface a delay and prefer direct chain evidence.

**Demo fallback** — distribute a local CLI path and a static bundle of dated, redacted public receipts. Mark replays as recorded evidence and mark entirely synthetic examples as fixtures.

## Proposed repository layout after approval

Contracts under **contracts**, shared client under **packages/sdk**, CLI and web under **apps**, migrations under **db**, integration checks under **tests** and operational guidance under **docs**. The layout describes ownership and dependencies. It is not a claim that all folders exist.
