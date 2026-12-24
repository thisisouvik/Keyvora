# Keyvora · Registry and CLI review

Stellar testnet · Protocol 30 · [Deployment manifest](deployment.json)

| Identifier | Value |
|---|---|
| Registry | `CC3WX3SUCBHYUHPCSDQR7Z264ZXLQ7IDPJHYPNMIL7UBNQ66W57JHIJY` |
| Deployment ledger | 6,416,401 |
| Wasm SHA-256 | `1674ac871377cd489075cf95fbace293ae8a668c9e68549650c07bcd8f12572d` |
| Artifact size | 6,512 bytes |
| Methods | bind, challenge, activate, get, bump |

This instance uses the Phase 2 proof format. Explicit renewal now extends eligible storage immediately. Routine writes renew below half the target lifetime. The target is the lesser of 518,400 ledgers and the current network maximum.

## Confirmed lifecycle

The [public testnet receipts](lifecycle.json) include the event IDs and matching record returned by each independent lookup. The registry accepted five transactions for account `GAFGILURFATB45YQNU4RCDHJH4QHAIYERLQB3AYYNZRW26WKJVEJRC4M`.

| Action | Ledger | Revision | Result | Fee in stroops |
|---|---:|---:|---|---:|
| Bind | 6417560 | 1 | Pending | 138058 |
| Replace with same key | 6417562 | 2 | Prior proof rejected | 5132 |
| Replace with different key | 6417565 | 3 | Old key rejected | 5132 |
| Resume and activate | 6417568 | 3 | Sealed | 42452 |
| Sponsor renewal | 6417570 | 3 | Live-until advanced from 6935960 to 6935970 | 7234 |

Six negative simulations covered a missing record, unauthorized owner, stale proof, mismatched key, duplicate activation and owner-authorized overwrite of a sealed record. Each failed with the expected host or contract error. The final lookup matched the seal exactly.

## Run the CLI

From the workspace root use Node 24.19 and the installed dependencies. Use disposable accounts. Each profile contains a Stellar signing seed and an ML-DSA-65 seed encrypted together using scrypt and AES-256-GCM. Use a unique local passphrase with at least 16 characters. The profile name participates in authentication. Keep the profile file and passphrase available across sessions.

```powershell
$env:KEYVORA_PASSWORD = [System.Net.NetworkCredential]::new('', (Read-Host 'Local profile password' -AsSecureString)).Password
node apps/cli/src/index.ts keygen alice
node apps/cli/src/index.ts fund alice
node apps/cli/src/index.ts bind alice
```

Copy the public address printed by keygen. A public lookup works without a password or funded reader. In a later session, set the same password before activating the pending record.

```powershell
node apps/cli/src/index.ts status <G_ADDRESS>
node apps/cli/src/index.ts activate alice
node apps/cli/src/index.ts bump alice
Remove-Item Env:KEYVORA_PASSWORD
```

To replace a pending commitment, create a second profile and run `bind alice --replace --key second`, then `activate alice --key second` with the same CLI prefix. Each replacement advances the nonce, even when reusing a key. Sealing is final. A sponsor can run `bump sponsor <G_ADDRESS>` with its own funded account.

Confirmed transaction receipts are stored under the ignored `.keyvora/` directory. The CLI prints the hash before submission. On a timeout, inspect the hash and public status before retrying. After a successful operation, read back the record. The CLI checks the event owner, kind, deployment, transaction hash, ledger and record on bind and activation.

## Storage recovery

A successful void get means missing. RPC failures, malformed output and requests for a separate restoration surface as errors. A simulated read alone cannot persist a recovery. For an expired persistent record on a network supporting automatic restoration, submit a funded bump with a current simulation, then verify the original seal and refreshed live-until ledger. If a provider requests a separate restore, use a supported Stellar restoration client for the indicated footprint and resimulate. The CLI stops on that response.

The Rust host test advances the ledger beyond the sealed entry's measured lifetime. It reads the restored record, verifies the configured 127 remaining ledgers, renews it again and checks that owner-only rebinding still fails. Public testnet expiry would require waiting through the storage lifetime. The live test instead measures a sponsor's early renewal.

## Reproduce checks

- `cargo test --locked` exercises authorization, scoped proofs, replay rejection, expiry, restoration and renewal.
- `npm.cmd test` exercises encoding, key handling, deployment pins and lookup failure states.
- `node scripts/phase3.mjs` creates new disposable profiles, funds them, executes the live CLI lifecycle and saves a new report under `.keyvora/*-lifecycle.json`. It requires testnet access. The random profile password exists for the duration of this run.
