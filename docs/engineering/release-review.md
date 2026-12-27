# Phase 8 release review

[Judge guide](../../README.md) · [Acceptance matrix](10-verification.md) · [Preview manifest](../operations/11-operations.md#preview-manifest)

**26 December 2026 · Local review, release approval pending.** The recorded drill works without credentials. The team still needs independent reproduction, archival and wallet review evidence. No new vault, migration, checkpoint write, Vercel deployment or publication was part of this pass.

## Reproduction

The application under test was Git revision `294c0a8` on Windows. Phase 8 adds documentation and a release checker to that baseline. A Git archive of the 136 tracked files was unpacked into a new directory on the same host. The copy had no dotenv files, profiles, build outputs or installed dependencies. Host tools and caches were shared. This does not fulfill the independent machine requirement.

| Exercise | Observation |
|---|---|
| Node 24.19.0, npm 11.17.0 | Clean `npm ci --no-audit --no-fund`, lint, both TypeScript projects and all 11 Node tests passed. |
| Next.js 16.4.6 | Production build and HTTP smoke passed without credentials. The clean Chrome walkthrough opened all three recorded receipts. The configured checkout also passed the live walkthrough. |
| Rust 1.94.0 | The four baseline tests passed. With two new regression cases, `cargo test --locked` passed all six tests and formatting passed. Stellar CLI 30.1.0 rebuilt the drill from the archive. The 8,266-byte optimized Wasm matched the [manifest](../operations/11-operations.md#preview-manifest). |
| Stellar RPC | Both verifiers passed offline and with `--live`. An initial output truncation interrupted the benchmark command. Untruncated reruns exited successfully. The drill verifier checked the registry and vault code and seven events. |
| Read API | The clean build ran `db/api-test.mjs` with only the web reader supplied. Reads, pagination, validation, rate limits, simulated database failure and independent RPC verification passed. Generated responses stayed in the disposable copy. |
| Browsers | `npm run test:ui -- --live`, `npm run test:history` and `npm run test:enroll` passed. The last command used simulated extension responses without submission. Node reported a module detection warning for the browser backup helper. |

### Matrix results

| ID | Result and evidence |
|---|---|
| R1 | [Registry tests](../../contracts/registry/src/test.rs) rejected missing authorization, an unrelated signer and a contract owner. The new fixture initially used a classic address for the SDK mock signer. Switching its mock identity to a contract address allowed the test to reach the actual authorization check. Neither address acquired a record. |
| R2 | The [recorded lifecycle](../../evidence/phase3/README.md) shows revisions 1 through 3 with same-key and changed-key replacement. Host and SDK tests reject stale or mismatched proofs. No new live replacement was submitted. |
| R3 | Ten [proof runs](../../evidence/phase2/README.md) verified. SDK and host tests exercised scoped challenges and modified inputs. The cold-storage resource target remains unmeasured. |
| R4 | Host tests rejected repeat activation and overwrite. The recorded lifecycle contains the ledger, time and event. Live account checks passed. |
| R5 | **Partial.** Host tests exercise permissionless renewal. Live archival restoration is unverified. Treat an unavailable read as unknown. See [storage guidance](../architecture/07-contracts.md#storage-and-archival). |
| D1 | [Vault tests](../../contracts/drill/src/test.rs) and [recorded balances](../../evidence/phase4/README.md) cover deposit, invalid inputs, ordinary withdrawal and duplicate withdrawal. The new non-token asset test confirmed that a failed transfer left the next ID unchanged and created no deposit. The constructor accepts an asset address, so deployment identity still matters. |
| D2 | Operator authorization, freeze and blocked post-cutoff operations were exercised in the vault suite and recorded denials. Cutoff ledger 6,417,679. |
| D3 | Early seal paid 1 native test XLM. Missing and late simulations paid zero. The recorded vault moved from 3 to 2 and the destination from 30 to 31. Host tests cover equality, pending, destination change, replay and atomic retry after a failed transfer. Native XLM requires no trustline. |
| C1 | **Partial.** Clean same-host viewer and artifact reproduction passed. Repeat the [fresh vault instructions](../../README.md#optional-live-rehearsals) on an independent machine with disposable credentials before acceptance. |
| C2 | Desktop and mobile layouts, keyboard access, reduced motion, receipt refresh, outage and stale states passed. Chromium and Firefox each reported zero axe violations on the example and receipt, with 26 and 20 rules passing respectively. Physical mobile and human screen-reader checks remain open. |
| P1 | **Earlier write evidence only.** [Phase 5 results](../../evidence/phase5/verification.json) cover concurrency, rollback, reversed replay, deduplication and gaps. At RPC head 6,452,292, health was degraded at registry ledger 6,421,900 and vault ledger 6,421,901 with both gap flags false. Confirm isolated database ownership and an idle importer before rerunning the [write checks](../api/08-data.md#reproduce-phase-5). |
| S1 | **Local review only.** Checked release paths, relative links, pins, browser bundles, test output and screenshot samples. The [enrollment test](browser-enrollment.md) inspected browser traffic, logs and storage for known test secrets. Independent review and hosted log inspection remain open. |

## Threat review

- **Authorization and substitution.** The wallet and registry checks pin the testnet, signer, deployed code and challenge. Reject mismatches. A compromised client or existing account takeover can still mislead the owner. Confirm the full fingerprint independently before approval.
- **Replay and operator discretion.** A proof is scoped to the registry and revision. The separate claim binds the payout destination. The vault enforces single use and a strict cutoff. Its operator still controls when to trigger the simulated incident.
- **Secrets and loss.** Keep signing on localhost. The binding, public key and proof are observable. A lost sealed key has no replacement path. A simulated wallet cannot validate extension prompts or password-manager behavior. Complete an installed-wallet walkthrough and independent review before expanding signing.
- **Availability and disclosure.** Direct reads outrank stale history. Testnet resets, expired storage and index gaps can invalidate live demonstrations. Continue to label historical receipts and synthetic examples. Never infer a missing enrollment from an RPC failure.
- **Release hygiene.** Run `node scripts/release-check.mjs` from a built Git checkout. It checks tracked and nonignored candidate files, Markdown targets, selected credential patterns, client JavaScript and deployment pins. This is a heuristic check. It cannot certify binary assets, remote logs, Git history or arbitrary secret formats. The older design images in `docs/assets` are historical. Current browser captures are generated locally as described in the [web walkthrough](web-review.md#local-screenshots).

## Next decision

Review the [threat model](../security/09-security.md) and close outstanding gates before preview approval. Do not treat a local review as permission to enable hosted signing. Phase 9 currently calls for hosted wallet verification, which conflicts with the local-only restriction until that review and an approved change are complete.
