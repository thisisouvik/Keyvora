# Cloudflare Workers preview

Keyvora uses OpenNext to build the existing Next.js app for Workers. The dedicated Worker is named `keyvora-preview`. The preview uses a public `workers.dev` URL and Stellar testnet. The browser allows signing on localhost only.

## Brand update · 28 December 2026

[Current preview](https://keyvora-preview.souvikmandals10.workers.dev) · Worker ca1bfe21-6f5a-4763-9599-e9283e2021d0 · Build LLn41x5mknRNpEAQHjjyC. The preview now serves the gold and white mark, matching controls and updated social assets. All six public routes passed the metadata and brand asset checks.

## Verified preview · 27 December 2026

**Previous version** · `d750834e-3053-4284-a796-eec252de145b` · Build `6uh3mUkONh6KLINsIGpDP`. The [live drill](https://keyvora-preview.souvikmandals10.workers.dev/recovery-drill#live) uses disposable accounts. The approved pooled reader is configured as a Worker secret. The reader has no checkpoint write permission. Health and event pages returned HTTP 200. Indexing is still external. The registry stream covers fresh bindings, while the drill stream tracks the pinned reference vault. Follow fresh vault transactions through the drill's own explorer links.

Run `node apps/monitor/health.mjs` from the root to compare a live hosted seal with direct RPC and check stream lag. Exit 0 is healthy, 1 means degraded history and 2 means unavailable or inconsistent evidence. Use `npm run db:watch -- --once` for a bounded refresh or `npm run db:watch` during a demo. A local watcher stops when its host exits. No paid infrastructure or scheduled service has been provisioned.

On Windows an unrelated ancestor npm installation broke the nested build and Wrangler selected Yarn during deployment. From a clean checkout in `apps/web`, the following equivalent entry points used the pinned tools successfully. Only run the last two commands for an authorized preview update.

```sh
node ../../scripts/cloudflare-env-check.mjs --build
node ../../node_modules/@opennextjs/cloudflare/dist/cli/index.js build
npm run cf:check
node ../../scripts/cloudflare-env-check.mjs
node ../../node_modules/@opennextjs/cloudflare/dist/cli/index.js deploy
```

### Initial preview before the reader configuration

[Open the review build](https://keyvora-preview.souvikmandals10.workers.dev). Cloudflare Worker version `1a2fdbc1-3519-4e69-b703-bb5e2c60f30e` serves build `H07K1avqidjfcshbXa6lf`. The source was the working tree based on `294c0a8`, including the Cloudflare changes, copied to a clean directory for build and deploy.

The deployed build passed HTTP smoke checks for the six pages, hero asset, invalid-address response and live Stellar seal. Chrome passed mobile navigation, the three recorded receipts and the hosted enrollment restriction. Indexed history returns 503 until a Neon reader is configured. The local staging scan found no matches for known dotenv values in the clean artifact. This is the first deployed version, so rollback to an earlier Cloudflare version remains unavailable.

## Build and verify

Use Node 24.19.0 and npm 11.17.0 at the root of a clean checkout. OpenNext can package dotenv values from the workspace and web app. The build and deploy commands check for these files and generated variables. Keep local secrets in your development checkout and use Cloudflare secrets for the deployed Worker. On Windows use `npm.cmd` if PowerShell blocks npm scripts.

```sh
npm ci
npm run cf:build -w @keyvora/web
npm run cf:check -w @keyvora/web
npm run cf:preview -w @keyvora/web
```

Open the local Wrangler URL. Verify the homepage, all four navigation pages, the enrollment page and the three recorded receipts. Check a live account against the CLI and verify that an invalid address returns 400. A clean preview can serve recorded receipts and live account results without Neon. The indexed endpoints report unavailability until a reader is configured.

Run `node scripts/smoke-cloudflare.mjs URL` against the local or hosted Worker for the route, asset and live receipt checks. If Stellar testnet resets, reconcile the pinned deployment before relying on the live check.

## Deploy the review build

Authenticate Wrangler with the intended Cloudflare account. Check the account and Worker name before running `npm run cf:deploy -w @keyvora/web`. Use the deployed URL to repeat the smoke checks and verify the enrollment restriction. Record the deployment and version IDs with the tested revision. See [Cloudflare's Workers deployment guide](https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/) and [OpenNext's setup guide](https://opennext.js.org/cloudflare/get-started).

If preview history is approved and current, configure only the isolated pooled Neon reader as the Worker secret `DATABASE_URL`. Use Wrangler's interactive secret input. Setting a secret updates the deployed Worker, so rerun health and pagination checks after that change. Keep migration and importer credentials local. See [Neon setup](../api/08-data.md#reproduce-phase-5).

## Rollback

Select the previous verified version in Cloudflare Workers or use the documented rollback command. Verify the Worker URL, registry identity and database reader again. If this is the first deployment, remove preview access and use the recorded local demo until there is a verified replacement. Code rollback leaves external database and ledger state intact. See [Workers rollback](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/).
