# 12 · Keyvora implementation and release plan

[Review index](../README.md) / [Phase reviews](14-phase-reviews.md)

**Current status · The Cloudflare preview is ready for owner review.** See the [review log](14-phase-reviews.md) for outstanding verification.

The end result is a public Keyvora demo on Cloudflare Workers backed by Stellar testnet, with a repeatable local CLI, a separate test vault, a browser experience, optional searchable Neon history and a verified root README. Mainnet, paid infrastructure, external submissions and partner outreach are outside this plan.

## How work advances

1. The owner authorizes one named phase. Approval of the roadmap alone leaves implementation paused.
2. Implement only that phase. Run its required tests and rerun earlier checks affected by the changes. Record the exact revision or artifact tested.
3. If a required case fails, fix it within the phase and rerun the affected suite. If a check is blocked, skipped or inconclusive, keep the phase open. Report the blockage and preserve the evidence.
4. Once green, present the changes, reproducible results, demo or screenshots, risks and the next phase's scope. Record them in [the review log](14-phase-reviews.md) and **stop for review**.
5. Continue only when the owner explicitly approves the next numbered phase. Requested revisions reopen the affected checks. Time pressure never counts as approval.

The [requirements](../product/04-requirements.md) define the minimum testnet demonstration. This full plan also includes Neon and browser enrollment. The CLI remains independently usable throughout. A smaller release requires an explicit scope decision and revised acceptance criteria.

## Phase 1 · Repository and local build

**Deliver** — Inspect the unreviewed Rust scaffold, Cargo files, tests and Git state. Preserve unrelated work. Align package names, UI labels and signing contexts with Keyvora before generating any fixtures. Confirm whether earlier signatures exist before changing any protocol identifiers. Pin compatible Rust, Soroban, Stellar CLI, Node and TypeScript versions. Establish the contract, shared client, CLI and Next.js workspace boundaries from [architecture](../architecture/06-architecture.md).

**Pass when**

- A clean local checkout or isolated copy installs from lockfiles, compiles the registry to Wasm and runs the baseline Rust tests.
- Type checking, linting, the web production build and a local smoke test pass. A failing baseline is documented and resolved before proceeding.
- No credentials, local keys, generated build directories or private environment files enter version control. Only testnet configuration is selectable.

**Review** — File changes, version inventory, existing work retained or replaced, test totals and build output. No cloud deployment in this phase.

## Phase 2 · Prove ML-DSA interoperability on Stellar testnet

**Deliver** — Produce one disposable enrollment using the proposed [signing format](../architecture/07-contracts.md). Compare independently encoded client and contract bytes. Deploy the smallest required testnet verifier using a disposable test account. Capture public transaction evidence and resource measurements.

**Pass when**

- A valid ML-DSA-65 proof succeeds through the native host. A changed signature, context, network, account or contract fails without sealing the record.
- Client and contract agree on a reproducible public vector. No private material appears in it.
- Ten representative runs fit the live network limits. Report the margin against the [20% engineering target](../engineering/10-verification.md), including any unavailable measurements.

**Review** — Testnet ID, receipt, public vector and benchmark table. A local-only verification cannot close this phase. If the algorithm or wire format must change, return the design for review first.

## Phase 3 · Registry, client and CLI

**Deliver** — Complete R1–R5 and the registry portion of C1. Support account authorization, binding, replacing a pending record, activation, public lookup, renewal and receipts. Expose shared typed operations for the CLI and web client. Deploy the reviewed registry to testnet and record its deployment ledger and artifact digest.

**Pass when**

- Only the authorized classic account can bind. A replacement increments the revision and invalidates the old proof even when the same key is reused.
- Missing records, wrong keys, stale proofs, duplicate activation and attempts to overwrite a seal produce the expected outcomes.
- The CLI can resume pending enrollment, read a seal independently and renew storage. Verify event contents, archival restoration and the separation of missing and unavailable records.

**Review** — CLI walkthrough, registry ID, successful and rejected operations, storage test output and SDK test results.

## Phase 4 · Recovery vault and three-case drill

**Deliver** — Complete D1–D3 and the CLI rehearsal. Pin the registry, operator and verified test asset. Use disposable deposits. Record a single cutoff at the current ledger and require a fresh proof bound to the intended payout.

**Pass when**

| Scenario | Required result |
|---|---|
| Valid ordinary withdrawal before cutoff | Exact amount paid once |
| Unauthorized or repeated cutoff, ordinary withdrawal after cutoff | Rejected without unintended state changes |
| Seal before cutoff and valid fresh proof | Intended destination receives the exact amount once |
| Missing, pending, equal-ledger or later seal | Claim denied and balance unchanged |
| Altered destination, replay or duplicate claim | No extra payment |
| Asset transfer fails | State rolls back and a valid retry remains possible |

**Review** — Repeatable three-account run, before and after balances, cutoff ledger, contract IDs and public evidence. A simulation failure without a transaction hash gets a sanitized diagnostic.

## Phase 5 · Neon history and read API

**Deliver** — Set up an isolated free-tier Neon database for public testnet events. Apply reviewed migrations, separate reader and importer privileges, add bounded ingestion and expose the account, events and health reads in [data design](../api/08-data.md). Keep database access out of payout decisions.

**Pass when**

- Blank initialization, repeat import, concurrent writers and crash recovery preserve a single correct projection. A retention gap appears as incomplete coverage.
- Invalid addresses and cursors, excessive page sizes and database outages return the expected responses. A database outage still allows direct chain verification.
- No private material is stored. Reader credentials cannot write. A sample of projected records matches the pinned deployment.

**Review** — Migration report, redacted example responses, chain comparison and free-plan usage. No production credentials in screenshots or logs.

## Phase 6 · Web interface and receipts

**Deliver** — Build Keyvora's overview, address lookup, registration status, evidence receipt and three-outcome comparison using [the experience brief](../design/05-experience.md). Distinguish live testnet evidence, recorded examples and synthetic fixtures. Show the cutoff and seal ledger together.

**Pass when**

- Valid, invalid, pending, sealed, late, missing, stale and unavailable cases render correctly. Direct evidence takes priority over cached history.
- Contract and transaction links resolve to the correct testnet deployment. Refresh and direct navigation preserve the requested receipt.
- Desktop and mobile layouts, keyboard navigation, visible focus, long addresses, copy feedback and screen-reader announcements pass review.

**Review** — Desktop and mobile screenshots, accessible local walkthrough and browser results for each state. Review the visual design before adding wallet signing.

## Phase 7 · Browser wallet and enrollment

**Deliver** — Integrate one compatible testnet wallet. Add local disposable key creation, encrypted backup and restore, wallet authorization, local proof signing, confirmation and a shareable public receipt. Explain the consequences of a lost key before sealing.

**Pass when**

- A fresh browser session restores the matching key and completes a real testnet enrollment. The CLI independently confirms the same record.
- Wrong network, changed account, rejected approval, incorrect backup password, wrong key, interrupted confirmation and duplicate submission all fail safely or resume correctly.
- Inspect browser storage, network traffic and logs for secret leakage. Verify that neither Vercel nor Neon receives signing secrets. A failed key-handling review blocks browser signing.

**Review** — Redacted recording or live walkthrough, wallet version, receipts and security checklist. The read-only viewer remains available if signing requires more work.

## Phase 8 · End-to-end quality review and root README

**Deliver** — Run the [full verification matrix](../engineering/10-verification.md) and [threat review](../security/09-security.md). Update the repository's [root README](../../README.md) for a judge who has never used Keyvora. Prepare deployment and rollback instructions from [operations](../operations/11-operations.md).

**README acceptance checklist**

- [x] Product name, audience, problem, actual features, simulated incident and limitations.
- [x] Prerequisites and tested versions, installation, environment variable names, testnet funding and asset setup, with no live secrets.
- [x] One documented demo entry point after setup, expected outcomes, wallet walkthrough, CLI fallback and troubleshooting.
- [x] Verified testnet contract IDs, transaction examples, architecture diagram, test commands and known limitations.
- [x] Neon setup, migration and import instructions, Vercel project settings, environment scopes, deployment verification and rollback.
- [x] Links to the relevant design and security docs. Add the public URL only after Phase 10 verifies it.

The checkboxes track README coverage. See [release QA](../engineering/release-review.md) for test outcomes and outstanding approval gates.

**Pass when** — A clean environment can follow the README without unpublished setup steps, repeat the three outcomes, build the web app and run all applicable tests. Check links, secrets, accessibility and release contents. Reconcile each public claim against evidence.

**Review** — Root README diff, complete test report, deployment manifest, remaining risks and proposed preview configuration.

## Phase 9 · Cloudflare preview and acceptance testing

**Deliver** — Build and verify the Workers preview according to the [Cloudflare runbook](../operations/cloudflare.md). Scope any reader secret to the preview Worker and use isolated preview data. Deploy a review URL from the tested build.

**Pass when**

- The preview builds and loads from a clean browser. Verify direct links, refresh, the hosted enrollment restriction, receipt lookup, the three drill results and the Neon outage fallback. Exercise wallet connection and enrollment locally while the wallet review is open.
- Inspect the browser bundle and runtime logs for secrets. Confirm testnet-only configuration and matching registry, vault and asset IDs.
- Rehearse recovery to a known working build or disabling the site for a first release. Record any preview access restrictions.

**Review** — Preview URL, revision, screenshots, smoke-test results, configuration summary and rollback procedure. The owner reviews the hosted app and explicitly authorizes Phase 10 before public publication.

## Phase 10 · Public Cloudflare deployment and handoff

**Deliver** — Publish the approved application revision with reviewed production environment settings and testnet contracts. Verify the public URL, then add it to the root README with final evidence and release notes. Check whether this documentation change triggers a rebuild and retest the effective deployment.

**Pass when**

- An unauthenticated visitor can open the intended public pages and evidence links on desktop and mobile. No access wall, broken deep link or wrong network is present.
- One fresh disposable testnet run confirms the complete flow. Compare the receipt against RPC and Neon, check logs and document any indexing delay.
- The published revision, README URL, contract manifest and rollback target match the handoff. If a critical check fails, restore the last verified site or disable the first release, then reopen this phase.

**Final review** — Public URL, README, test totals, deployment identifier, transaction evidence, operating notes and unresolved limitations. Close the release only after owner acceptance. Hackathon submission remains a separate decision.

## Schedule and scope changes

Use the [event timing notes](../product/13-funding.md) for planning. Re-estimate remaining work after each review. If time becomes tight, propose deferring indexed history or browser enrollment while preserving a working CLI, verified testnet drill and public evidence viewer. Record any approved deferral before changing the test matrix. Never count deferred work as passed.
