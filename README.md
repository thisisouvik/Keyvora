# Keyvora

**Can a vault tell whether a user proved control of a key before an incident?** Keyvora lets wallet developers and reviewers test that policy on Stellar testnet. An account binds a fingerprint and proves control of an ML-DSA-65 key. A separate vault checks when the registry sealed that proof and requires a fresh signature for the payout destination.

The incident is simulated. The operator freezes a cutoff on testnet. Only the drill vault's deposits are in scope. Keyvora cannot restore a Stellar account, protect other balances or replace a lost sealed key. Use disposable test accounts only.

## Try the three outcomes

Use Git, Node.js 24.19.0 and npm 11.17.0. Run from the repository root. On Windows, use `npm.cmd` if PowerShell blocks npm scripts.

```sh
npm ci
npm run dev
```

Open [Keyvora locally](http://localhost:3000), choose **Recovery drill** and open each receipt. The [recorded testnet run](evidence/phase4/drill.json) needs no wallet, funding, database or environment file. The slider is a synthetic timing example. It cannot pay out funds.

| Account | Seal ledger | Result at cutoff 6,417,679 |
|---|---:|---|
| Early | 6,417,675 | Paid 1 test XLM at ledger 6,417,683 |
| Missing | None | Simulation rejected with `NoSeal` |
| Late | 6,417,681 | Simulation rejected with `TooLate` |

The vault moved from 3 to 2 test XLM and the destination from 30 to 31. Neither denial moved funds or produced a transaction hash. A seal exactly at the cutoff also fails. Inspect the [cutoff transaction](https://stellar.expert/explorer/testnet/tx/b30cdbfe003f6236bb5615a0e3c89cda402cb189caef6e881319cf646a8c1fb1) and [successful claim](https://stellar.expert/explorer/testnet/tx/5b308534513089766b3d4f226e46459825f7185378e29eb4ac970211f26b9b91).

For a current read, choose **Check account** and enter the early account below. The live result comes from Stellar RPC. Optional indexed history can lag behind. A current seal alone does not establish payout eligibility.

```sh
npm run cli -- status GAMZGOW7IHNFFJQHNWVRCP6LIUAR2IRVX6S3BEGQSFH322MCIP2WDIXO
```

## How the pieces fit

```mermaid
flowchart LR
  Wallet[Local wallet and browser] -->|authorize and prove| Registry[Stellar registry]
  CLI[Local CLI] --> Registry
  CLI -->|deposit and claim| Vault[Drill vault]
  Vault -->|read seal| Registry
  Vault -->|pay test XLM| Destination
  Viewer[Next.js viewer] -->|direct read via RPC| Registry
  Registry -->|public events| Importer[Local importer]
  Vault -->|public events| Importer
  Importer --> Neon[(Optional Neon history)]
  Viewer -->|server reader| Neon
```

| Stellar testnet deployment | Contract ID |
|---|---|
| [Registry](evidence/phase3/deployment.json) | `CC3WX3SUCBHYUHPCSDQR7Z264ZXLQ7IDPJHYPNMIL7UBNQ66W57JHIJY` |
| [Drill vault](evidence/phase4/README.md) | `CD3HMCHKC4QOL5ROYYDUXLE45UNYCK766CHTWGVSJA3ZFZDGLQU5JNPG` |
| Native test XLM | `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC` |

## Optional live rehearsals

**Browser.** On localhost, choose **Enroll a key** and connect a disposable, funded Varial testnet account. Save the encrypted backup and password separately. Reconnect in a fresh session, restore the file and compare the fingerprint. Approve binding, check the loss warning and approve sealing. Open the receipt and compare with the CLI. The [wallet walkthrough](docs/engineering/browser-enrollment.md) distinguishes automated extension simulation from the outstanding installed-wallet review. Hosted signing stays disabled.

**CLI fallback.** Set `KEYVORA_PASSWORD` privately in your shell to a unique passphrase of at least 16 characters. The CLI reads the shell environment. Use an unused profile name. These commands create an encrypted profile in `.keyvora/`, fund a new test account through Friendbot and submit two testnet transactions.

```sh
npm run cli -- keygen judge
npm run cli -- fund judge
npm run cli -- bind judge
npm run cli -- activate judge
```

Run the status command above with the public address printed by key generation. If binding succeeded and activation was interrupted, verify the pending fingerprint before resuming activation. Never paste a private key into the site.

**Fresh vault.** Install Rust 1.94.0 with the pinned `wasm32v1-none` target and Stellar CLI 30.1.0 on PATH. Run `stellar contract build --package keyvora-drill` then `npm run drill`. This deploys a new testnet vault against the pinned registry, funds disposable accounts and repeats the scenarios using native test XLM. No issuer or trustline is needed. Run `node scripts/verify-drill.mjs PATH_TO_REPORT --live` with the printed JSON path. The viewer continues to show the original run.

## Verification

```sh
npm run lint
npm run typecheck
npm test
npm run build
node scripts/smoke.mjs
node scripts/verify-phase2.mjs
node scripts/verify-drill.mjs
node scripts/release-check.mjs
```

Run the release check in a Git checkout after building. For contracts use `cargo test --locked`. With Chrome installed, run `npm run test:ui`. Add `-- --live` for direct reads. Use `npm run test:enroll` for the simulated wallet and read-only testnet checks. See the [release report](docs/engineering/release-review.md) for additional checks, evidence and remaining gaps.

## Optional history and hosting

Follow [Neon setup](docs/api/08-data.md#reproduce-phase-5) on an isolated database. Copy [.env.example](.env.example) to `.env.local` at the root. Configure direct `MIGRATION_DATABASE_URL` and `IMPORT_DATABASE_URL` locally. Give only the pooled reader `DATABASE_URL` to `apps/web/.env.local`. Run `npm run db:migrate`, then repeat `npm run db:import` until both streams catch up. Restart the web server. Check `/api/v1/health` before relying on history.

The Cloudflare Workers preview runs the Next.js app through OpenNext. It uses the optional Neon reader for indexed history and retains direct Stellar testnet reads. See the [Cloudflare build, deployment and rollback guide](docs/operations/cloudflare.md).

## Troubleshooting

- **No history or degraded coverage.** Check the reader role and import checkpoint. Use the direct read for current enrollment. A gap requires trusted backfill.
- **RPC unavailable or a deployment mismatch.** Stop writes, check the testnet and contract pins and use the recorded receipts. A testnet reset may invalidate old live lookups.
- **No wallet or rejected approval.** Check the testnet account and use the CLI fallback. Never retry an uncertain transaction before checking its status.
- **Build cannot find assets.** Install at the workspace root and retain `docs/assets`, `packages/sdk` and the public evidence files.

[Design](docs/design/design.md) · [Threat model](docs/security/09-security.md) · [Contract rules](docs/architecture/07-contracts.md)

[Documentation](docs/README.md) · [Developer quickstart](docs/api/quickstart.md) · [Product and pilot](docs/product/business-model.md) · [Phase reviews](docs/plan/14-phase-reviews.md)
