# 04 · Prototype requirements

[Review index](../README.md) / Release scope

**Release boundary** · One Stellar testnet deployment, one algorithm, disposable accounts and one independently deployed vault consuming the registry. A static web walkthrough can explain the proof. The primary reproducible path is the CLI.

## P0 · Required for a complete testnet demonstration

| ID | Requirement | Acceptance evidence |
|---|---|---|
| R1 | A classic account authorizes a pending commitment | Confirmed transaction and rejection of an unauthorized attempt |
| R2 | Replace a pending commitment and invalidate the earlier challenge | Incremented revision and rejected old proof, including same-key replacement |
| R3 | Verify ML-DSA-65 proof of possession before sealing | Successful testnet transaction plus rejected modified proof |
| R4 | Preserve a sealed record and expose its history | Readable ledger, time, commitment and events. No owner-only replacement or registry admin override |
| R5 | Maintain persistent records and contract lifetime | Demonstrated permissionless renewal and documented archival recovery |
| D1 | A separate vault holds a clearly identified test asset | Balance deltas, successful ordinary withdrawal before cutoff and rejection afterward |
| D2 | Freeze one cutoff once per drill | Only designated operator succeeds. Repeat attempts and retroactive selection fail |
| D3 | Require a pre-cutoff seal and fresh destination-specific proof | Early owner succeeds once. Missing and late records fail. Denials leave balances unchanged |
| C1 | Provide an end-to-end CLI rehearsal | Fresh disposable accounts, transaction receipts and rerun instructions |
| C2 | Provide a minimal web evidence viewer | Three scenarios, provenance, network, cutoff, outcome and links to confirmed evidence |
| S1 | Explain boundaries and reproduce results | Threat model, test summary, known limitations and setup instructions reviewed independently |

## P1 · Add only after the core path works

- **Wallet flow** — connect one supported testnet wallet, validate network, back up a disposable key locally, sign and confirm. Stop if a secure local key workflow cannot be demonstrated.
- **Readiness lookup** — accept a checksummed classic address. Display actual registration status and freshness. Avoid an invented numerical safety score.
- **Reusable SDK** — extract the tested operations and provide a small independent consumer example.
- **Neon history** — enable event search, pagination and evidence pages using the read model in [08](../api/08-data.md).

## P2 · Separate design review

Rotation, lost-key override, multiple algorithms, ML-KEM commitments, batching, sponsored fees, production indexing, institutional onboarding and mainnet custody require new scope. Avoid promising timeless recovery when a key can be lost or compromised.

## Changes from the December 23 PRD

| Original tension | Proposed resolution |
|---|---|
| Unregistered funds are described as stolen while post-cutoff withdrawals are disabled | Deny the claim and leave funds locked in the test drill. A separate illustrative baseline can explain the risk. |
| Operator supplies a historical cutoff | Fix the current ledger at declaration to prevent choosing a convenient past time |
| Multiple algorithms and optional encryption metadata | Version one accepts only ML-DSA-65 and a signing-key commitment |
| USDC availability assumed | Verify the exact test issuer and asset contract first. Label any substitute test token by its real identity. |
| Mainnet in the first grant sprint | Prioritize an external testnet pilot and independent review |

A fixture-only walkthrough is a design preview. It cannot be counted as meeting R1–D3. See [release tests](../engineering/10-verification.md).
