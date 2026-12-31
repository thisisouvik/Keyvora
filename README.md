<p align="center">
  <img src="apps/web/public/keyvora.svg" width="88" height="88" alt="Keyvora logo">
</p>

<h1 align="center">Keyvora</h1>

<p align="center"><strong>Recover a frozen vault deposit with a backup key sealed before the freeze.</strong></p>

<p align="center">
  <a href="https://keyvora-preview.souvikmandals10.workers.dev"><img src="https://img.shields.io/badge/Live_preview-Stellar_testnet-ffda32?style=for-the-badge&amp;logo=cloudflare&amp;logoColor=111111" alt="Open the live Stellar testnet deployment"></a>
  <a href="https://youtu.be/Iqd21uXSAc0"><img src="https://img.shields.io/badge/Watch_demo-1m_51s-ffda32?style=for-the-badge&amp;logo=youtube&amp;logoColor=111111" alt="Watch the YouTube demo"></a>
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

[Run a live drill](https://keyvora-preview.souvikmandals10.workers.dev/recovery-drill#live) · [Check the filmed payout](https://stellar.expert/explorer/testnet/tx/30ca7c8b06c0b8e8ec73c4e656ccc25845912984b7e0a3eb932b08c6621eb705) · [Developer guide](https://keyvora-preview.souvikmandals10.workers.dev/developers) · [Apache 2.0](LICENSE)

[![Watch the 1 minute 51 second Keyvora demo on YouTube. Two keys, one vault.](docs/assets/keyvora-demo.jpg)](https://youtu.be/Iqd21uXSAc0)

## Which key should a frozen vault trust?

Imagine Maya, a freelance designer saving for a laptop. Her savings app holds her deposit in a participating Stellar vault. After a suspected wallet compromise, the operator freezes withdrawals. A signature from the original wallet alone tells the operator little about who controls it now.

Maya prepared an encrypted backup and proved control of its key while her wallet was safe. After the freeze she restores the backup on her device, chooses a new funded address and signs a claim. The vault checks **when she sealed the key** and **whether she approved this exact payout**. Her deposit moves to the new address. A support agent can verify the transfer without handling her backup.

This is an example of a potential partner integration. Keyvora runs on **Stellar testnet**. Recovery covers deposits still held in participating vaults. It requires the matching backup and leaves the original wallet and its other balances alone.

## Follow the 1 test XLM in the video

The browser funded a disposable owner through Friendbot, created a separate recipient and deployed a vault. In this drill the owner also acted as the operator. Each ledger number below opens the corresponding Stellar Expert transaction.

| Ledger | Action | Where the deposit was |
|---|---|---|
| [6,542,743](https://stellar.expert/explorer/testnet/tx/adf2eda36e73ff6b7a55e12e5895c6b23cc4ebdc22bcfe244f89e2fbd724cde8) | Deposit | The owner transferred 1 test XLM into the vault. |
| [6,542,745](https://stellar.expert/explorer/testnet/tx/2280d0125d746937bc6a200afad08548f1ca98df1009585f8978df5d73f0d67a) | Seal | The registry recorded proof of key control. The vault held the deposit. |
| [6,542,746](https://stellar.expert/explorer/testnet/tx/d1725a4f5266ff2d173e7cfc2b0b177ad06899ab68a01c2e08504905ba513a03) | Freeze | The vault stopped ordinary withdrawals and fixed the cutoff. |
| [6,542,747](https://stellar.expert/explorer/testnet/tx/30ca7c8b06c0b8e8ec73c4e656ccc25845912984b7e0a3eb932b08c6621eb705) | Claim | The recipient gained 1 test XLM. The vault balance reached zero. |

[Owner](https://stellar.expert/explorer/testnet/account/GA6J7QBFHQV3K63DMVO5Z2NCZ3XJRRCUDKZQHLU5OPTKBXZGJ26VHLTO) → [Filmed vault](https://stellar.expert/explorer/testnet/contract/CBLXN6XKYY3ARNF4RY2CEVIVLRVWU6JHHNNLW6GKDIJM54RNQA22MGPV) → [Recipient](https://stellar.expert/explorer/testnet/account/GBR3FWJKOBCTLLLKNQ27BZANMRCUA377644Q2YSVUIEW7MXHINZ77WSL) · [Key registry](https://stellar.expert/explorer/testnet/contract/CC3WX3SUCBHYUHPCSDQR7Z264ZXLQ7IDPJHYPNMIL7UBNQ66W57JHIJY)

The [browser checks](apps/web/app/live-session.ts) compare the recipient’s balance before and after the claim, read the vault balance and confirm the recorded destination. The screenshots below show the same disposable account and vault.

| [Drill and transaction log](https://keyvora-preview.souvikmandals10.workers.dev/recovery-drill#live) | [Dashboard after settlement](https://keyvora-preview.souvikmandals10.workers.dev/dashboard) |
|:---:|:---:|
| ![Verified payout, on-chain addresses and transaction links](docs/assets/keyvora-drill.webp) | ![Dashboard with 1 test XLM recovered, seal details and indexed activity](docs/assets/keyvora-dashboard.webp) |

## Try it in your browser

| Path | What to do | What to expect |
|---|---|---|
| [Explore](https://keyvora-preview.souvikmandals10.workers.dev/recovery#example) | Inspect a previously paid vault and follow its receipt. | A read-only example with a separate transaction history. |
| [Try](https://keyvora-preview.souvikmandals10.workers.dev/recovery-drill#live) | Select **Before freeze**, start the drill, deposit, seal, freeze and claim. Keep the tab open. | Fresh testnet transactions without a personal wallet. Closing or reloading the tab discards the temporary keys. |
| [Manage](https://keyvora-preview.souvikmandals10.workers.dev/dashboard) | Connect a testnet wallet or enter a public address. | Inspect balances, seals, vaults and actions. Personal enrollment and vault signing require [local Varial setup](docs/engineering/manual-testing.md#phase-9e--recovery-vault). |

| Home | Start a drill | Inspect a separate paid example |
|:---:|:---:|:---:|
| ![Mobile account lookup](docs/assets/keyvora-mobile-home.webp) | ![Mobile drill showing three seal choices](docs/assets/keyvora-mobile-drill.webp) | ![Mobile paid vault with the recorded claim at ledger 6,502,823](docs/assets/keyvora-mobile-receipt.webp) |

### How the vault decides

```mermaid
flowchart TD
  D[Deposit in a participating vault] --> F[Operator freezes the vault]
  F --> S{Key sealed strictly before cutoff?}
  S -->|Missing, same ledger or later| R[No payout]
  S -->|Yes| C[Sign a fresh claim for the recipient]
  C --> V{Valid proof and unpaid deposit?}
  V -->|No| R
  V -->|Yes| P[Pay once and record destination]
  classDef paid fill:#104735,color:#ffffff,stroke:#59c69e
  classDef check fill:#ffda32,color:#141414,stroke:#9a7900
  class P paid
  class S,V check
```

Choose **After freeze** or **Skip enrollment** to rehearse a denial. These paths simulate the claim against the contract. They submit no payout transaction. A copied receipt alone cannot authorize a transfer.

<details>
<summary>View the desktop home page</summary>

![Desktop home with the drill, payout verification and account lookup](docs/assets/keyvora-home.webp)

</details>

## Features available today

| Area | What you can do |
|---|---|
| Account verification | Check a public Stellar account, distinguish missing, pending and sealed records, inspect the full fingerprint and copy a receipt link. |
| Enrollment | Generate a disposable profile, bind a key, replace a pending binding, activate the proof and extend storage with the CLI. Local Varial review adds encrypted backup and restore. Personal wallet signing remains disabled on the hosted site. |
| [Dashboard](https://keyvora-preview.souvikmandals10.workers.dev/dashboard) | Connect a wallet or inspect a public address. Check the XLM balance, last registry read, seal, fingerprint, outstanding actions and index coverage. |
| Vault discovery | Review held, withdrawn and recovered amounts for verified positions. Compare the seal to each cutoff, follow transactions or check another vault by contract address. Totals are limited to the displayed coverage. |
| [Profile and alerts](https://keyvora-preview.souvikmandals10.workers.dev/profile) | Verify an email address, sign a wallet ownership challenge and opt in to in-app alerts. View seal, deposit, freeze, withdrawal and recovery events. Unlink a wallet or request account deletion. |
| Local recovery | Use a sealed Varial account to deposit 1 test XLM, freeze the vault and verify a claim with the encrypted backup. A second wallet can pay the claim fee. [Walkthrough and receipts](docs/engineering/manual-testing.md#phase-9e--recovery-vault) |
| Vault rehearsal | Deploy a disposable testnet vault in your browser, deposit 1 test XLM and test three timing choices. The CLI rehearsal also tests ordinary withdrawal, changed destinations and repeat claims. |
| Historical evidence | Browse recorded receipts and paginated Neon events with revision, timestamp, ledger, transaction and coverage indicators. |
| Developer integration | Install the [published SDK](https://www.npmjs.com/package/@keyvora/sdk) with TypeScript declarations, run the [vault review example](examples/vault-review/README.md), call the [HTTP read API](docs/api/08-data.md) or connect the read-only MCP tools `inspect_account`, `compare_seal` and `inspect_vault`. |
| Operations | Check up to 20 public accounts against a cutoff, compare the hosted registry with direct RPC and monitor index lag. Run the importer separately. |
| Accessibility | Use keyboard navigation, pause the animation, follow deep links, review narrow-screen receipts and honor reduced-motion preferences. |

## Quickstart

With Docker, run `docker compose up --build --wait web` and open [localhost](http://127.0.0.1:3000). Stop it with `docker compose down`. For native development, skip to [Run the app locally](#run-the-app-locally).

### Integrate Keyvora

[![Developer guide with SDK installation and live API lookup](docs/assets/keyvora-developers.webp)](https://keyvora-preview.souvikmandals10.workers.dev/developers)

[Integration guide](docs/api/developer-kit.md) · [Coding agent setup](https://keyvora-preview.souvikmandals10.workers.dev/developers/agents) · [SDK example](examples/vault-review/README.md)

For an independent SDK install, run the following in an npm project outside the checkout. The override patches the Stellar SDK dependency in the consuming project.

```sh
npm pkg set overrides.axios=1.23.0
npm install --ignore-scripts @keyvora/sdk@0.1.0
```

### Run the app locally

Use Git, Node.js 24.19.0 and npm 11.17.0. Run from the repository root. On Windows, use `npm.cmd` if PowerShell blocks npm scripts.

```sh
npm ci
npm run dev
```

Open [Keyvora locally](http://localhost:3000), choose **Recovery drill** and open each receipt. The [recorded testnet run](evidence/phase4/drill.json) needs no wallet, funding, database or environment file. Choose **Try** to run fresh transactions on Stellar testnet.

### Compare the three recorded outcomes

This earlier three-deposit rehearsal used a different vault from the YouTube demo.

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

A wallet team could add enrollment while a savings app sets its own freeze policy. Both could inspect the same public evidence. A first pilot would measure integration time, backup restore success and how quickly support can verify a disputed payout. Partner adoption and demand for paid monitoring remain open questions.

### Additional testnet receipts

| Evidence | What to verify |
|---|---|
| [Registry deployment](https://stellar.expert/explorer/testnet/tx/7a41bb87b1f51edf7ab9c89960ddc7e9575e5a738fa4160e4749f759354a87f5) | Match the contract and Wasm against the [manifest](evidence/phase3/deployment.json). |
| [Reference vault deployment](https://stellar.expert/explorer/testnet/tx/9bd19c2cff2cabc531169cc61bdc4b80d22988cfc2c4da6bbff8befc30f78455) | Compare the vault with the [recorded drill](evidence/phase4/drill.json). |
| [Separate browser payout](https://stellar.expert/explorer/testnet/tx/9092c2e70668aa2a549da6547934ab430691e61d4f462471a9d5f6063a4fea09) | A fresh vault paid 1 test XLM after a seal at 6,473,287 and freeze at 6,473,288. |

These receipts describe historical runs. Testnet resets, archival and RPC retention can change what is available to inspect.

## System architecture

```mermaid
flowchart TB
  Client[Browser or CLI] -->|Submit signed operations| RPC[Stellar testnet RPC]
  Tools[SDK and read-only MCP tools] -->|Inspect| RPC
  RPC --> Registry[Key registry]
  RPC --> Vault[Recovery vault]
  Vault -->|Read the seal| Registry
  Vault -->|Transfer once| Asset[Stellar Asset Contract]
  Asset --> Recipient[Recipient]
  RPC -.->|Public events| Importer[Scheduled importer]
  Importer --> DB[(Neon event history)]
  DB -->|Read only| Web[Cloudflare dashboard API]
  Web -->|Check current state| RPC
  DB --> Delivery[Scheduled notifications]
  Delivery --> Inbox[(Private inbox)]
  Web -->|Authenticated binding| Links[Wallet link service]
  Links --> Inbox
  classDef stellar fill:#ffda32,color:#141414,stroke:#9a7900
  classDef paid fill:#104735,color:#ffffff,stroke:#59c69e
  class Registry,Vault,Asset stellar
  class Recipient paid
```

The dashboard uses indexed events to find deposits, then checks the contracts. The index can lag. The vault makes the payout decision on Stellar. [Architecture and signing sequence](docs/architecture/06-architecture.md) · [Contract rules](docs/architecture/07-contracts.md)

| Stellar testnet deployment | Contract ID |
|---|---|
| [Registry](evidence/phase3/deployment.json) | `CC3WX3SUCBHYUHPCSDQR7Z264ZXLQ7IDPJHYPNMIL7UBNQ66W57JHIJY` |
| [YouTube demo vault](https://stellar.expert/explorer/testnet/contract/CBLXN6XKYY3ARNF4RY2CEVIVLRVWU6JHHNNLW6GKDIJM54RNQA22MGPV) | `CBLXN6XKYY3ARNF4RY2CEVIVLRVWU6JHHNNLW6GKDIJM54RNQA22MGPV` |
| [Earlier three-outcome vault](evidence/phase4/README.md) | `CD3HMCHKC4QOL5ROYYDUXLE45UNYCK766CHTWGVSJA3ZFZDGLQU5JNPG` |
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
│   ├── link-service/ Private wallet links and inbox access
│   ├── notifications/ Scheduled alert delivery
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

**Browser.** On localhost, choose **Enroll a key** and connect a disposable, funded Varial testnet account. Save the encrypted backup and password separately. Reconnect in a fresh session, restore the file and compare the fingerprint. Approve binding, check the loss warning and approve sealing. Open the receipt and compare with the CLI. See the [wallet walkthrough](docs/engineering/browser-enrollment.md) for local backup checks. Hosted personal transaction signing stays disabled.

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

[CI and Docker operations](docs/operations/ci-and-docker.md) covers the three image targets, environment protection and release checks. Pull requests and feature branches run six CI workflows. Each push to main runs those checks once through the Cloudflare release workflow. With the deployment token configured, the latest passing revision deploys to the testnet preview and runs hosted browser checks. Manual runs default to validation.

Follow [Neon setup](docs/api/08-data.md#reproduce-phase-5) on an isolated database. Copy [.env.example](.env.example) to `.env.local` at the root. Configure direct `MIGRATION_DATABASE_URL` and `IMPORT_DATABASE_URL` locally for the same Neon endpoint and database as the pooled reader. Give only the pooled reader `DATABASE_URL` to `apps/web/.env.local`. Run `npm run db:migrate` to apply the Drizzle migrations, then repeat `npm run db:import` until both streams catch up. Restart the web server. Check `/api/v1/health` before relying on history.

The Cloudflare Workers preview runs the Next.js app through OpenNext. It reads current records directly from Stellar testnet. A scheduled importer updates public event history and vault discovery. A separate notification Worker processes opt-in inbox events every three minutes. The website reads indexed events through the restricted Neon reader. Check [history coverage](https://keyvora-preview.souvikmandals10.workers.dev/api/v1/health) before relying on the index. See the [Cloudflare build, deployment and rollback guide](docs/operations/cloudflare.md).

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
| 1. Wallet safety | Complete independent contract and key-handling review and remediation before enabling hosted enrollment. | A reviewer can reject, restore, bind and seal with a disposable account and verify the receipt independently. |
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
