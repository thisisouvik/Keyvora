# Keyvora · Phase 2 testnet evidence

**Ten separate classic accounts completed enrollment.** Every TypeScript challenge matched the Soroban contract's 188-byte response before signing. The registry verified an ML-DSA-65 proof for each account and returned the correct key commitment, revision and seal ledger on readback.

[Deployment receipt](deployment.json) · [Public test vector](vector.json) · [Live limit snapshots](limits.json) · [First activation](https://stellar.expert/explorer/testnet/tx/15fab682d18d684be8bc10c4a4060cc73ed11026aa4ebe6cf9fe25569cd22d58)

| Deployment | Value |
|---|---|
| Network | Stellar testnet, Protocol 30 |
| Contract | `CCNWJT4X7E4BHZQHP645GKBUXDFXMI2VY7HNRLC5CBFMWFPHHXZPELBL` |
| Artifact SHA-256 | `638fe9c4cc517982c33ab77fdf2d8d158d7eadc8fbb56344f06ab4fd0f921ff8` |
| Upload and deployment ledgers | 6,414,374 and 6,414,376 |
| Libraries | Soroban SDK 30.0.0, Stellar JS SDK 17.5.0, @noble/post-quantum 0.8.1 |
| Signing inputs | SHA-256 public key commitment, context `keyvora:v1`, raw key 1,952 bytes, raw signature 3,309 bytes |

## Cost and confirmation

All fees below are stroops. The minimum resource fee comes from simulation. Charged totals include the inclusion fee. Times measure submission through local RPC confirmation, including polling and network delays. The first run was sequential. The following nine used three groups of three accounts.

| Receipt | Seal ledger | Bind charged | Activation minimum resource fee | Activation charged | Activation seconds |
|---|---:|---:|---:|---:|---:|
| [1](run-1.json) | 6414397 | 20,264,327 | 51,695 | 42,452 | 13.771 |
| [2](run-2.json) | 6414401 | 138,058 | 51,696 | 42,452 | 8.119 |
| [3](run-3.json) | 6414401 | 138,058 | 51,696 | 42,452 | 8.458 |
| [4](run-4.json) | 6414401 | 138,058 | 51,696 | 42,452 | 9.253 |
| [5](run-5.json) | 6414405 | 138,058 | 51,696 | 42,452 | 8.655 |
| [6](run-6.json) | 6414404 | 138,058 | 51,696 | 42,452 | 7.520 |
| [7](run-7.json) | 6414403 | 138,058 | 51,696 | 42,452 | 3.582 |
| [8](run-8.json) | 6414408 | 138,058 | 51,696 | 42,452 | 3.882 |
| [9](run-9.json) | 6414408 | 138,058 | 51,696 | 42,452 | 3.788 |
| [10](run-10.json) | 6414409 | 138,058 | 51,696 | 42,452 | 7.582 |

Median activation confirmation was 7.851 seconds rounded to milliseconds. The first bind included 20,259,206 stroops of rent, compared with 132,938 thereafter. The registry extends the instance lifetime on writes. That behavior is consistent with the initial rent spike. Combined bind and activation fees were 2.0306779 test XLM on the first enrollment and 0.0180510 test XLM on each subsequent enrollment. Deployment and account setup are excluded.

## Maximum observed resource usage

The RPC reported the same limits at ledgers 6,414,391 and 6,414,409. Measurements come from transaction diagnostics, signed envelopes and the simulation resource declarations. Headroom is one minus usage divided by the corresponding transaction limit.

| Metric | Bind | Activation | Live limit | Activation headroom |
|---|---:|---:|---:|---:|
| CPU instructions used | 653,672 | 3,543,369 | 400,000,000 | 99.11% |
| Instructions declared | 707,784 | 3,693,555 | 400,000,000 | 99.08% |
| Memory bytes | 1,242,685 | 1,319,273 | 41,943,040 | 96.85% |
| Signed envelope bytes | 656 | 5,756 | 132,096 | 95.64% |
| Disk read bytes | 0 | 0 | 200,000 | 100% |
| Write bytes | 316 | 376 | 132,096 | 99.72% |

The measured dimensions cleared the 20% headroom target. Each account used a new storage key. The network reported three entries read and zero disk-read bytes per invocation. Archived storage restoration and cold disk access remain unmeasured. Phase 3 covers storage restoration. The recorded validator timing field can vary by RPC backend.

## Rejection checks

Before the first activation, the test runner simulated six variants against the pending record. Each changed one element of the proof or signed input. The signature, context, network, owner, contract and nonce variants all returned `Error(Crypto, InvalidInput)`. A direct read confirmed Pending. The subsequent valid submission sealed the record. The rejection cases have simulation ledgers in the vector file. Only successful submissions produced transaction hashes.

## Reproduction

From the project root with the locked dependencies installed, run `npm.cmd test` for the client encoding, signature, mutation and independent Node/OpenSSL verification tests. Run `node scripts/verify-phase2.mjs` for the saved receipt checks. Add `--live` to compare the deployed Wasm and all 20 enrollment transactions with RPC while the provider retains the data. Testnet resets and retention limits can make historical lookups unavailable.

A fresh benchmark uses the same Phase 1 Wasm and a new output directory. These commands create new testnet transactions. Accounts and signing keys are disposable and generated locally. Keep the original evidence directory for offline tests.

```powershell
node scripts/deploy-verifier.mjs .tools/repeat-phase2
node scripts/phase2.mjs .tools/repeat-phase2
node scripts/verify-phase2.mjs .tools/repeat-phase2 --live
```

The runner saves each completed enrollment. Repeating the benchmark command resumes missing runs with fresh disposable keys and accounts. An interrupted run can leave a prior testnet record without a local receipt.
