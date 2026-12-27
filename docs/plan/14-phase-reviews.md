# 14 · Keyvora phase reviews

[Review index](../README.md) / [Detailed phase plan](12-delivery.md) / [Acceptance matrix](../engineering/10-verification.md)

**Phase 9 is ready for owner review.** The [Cloudflare runbook](../operations/cloudflare.md) records the deployed preview and checks.

## Progress register

| Phase | Scope | Status | Required review evidence | Owner decision |
|---|---|---|---|---|
| 01 | Local foundation | Accepted | File inventory, tool versions, clean build and baseline tests | Owner authorized Phase 2 |
| 02 | Testnet feasibility | Accepted | [Native proof, negative cases and benchmark](../../evidence/phase2/README.md) | Owner authorized Phase 3 |
| 03 | Registry and CLI | Accepted | [Registry receipts, storage checks and CLI](../../evidence/phase3/README.md) | Owner authorized Phase 4 |
| 04 | Drill vault | Accepted | [D1–D3 and C1 recovery rehearsal](../../evidence/phase4/README.md) | Owner authorized Phase 5 |
| 05 | Neon and API | Accepted | [Migration, permissions, replay, coverage and outage checks](../../evidence/phase5/README.md) | Owner authorized Phase 6 |
| 06 | Web experience | Accepted | [C2, screenshots, accessibility and browser tests](../engineering/web-review.md) | Owner authorized Phase 7 |
| 07 | Wallet enrollment | Local review | [Testnet walkthrough, restore and secret-handling checks](../engineering/browser-enrollment.md) | Installed extension and independent review outstanding |
| 08 | Release QA and README | Local review | [Results, reproducibility and release gaps](../engineering/release-review.md) | Owner authorized Phase 8 only |
| 09 | Cloudflare Workers preview | Deployed and smoke tested | [Cloudflare configuration and verification](../operations/cloudflare.md) | Owner review pending |
| 10 | Public testnet demo | Not started | Public URL, verified README, final smoke checks and handoff | Pending |

## Review history

### Phase 9 · 27 December 2026

Cloudflare's official skills were installed and the Codex MCP endpoint was authorized. OpenNext initially copied local dotenv values into a generated file. The bundle was kept local, and build and deployment guards now require clean output. The clean Worker passed the dry run, deployed to a dedicated preview and passed hosted HTTP and mobile browser checks. Live registry reads and recorded receipts work without a Neon reader. The hosted wallet remains read-only and the first deployment has no previous Cloudflare version to exercise rollback against.

### Phase 8 · 26 December 2026

The owner authorized local release checks. See the [judge guide](../../README.md), [test report](../engineering/release-review.md) and [proposed preview](../operations/11-operations.md#preview-manifest). The previous wallet review remains open. No deployment or publication was authorized.

### Phase 7 · 25 December 2026

The owner authorized browser enrollment. A [simulated wallet with a real testnet seal](../engineering/browser-enrollment.md) demonstrated backup restoration and CLI agreement. An installed extension walkthrough and independent security review remain outstanding.

### Phase 6 evidence · 24 December 2026

The follow-up adds account event search by public address, pages of three events, transaction details and a synthetic example at ledger 500. Use **Check account → Explore a multi-revision account**. Check the [desktop history](../engineering/web-review.md#local-screenshots) and [mobile-width history](../engineering/web-review.md#local-screenshots). The [database review](../../evidence/phase5/verification.json) now includes reversed replay. The [local refresh worker](../api/08-data.md#local-history-refresh) can keep the index current during a demo.

Chrome and Firefox exercised history pagination, interrupted history reads, recovery and the three timing cases. Automated axe checks on the example and receipt returned zero violations under the selected WCAG A and AA rules. These checks do not establish full accessibility compliance.

Outstanding validation includes live archival restoration and cold storage measurement, independent reproduction on another machine, physical mobile review and human screen-reader testing. Confirm Neon ownership independently before relying on the temporary database.

The owner authorized Phase 6. [Browser review](../engineering/web-review.md) covers the animated overview, three recorded drill outcomes, testnet account checks, deep links and mobile receipts. Chrome caught a blocked exploration button and a race between Escape and opening the next receipt. Pointer handling and hash navigation were corrected. Direct Stellar reads matched the early and missing accounts. Phase 7 would introduce wallet authorization and key backup.

### Phase 5 evidence · 24 December 2026

The owner authorized Phase 5 and requested a credential template. The [verification report](../../evidence/phase5/verification.json) covers the testnet import and five direct registry comparisons. The [API examples](../../evidence/phase5/responses.json) show freshness, pagination and the outage response. A TypeScript issue with the gap flag was fixed by reading the checkpoint row directly. The production build then passed. The database is temporary and imports are manual. Phase 6 would add the web interface and receipts.

### Phase 4 evidence · 24 December 2026

The owner authorized Phase 4 with “do next phase”. The [completed run](../../evidence/phase4/drill.json) includes 14 confirmed transactions, nine rejected simulations and balance snapshots. RPC verification matched seven vault events and both contract hashes. The operator froze withdrawals at ledger 6417679. Only the earlier seal qualified. The destination received exactly 1 test XLM once.

The first rehearsal encountered overlapping deposit simulations. Sequential submission fixed the CLI flow. An independent contract test exercised pending and equal-ledger rejection and a failed transfer followed by a successful retry. Four Rust tests and ten JavaScript tests passed, along with formatting, lint, type checking, production build and HTTP smoke checks. Phase 5 covers Neon history and the read API.

### Phase 3 evidence · 24 December 2026

The owner authorized Phase 3 with “yes continue”. The revised registry, typed SDK and CLI support binding, replacement, resumed activation, public reads, receipts and sponsor renewal. See [deployment and walkthrough](../../evidence/phase3/README.md).

| Check | Observed |
|---|---|
| R1–R4 | Five confirmed transactions and four decoded events matched readbacks. All six negative simulations returned the expected errors. |
| R5 | A separate payer extended the live entry by ten ledgers on testnet. The local Soroban host restored an expired sealed record and renewed it without changing its contents. Live archival expiry remains unobserved. |
| C1 | Separate CLI invocations loaded encrypted profiles and resumed the third revision. Public lookup worked without a local signer. |
| Regression | 10 JavaScript and 2 Rust tests passed. Formatting, lint, type checking, Next.js build and HTTP smoke passed. |

The first overwrite test omitted authorization and stopped at the host authorization check. The rerun preserved the owner's source authorization and reached the registry's AlreadySealed check. Phase 4 would implement the separate recovery vault, strict cutoff and three test-asset outcomes.

### Phase 2 evidence · 24 December 2026

Owner authorized Phase 2 with “start implementing phase 2”. The Phase 1 artifact was deployed to Stellar testnet for feasibility testing. Added a TypeScript enrollment encoder and verifier, deployment and measurement scripts, a public interoperability fixture and a receipt checker.

| Check | Outcome |
|---|---|
| Ten distinct testnet enrollments | 10/10 sealed. Each client message matched the contract challenge. |
| Altered proofs | 6/6 simulations rejected. The registry remained pending before valid activation. |
| Receipt verification | 20/20 confirmed binding and activation transactions matched RPC on reread. The checker originally compared backend-specific timing. It now compares deterministic counters and preserves the initial timing separately. |
| Public fixture | Independent Node/OpenSSL and Noble verification passed. |
| Resource review | At least 95.64% headroom across measured activation dimensions. Zero disk reads observed. Exercise archival restoration in Phase 3. |
| Regression | 4/4 JavaScript tests and 2/2 Rust tests passed. Type checks, lint and Next.js production build passed. |

See the [public vector](../../evidence/phase2/vector.json) and [reproduction steps](../../evidence/phase2/README.md). The first bind paid much higher rent than subsequent binds. Review lifetime extension costs alongside the Phase 3 registry and CLI work. Owner decision pending.

### Phase 1 evidence · 24 December 2026

Owner authorized Phase 1 with “start phase 1”. The repository initially tracked its root README and contained unreviewed registry code. Inspection found no saved prior enrollment vectors in the project. The retained scaffold now uses the Keyvora package name and signing context. A tagged pending/sealed state fixes the original SDK compilation failure. The client, CLI and web app share a fixed testnet configuration.

| Check | Observed |
|---|---|
| Isolated source copy and lockfile install | npm ci installed 32 packages. Cargo resolved the locked registry dependencies. |
| Contract compilation | Both builds produced identical 6,507-byte Wasm files with five exports. SHA-256 is `638fe9c4cc517982c33ab77fdf2d8d158d7eadc8fbb56344f06ab4fd0f921ff8`. |
| Registry baseline | Both authorization and scoped proof/seal tests passed in the working tree and isolated copy. |
| SDK and CLI | One network configuration test passed. CLI returned Keyvora and Stellar testnet. |
| Static checks | Rust formatting, Biome lint and both TypeScript projects passed. |
| Web acceptance | Next.js production build passed. Local HTTP smoke returned 200 and verified the Keyvora heading and testnet label in both builds. |
| Source hygiene | Git ignores local keys, environment files, dependencies, verification copies and build artifacts. Source scan found no matching Stellar seeds or private key headers. Staging area was empty. |

The workspace uses Rust 1.94.0, Soroban SDK 30.0.0, Stellar CLI 30.1.0, Node 24.19.0, npm 11.17.0, TypeScript 5.9.3 and Next.js 16.4.6. npm lockfile SHA-256 is `f70f9ad9e59305574ea3e44fd3779ad5780e198c330667d3a3f02280ae14942d`. The machine's default CLI is 25.2.0. The workspace copy of the official Windows CLI 30.1.0 archive was verified against the GitHub release digest.

From the repository root on this machine, reproduce the checks with the following commands. On a fresh machine install Stellar CLI 30.1.0 and use its executable for the contract build.

```powershell
npm.cmd ci
cargo test --locked
.\.tools\stellar.exe contract build
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npm.cmd run cli
npm.cmd run build
node scripts/smoke.mjs
```

For an interactive local preview, run `npm.cmd run dev`. The owner subsequently authorized Phase 2.

## Review procedure

- **Start** only when the owner authorizes the named phase. Record the decision and date.
- **Blocked** means at least one required test failed, was skipped or could not run. Document the cause and proposed fix. Stay in this phase.
- **Ready for review** means every required case passed on the revision presented. Provide evidence and wait.
- **Accepted** means the owner reviewed the results and accepted the phase. Start the next one only if the owner explicitly authorized it. One message can cover both decisions.
- **Reopened** means a change invalidated earlier evidence. Rerun the affected cases, preserve prior results and present the new evidence.

## Review record template

Copy this section for each review. Preserve prior attempts and redact secrets, credentials and private account data.

### Phase number and scope

| Field | Record |
|---|---|
| Authorization | Owner instruction, date and scope |
| Reviewed build | Revision or artifact digest, environment and deployment ID where applicable |
| Changes | Files, behavior and any approved scope changes |
| How to inspect | Local instructions, preview URL, screenshots or public receipts |
| Results | Required, passed, failed, skipped and blocked counts |
| Open risks | Known limitations, dependencies and recovery steps |
| Proposed next action | Specific phase and external effects, if any |
| Owner decision | Pending until recorded explicitly |

| Case ID | Command or manual steps | Expected | Observed | Result | Evidence |
|---|---|---|---|---|---|
| — | — | — | — | Unrun | — |

Include a short summary of fixes and regression checks for any failed attempt. Record the owner's decision separately from the test outcome.
