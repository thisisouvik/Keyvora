# 10 · Verification and acceptance

[Review index](../README.md) / Planned tests

**Status** · See the [Phase 8 report](release-review.md) for observed results, earlier evidence and unresolved checks. Release acceptance remains open.

## First technical gate

Verify one ML-DSA-65 enrollment on the intended test network before building the rest of the interface. Confirm SDK and CLI compatibility, exact key encoding, signature context and transaction resource consumption. Preserve one redacted public fixture so a second implementation can reproduce the result.

Record the network, ledger, SDK versions, artifact digest, payload bytes, simulated and actual fees, CPU, memory, read and write sizes, transaction size and confirmation latency. Mark unavailable metrics explicitly. Use the network limits at measurement time. Aim for at least 20% resource headroom across ten runs, including cold storage access. This is an engineering target, not an observed benchmark.

If the gate fails, isolate tooling, serialization and resource problems separately. A change to ML-DSA-44 or a different verification strategy requires a revised design decision. Never substitute an off-chain boolean for a successful on-chain proof.

## Acceptance matrix

| ID | Level | Exercise | Expected result |
|---|---|---|---|
| R1 | Contract | Missing authorization, wrong owner, contract address | No record created |
| R2 | Contract | Replace pending record twice, including same key | Revision advances. Previous proof fails. |
| R3 | Interoperability | Valid vector, changed message, context, network, contract, account, key and signature | Only matching proof seals. All failures preserve pending state. |
| R4 | Contract | Activate twice, attempt owner-only overwrite, inspect successful events | One immutable seal and correct timestamps |
| R5 | Storage | Stranger renews lifetime, archive and restore record | Evidence survives. Read failure is distinguishable from absence. |
| D1 | Integration | Deposit, early withdrawal, second withdrawal, invalid asset, zero amount | Exact balance changes only once |
| D2 | Integration | Unauthorized declaration, duplicate cutoff, post-cutoff ordinary withdrawal | All three fail |
| D3 | Integration | Earlier, equal, later, pending and absent records | Earlier valid claim alone succeeds |
| D3 | Integration | Changed destination, reused proof, insufficient asset trust or failed transfer | No double payout. Failed transfer leaves claim usable. |
| C1 | Reproduction | Independent clean machine with test credentials | Reviewer can repeat the documented sequence |
| C2 | Browser | Narrow screen, keyboard, stale data, unavailable RPC, recorded fixture | All outcomes and evidence sources remain legible |
| P1 | Data | Same page twice, reordered events, concurrent importer, missing interval | No duplicate counts, regression or hidden gap |
| S1 | Release | Inspect client bundle, logs, screenshots and repository | No credentials, private material or unsupported claims |

## Evidence packet

For each run capture a commit identifier, network, contract IDs, test asset identity, relevant ledgers, expected result, observed result and public receipt or sanitized failure output. Failed simulations may have no transaction hash. Record that fact. Include the exact before and after balance for each vault.

## Release rule

A complete prototype requires all [P0 requirements](../product/04-requirements.md) to pass, a reproducible judge path and no unresolved issue permitting unauthorized state or payout. If scope slips, label what works and remove unsupported claims. The first externally operated integration is a pilot milestone, separate from a successful internal demo.
