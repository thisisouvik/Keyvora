# Keyvora · Recovery drill

The operator froze the test vault at ledger **6,417,679**. One of three owners had already sealed a key. The vault verified that owner's fresh ML-DSA-65 claim using the Phase 3 registry. The operator submitted the claim and paid the network fee. The signed destination received exactly 1 test XLM.

[Public receipts and balances](drill.json) · [Cutoff transaction](https://stellar.expert/explorer/testnet/tx/b30cdbfe003f6236bb5615a0e3c89cda402cb189caef6e881319cf646a8c1fb1) · [Claim transaction](https://stellar.expert/explorer/testnet/tx/5b308534513089766b3d4f226e46459825f7185378e29eb4ac970211f26b9b91)

| Deposit ID | Enrollment | Decision | Payout |
|---|---|---|---:|
| 4 | Sealed at 6,417,675 | Confirmed at 6,417,683 | 1 test XLM |
| 2 | Missing | Simulation rejected with NoSeal | 0 |
| 3 | Sealed at 6,417,681 | Simulation rejected with TooLate | 0 |

| Measurement | Vault | Destination |
|---|---:|---:|
| Before recovery | 3 | 30 |
| After denied simulations | 3 | 30 |
| After confirmed claim | 2 | 31 |
| After replay simulation | 2 | 31 |

All balances are native testnet XLM. The two denied deposits remain locked under this policy. A separate pre-cutoff deposit (ID 1) returned 10,000,000 stroops to the owner, whose balance rose by 9,987,901 after a 12,099-stroop fee. The recovery transaction cost the operator 24,975 stroops.

## Deployment

| Item | Value |
|---|---|
| Drill contract | `CD3HMCHKC4QOL5ROYYDUXLE45UNYCK766CHTWGVSJA3ZFZDGLQU5JNPG` |
| Deployment ledger | 6,417,671 |
| Wasm SHA-256 | `b8ffd0cba70c43a3303127fdadfce6d45351b03ddf7ca8c8fc46d6d535d649dd` |
| Registry | `CC3WX3SUCBHYUHPCSDQR7Z264ZXLQ7IDPJHYPNMIL7UBNQ66W57JHIJY` |
| Native Stellar Asset Contract | `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC` |

The incident is simulated. The deploy, deposits, cutoff, registry reads and successful transfers used Stellar testnet. Test XLM supports repeatable Friendbot funding. The runner verifies the registry and asset before depositing. The contract restricts initialization to the testnet passphrase hash.

## Reproduction

From the project root after Phase 1 setup, run these commands in PowerShell.

```powershell
cargo test --workspace --locked
node scripts/verify-drill.mjs
node scripts/verify-drill.mjs --live
```

The offline check reads the saved report. Live mode also compares deployed code hashes and all seven vault events to the public RPC while its history remains available. The Rust host tests cover the exact cutoff ledger, pending status and rollback after a controlled transfer failure. The retry reuses the same signed claim after restoring liquidity.

For a new rehearsal, build the pinned Wasm and run the CLI. Each invocation creates disposable accounts, deploys a fresh contract and saves the report under the printed `.keyvora/drill-*.json` path.

```powershell
.\.tools\stellar.exe contract build --package keyvora-drill
npm.cmd run drill
```

Pass the printed JSON path before `--live` to verify that run. A fresh rehearsal requires network access, Friendbot and the deployed Phase 3 registry. Signing keys exist only during the process.

## Rehearsal history

In an earlier disposable instance two concurrent deposits simulated the same next ID. The second transaction failed when the host tried to write outside its declared ledger footprint. The CLI now confirms each deposit before simulating the next one. Independent clients sharing a vault instance can encounter the same contention and should reconcile transaction status before resimulating. The earlier instance was abandoned with disposable test funds. The receipts above cover the successful rerun.
