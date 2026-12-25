# 09 · Threat model and limitations

[Review index](../README.md) / Security review draft

**Trust boundary** · Assume Stellar processes authorized transactions and the selected cryptographic libraries behave as specified. The simulated incident is a policy switch. The prototype neither creates forged signatures nor predicts when an actual incident might occur.

## Assets and actors

Protect local signing material, the integrity of enrollment history, the vault balance and the user's understanding of what is being signed. Treat relayers, web input, cached records and arbitrary RPC responses as untrusted. Restrict the drill operator to triggering one simulated incident.

| Failure or abuse | Proposed control | Residual risk |
|---|---|---|
| Account compromised before enrollment | Require Stellar authorization and show the full commitment | A party already controlling the account can register its own key. A seal cannot settle prior ownership. |
| Key substitution in a compromised client | Reconstruct the challenge locally and compare fingerprints on a trusted surface | An entirely compromised endpoint may control both displays |
| Stale enrollment proof | Bind network, registry, owner, hash and revision | Incorrect serialization can break interoperability |
| Reuse of a claim or changed payout | Separate context, destination-bound signature and atomic single-use settlement | Contract defects still require review |
| Operator chooses convenient history | Fix the cutoff to the current ledger once | Operator can trigger too early or too late |
| Secret disclosure through browser, logs or backup | Disposable local keys, no telemetry on signing paths, no plaintext secret persistence | Device malware, screenshots and user mishandling remain possible |
| Key loss or compromise after sealing | Explain finality before binding. Rehearse a fresh proof before use. | No rotation or rescue path in v1 |
| Archive, RPC outage or stale cache | Track lifetimes and coverage. Require fresh on-chain checks for payout. | Service may be unavailable until restoration |
| False assurance from a proof page | Display deployment, evidence time and narrow meaning | Users can still misunderstand the protection boundary |

## Key handling policy

Generate test credentials locally with established libraries and secure system randomness. Never ask users to paste a Stellar secret into the website. Never place a post-quantum private key in Neon, build variables, analytics, URLs or support tickets. A public transaction may reveal the activation public key and signature even though the stored record retains only a hash.

Use disposable local credentials for the CLI rehearsal. A persistent browser enrollment flow requires separate review of encrypted backup, restore testing, failure recovery and device compatibility. Without those safeguards, keep the browser read-only.

## Incident response

For an incorrect seal, unexpected transfer, leaked credential or mismatched deployment, pause the affected UI and importer. Preserve public transaction references and version information. Remove affected credentials from use, rotate service secrets, publish an accurate limitation and reproduce the failure on disposable accounts. An immutable deployment cannot be patched by rolling back Vercel. Mark it deprecated and require explicit migration.

## Mainnet exclusion

No production launch until independent contract and client review, key lifecycle policy, monitoring, restoration drills, user disclosure and ownership of incident response are established. Any mainnet proposal requires its own approval. This document is a design review, not an audit.
