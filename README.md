<p align="center">
  <img src="apps/web/public/keyvora.svg" width="88" height="88" alt="Keyvora logo">
</p>

<h1 align="center">Keyvora</h1>

<p align="center"><strong>Prove control of a key before a freeze. Test a payout afterward.</strong></p>

<p align="center">
  <a href="https://keyvora-preview.souvikmandals10.workers.dev"><img src="https://img.shields.io/badge/Live_preview-Stellar_testnet-ffda32?style=for-the-badge&amp;logo=cloudflare&amp;logoColor=111111" alt="Open the live Stellar testnet deployment"></a>
  <!-- Wrap the demo video badge in a link when the video is published. -->
  <img src="https://img.shields.io/badge/Demo_video-Coming_soon-404040?style=for-the-badge&amp;logo=youtube&amp;logoColor=white" alt="Demo video coming soon">
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Stellar%20%2F%20Soroban-24292f?style=flat-square&amp;logo=stellar&amp;logoColor=white" alt="Stellar and Soroban">
  <img src="https://img.shields.io/badge/Rust-24292f?style=flat-square&amp;logo=rust&amp;logoColor=white" alt="Rust">
  <img src="https://img.shields.io/badge/Next.js-24292f?style=flat-square&amp;logo=nextdotjs&amp;logoColor=white" alt="Next.js">
  <img src="https://img.shields.io/badge/TypeScript-24292f?style=flat-square&amp;logo=typescript&amp;logoColor=5ea7ff" alt="TypeScript">
  <img src="https://img.shields.io/badge/Neon_Postgres-24292f?style=flat-square&amp;logo=postgresql&amp;logoColor=62e4a3" alt="Neon Postgres">
  <img src="https://img.shields.io/badge/Drizzle-24292f?style=flat-square&amp;logo=drizzle&amp;logoColor=d5f254" alt="Drizzle ORM">
  <img src="https://img.shields.io/badge/Cloudflare_Workers-24292f?style=flat-square&amp;logo=cloudflare&amp;logoColor=ffad5c" alt="Cloudflare Workers">
  <img src="https://img.shields.io/badge/Docker-24292f?style=flat-square&amp;logo=docker&amp;logoColor=69b8ff" alt="Docker">
  <img src="https://img.shields.io/badge/GitHub_Actions-24292f?style=flat-square&amp;logo=githubactions&amp;logoColor=white" alt="GitHub Actions">
</p>

[Run a live drill](https://keyvora-preview.souvikmandals10.workers.dev/recovery-drill#live) · [Explore the contracts](contracts) · [Apache 2.0](LICENSE)

![Keyvora desktop home with an account search and a Stellar testnet indicator](docs/assets/keyvora-home.webp)

## The problem

After a suspected key compromise, an operator needs to distinguish a key a user controlled before the incident from one first presented afterward. A valid signature today only answers part of that question.

## How Keyvora solves it

The registry records **when** a Stellar account proved control of a specific ML-DSA-65 key. A separate Soroban vault requires a seal strictly earlier than its freeze ledger, then verifies a new proof bound to the claim and destination. An earlier receipt alone cannot move funds.

This separation lets a wallet, command-line tool or AI assistant inspect the same public evidence while each participating vault enforces its own rules. The demo covers deposits in the test vault only. Keyvora cannot recover an entire account, protect other balances or replace a lost sealed key.

| Home | Live Stellar verification | Interactive vault |
|:---:|:---:|:---:|
| ![Mobile account search](docs/assets/keyvora-mobile-home.webp) | ![Live registry receipt on a narrow screen](docs/assets/keyvora-mobile-receipt.webp) | ![Mobile drill with early, late and missing options](docs/assets/keyvora-mobile-drill.webp) |

## Features available today

| Area | What you can do |
|---|---|
| Account verification | Check a public Stellar account, distinguish missing, pending and sealed records, inspect the full fingerprint and copy a receipt link. |
| Enrollment | Generate a disposable profile, bind a key, replace a pending binding, activate the proof and extend storage with the CLI. Local Varial review adds encrypted backup and restore. Personal wallet signing remains disabled on the hosted site. |
| Local dashboard | Connect a testnet wallet or inspect a public account. View XLM balance, registry events, proof status and the history index. |
| Local recovery | Use a sealed Varial account to deposit 1 test XLM, freeze the vault and verify a claim with the encrypted backup. A second wallet can pay the claim fee. [Walkthrough and receipts](docs/engineering/manual-testing.md#phase-9e--recovery-vault) |
| Vault rehearsal | Deploy a disposable testnet vault in your browser, deposit 1 test XLM and test three timing choices. The CLI rehearsal also tests ordinary withdrawal, changed destinations and repeat claims. |
| Historical evidence | Browse recorded receipts and paginated Neon events with revision, timestamp, ledger, transaction and coverage indicators. |
| Developer integration | Install the [published SDK](https://www.npmjs.com/package/@keyvora/sdk) with TypeScript declarations, run the [vault review example](examples/vault-review/README.md), call the [HTTP read API](docs/api/08-data.md) or connect the read-only MCP tools `inspect_account`, `compare_seal` and `inspect_vault`. |
| Operations | Check up to 20 public accounts against a cutoff, compare the hosted registry with direct RPC and monitor index lag. Run the importer separately. |
| Accessibility | Use keyboard navigation, pause the animation, follow deep links, review narrow-screen receipts and honor reduced-motion preferences. |

## Try it in your browser

[Developer kit and MCP](docs/api/developer-kit.md) · [Manual acceptance guide](docs/engineering/manual-testing.md)

On **Recovery drill**, choose **Try your own freeze**. Each run creates disposable Stellar testnet accounts and deploys a new vault. Pick a seal before or after the freeze, or skip it. Only the early path submits a claim. The other two paths check real contract denials in simulation. Keep the tab open until the result appears. Personal wallet enrollment remains local pending review.

### User flow

```mermaid
flowchart LR
  Start[Start a disposable drill] --> Deposit[Deposit 1 test XLM]
  Deposit --> Early[Seal then freeze]
  Deposit --> Late[Freeze then seal]
  Deposit --> Missing[Freeze without a seal]
  Early --> Proof[Sign for the destination]
  Proof --> Verify{Vault verifies proof}
  Verify -->|Valid| Paid[Pay once]
  Verify -->|Invalid| Denied[No payout]
  Missing --> Denied
  Late --> Denied
```

## Quickstart

With Docker, run `docker compose up --build --wait web` and open [localhost](http://127.0.0.1:3000). Stop it with `docker compose down`. For native development use the following steps.

## Try the three outcomes

For an independent SDK install, run the following in an npm project outside the checkout. The override patches the Stellar SDK dependency in the consuming project.

```sh
npm pkg set overrides.axios=1.23.0
npm install --ignore-scripts @keyvora/sdk@0.1.0
```

Use Git, Node.js 24.19.0 and npm 11.17.0. Run from the repository root. On Windows, use `npm.cmd` if PowerShell blocks npm scripts.

```sh
npm ci
npm run dev
```

Open [Keyvora locally](http://localhost:3000), choose **Recovery drill** and open each receipt. The [recorded testnet run](evidence/phase4/drill.json) needs no wallet, funding, database or environment file. Choose **Try your own freeze** to run fresh transactions on Stellar testnet.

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

## Why Stellar

Soroban gives both contracts the same ledger ordering, so the vault can compare a seal to an incident without trusting a browser clock. Stellar's ML-DSA verification checks possession on-chain. The native asset contract settles the test XLM transfer, and RPC lets an independent reader verify deployment identity and simulate denials. The optional database can be offline while registry verification continues.

### Testnet proof

| Evidence | What to verify |
|---|---|
| [Registry deployment](https://stellar.expert/explorer/testnet/tx/7a41bb87b1f51edf7ab9c89960ddc7e9575e5a738fa4160e4749f759354a87f5) | Match the contract and Wasm against the [manifest](evidence/phase3/deployment.json). |
| [Reference vault deployment](https://stellar.expert/explorer/testnet/tx/9bd19c2cff2cabc531169cc61bdc4b80d22988cfc2c4da6bbff8befc30f78455) | Compare the vault with the [recorded drill](evidence/phase4/drill.json). |
| [Separate browser payout](https://stellar.expert/explorer/testnet/tx/9092c2e70668aa2a549da6547934ab430691e61d4f462471a9d5f6063a4fea09) | A fresh vault paid 1 test XLM after a seal at 6,473,287 and freeze at 6,473,288. |

These receipts describe historical runs. Testnet resets, archival and RPC retention can change what is available to inspect.

## System architecture

```mermaid
flowchart LR
  Wallet[Local wallet and browser] -->|authorize and prove| Registry[Stellar registry]
  CLI[Local CLI] --> Registry
  Drill[Browser or CLI rehearsal] -->|deposit and claim| Vault[Drill vault]
  SDK[SDK, MCP and monitor] -->|read via RPC| Registry
  Vault -->|read seal| Registry
  Vault -->|pay test XLM| Destination
  Viewer[Next.js viewer] -->|direct read via RPC| Registry
  Registry -->|public events| Importer[Scheduled Cloudflare Worker]
  Vault -->|public events| Importer
  Importer --> Neon[(Optional Neon history)]
  Viewer -->|server reader| Neon
```

| Stellar testnet deployment | Contract ID |
|---|---|
| [Registry](evidence/phase3/deployment.json) | `CC3WX3SUCBHYUHPCSDQR7Z264ZXLQ7IDPJHYPNMIL7UBNQ66W57JHIJY` |
| [Drill vault](evidence/phase4/README.md) | `CD3HMCHKC4QOL5ROYYDUXLE45UNYCK766CHTWGVSJA3ZFZDGLQU5JNPG` |
| Native test XLM | `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC` |

## Stack and tradeoffs

| Component | Why it fits |
|---|---|
| Rust and Soroban | Enforce the cutoff, destination proof and one-time settlement in the vault. |
| TypeScript, Next.js and React | Share registry logic across a server-rendered site, browser enrollment, CLI and developer tools. |
| Stellar SDK and Noble post-quantum | Encode Stellar operations and create ML-DSA-65 proofs locally. |
| Neon Postgres | Serve paginated event history with separate reader and importer roles. |
| OpenNext and Cloudflare Workers | Host the Next.js preview and read routes while retaining the same local application. |
| Docker Compose and GitHub Actions | Reproduce isolated services and test releases against pinned contract artifacts. |

## Repository map

```text
Keyvora/
├── apps/
│   ├── web/          Next.js UI and read API
│   ├── cli/          Local enrollment profiles
│   ├── mcp/          Read-only tools over stdio
│   └── monitor/      Cutoff and service health checks
├── packages/sdk/     Shared TypeScript client
├── examples/         Standalone vault review application
├── contracts/
│   ├── registry/     Binding and seal records
│   └── drill/        Deposit, freeze and claim
├── db/               Migrations and event imports
├── scripts/          Rehearsals and verification
├── evidence/         Public historical receipts
├── docs/             Design, architecture, operations and product
├── .github/workflows/ CI, live acceptance and preview CD
├── Dockerfile
└── compose.yaml
```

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

Run the release check in a Git checkout after building. For contracts use `cargo test --locked`. With Chrome installed, run `npm run test:ui -- --live --real-only` for a browser walkthrough with direct reads. Use `npm run test:integration` for the SDK and MCP comparison. See the [release report](docs/engineering/release-review.md) for evidence and remaining gaps.

## Optional history and hosting

[CI and Docker operations](docs/operations/ci-and-docker.md) covers the three image targets, environment protection and release checks. Pull requests and pushes to main or review/phase-9g run separate workflows for the web and CLI, npm SDK, MCP and monitor, Drizzle migrations, Soroban contracts, and Docker. A manual release from main reruns all six checks before deploying the Cloudflare preview. Live browser acceptance is a separate read-only workflow.

Follow [Neon setup](docs/api/08-data.md#reproduce-phase-5) on an isolated database. Copy [.env.example](.env.example) to `.env.local` at the root. Configure direct `MIGRATION_DATABASE_URL` and `IMPORT_DATABASE_URL` locally for the same Neon endpoint and database as the pooled reader. Give only the pooled reader `DATABASE_URL` to `apps/web/.env.local`. Run `npm run db:migrate` to apply the Drizzle migrations, then repeat `npm run db:import` until both streams catch up. Restart the web server. Check `/api/v1/health` before relying on history.

The Cloudflare Workers preview runs the Next.js app through OpenNext. It reads current records directly from Stellar testnet. A separate Cloudflare Worker polls the registry and reference vault every three minutes. The website reads indexed events through the restricted Neon reader. Check [history coverage](https://keyvora-preview.souvikmandals10.workers.dev/api/v1/health) before relying on the index. See the [Cloudflare build, deployment and rollback guide](docs/operations/cloudflare.md).

## Troubleshooting

- **No history or degraded coverage.** Check the reader role and import checkpoint. Use the direct read for current enrollment. A gap requires trusted backfill.
- **RPC unavailable or a deployment mismatch.** Stop writes, check the testnet and contract pins and use the recorded receipts. A testnet reset may invalidate old live lookups.
- **No wallet or rejected approval.** Check the testnet account and use the CLI fallback. Never retry an uncertain transaction before checking its status.
- **Build cannot find assets.** Install at the workspace root and retain `docs/assets`, `packages/sdk` and the public evidence files.

[Design](docs/design/05-experience.md) · [Threat model](docs/security/09-security.md) · [Contract rules](docs/architecture/07-contracts.md)

[Documentation](docs/README.md) · [Developer quickstart](docs/api/quickstart.md) · [Release checks](docs/engineering/release-review.md)

## Future scope

These proposals depend on evidence from review and pilot use. They are outside the current testnet release.

| Priority | Planned work | How we will know it works |
|---|---|---|
| 1. Wallet safety | Complete the installed Varial review, independent key-handling review and remediation before enabling hosted enrollment. | A reviewer can reject, restore, bind and seal with a disposable account and verify the receipt independently. |
| 2. Reliable history | Add supervised ingestion, archive reconciliation, failure alerts and recovery procedures. | A missed interval is detected, backfilled and checked against the registry before coverage is marked complete. |
| 3. Developer releases | Maintain the published SDK, expand integration examples and evaluate MCP history and drill explanations. | An external team installs a pinned release and reproduces a policy check without our UI. |
| 4. Partner integrations | Pilot a wallet plugin and independent vault integration. Evaluate a browser extension with support teams. | A partner can identify an exception and independently verify the relevant proof. |
| 5. Managed operations | Test demand for scheduled reports, API quotas, alerts, team access and a paid rehearsal service. | A real buyer requests recurring checks and agrees to a measurable scope and price. |

Mainnet use would require a separate security review and release decision.

## Ownership and license

**Creator, project owner and maintainer** · [thisisouvik](https://github.com/thisisouvik)

Copyright © 2026 thisisouvik for the original Keyvora work. Distributed under the [Apache License 2.0](LICENSE). Third-party components and fonts retain their respective rights and licenses. See [NOTICE](NOTICE) and the [code of conduct](CODE_OF_CONDUCT.md).

## Thank you

Thank you to the Stellar community, the Soroban and SDK maintainers, and everyone who shares testnet tooling and documentation. Your work makes it possible to reproduce this experiment with public evidence.
