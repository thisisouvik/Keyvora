# CI, containers and preview releases

[Operations](README.md) · [Cloudflare runbook](cloudflare.md) · [Neon setup](../api/08-data.md)

## What runs

The six CI workflows run on pull requests and non-main branch pushes. Main pushes call them once through the Cloudflare workflow. SDK CI installs the published 0.1.0 package and the packed workspace candidate in separate directories. The [npm release workflow](../../.github/workflows/publish-sdk.yml) requires a manual dispatch from main with the approved version and the npm publishing environment.

| Workflow | Trigger | Checks and outputs |
|---|---|---|
| [Web and CLI CI](../../.github/workflows/ci.yml) | Pull requests, branch pushes and reusable main checks | Lint, type checking, offline evidence, production build, HTTP smoke and release hygiene. |
| [SDK and npm Package CI](../../.github/workflows/sdk-ci.yml) | Pull requests, branch pushes and reusable main checks | Tests, npm pack, isolated installation, dependency audit, live vault review and a seven-day SDK artifact. |
| [MCP and Monitor Integration CI](../../.github/workflows/mcp-ci.yml) | Pull requests, branch pushes and reusable main checks | Read-only Stellar calls via SDK and stdio MCP, monitor exit codes and timing checks. |
| [History Database Migration CI](../../.github/workflows/database-ci.yml) | Pull requests, branch pushes and reusable main checks | Fresh and legacy Drizzle migrations on an isolated PostgreSQL service. |
| [Soroban Contracts CI](../../.github/workflows/contracts-ci.yml) | Pull requests, branch pushes and reusable main checks | Locked Rust tests and reproduction of the deployed Wasm hashes. |
| [Docker Container CI](../../.github/workflows/docker-ci.yml) | Pull requests, branch pushes and reusable main checks | Linux image builds and smoke checks for web, tools and importer. |
| [Stellar Testnet Browser Acceptance](../../.github/workflows/acceptance.yml) | Manual | Reads the pinned contracts and validates local Chrome plus hosted Chrome and Firefox. A testnet reset or unavailable reader can fail this run. |
| [Cloudflare Preview Deployment](../../.github/workflows/preview.yml) | Main push or manual dispatch | Waits for all six CI workflows, validates the browser and Worker build, and publishes the latest passing main revision when credentials are configured. Manual dispatch defaults to a dry run. |

The [preview health workflow](../../.github/workflows/preview-health.yml) checks the two streams and live receipt twice hourly. A second failure after 30 seconds fails the run and triggers GitHub notifications according to repository settings.

Pull requests get read-only repository access. These workflows never publish to npm, submit testnet transactions, deploy contracts, migrate hosted databases or start a scheduled importer. The Cloudflare release uses OpenNext. Docker provides an independent Linux runtime for self-hosting and testing.

## Dependency maintenance

[Dependabot](../../.github/dependabot.yml) version-update PRs are disabled (`open-pull-requests-limit: 0`) so dependency updates are applied manually alongside CI checks. Coordinate Node, Rust, Stellar and contract identity changes with the pinned versions, and verify transitive updates with `npm audit`.

## GitHub setup

1. Push reviewed changes directly to main or merge a reviewed pull request. The release workflow serializes deployments, checks the current main SHA before upload and records the prior Worker version. Fork pull requests use read-only permissions and need no project secrets.
2. Create the GitHub environment `cloudflare-preview`. Restrict deployments to main. A required reviewer will pause each deployment. Add `CLOUDFLARE_ACCOUNT_ID` as an environment variable and `CLOUDFLARE_API_TOKEN` as an environment secret. Limit token access to the intended account and Workers Scripts edit permissions for this workers.dev project. Follow [Cloudflare's CI guidance](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/) and [GitHub deployment protections](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments).
3. Leave the pooled reader in the Worker secret store. Keep Neon owner, importer, wallet and npm credentials out of GitHub. Check the preview origin in [SEO metadata](../../apps/web/app/seo.ts), site smoke test, health monitor and workflows before changing domains.
4. Check `node apps/monitor/health.mjs`. In Actions choose **Cloudflare Preview Deployment** and select main. Leave publish unchecked for validation. Select publish to retry an authorized release. Missing credentials produce an explicit skipped deployment in the run summary.
5. Verify the Worker version and the automatic hosted browser results. Use the [manual test guide](../engineering/manual-testing.md) for wallet approvals. A post-deploy failure leaves the uploaded version active. Check history lag separately from code regressions. Use the [rollback procedure](cloudflare.md#rollback) for regressions.

A scheduled GitHub job is unsuitable for a strict 60-ledger freshness limit. Keep a supervised importer running during demonstrations. No service starts automatically on an external host.

## Start Docker

Use Docker Desktop in Linux mode or Docker Engine with Compose v2 and BuildKit. From the root run the following.

```sh
docker compose --profile '*' config --quiet
docker compose --profile '*' build
docker compose up -d --wait web
node scripts/check-site.mjs http://127.0.0.1:3000
docker compose ps
```

Open [the local web app](http://127.0.0.1:3000). The default web service has no database requirement. Without a reader, history returns 503 and the site can still check the registry directly. Docker health checks the homepage independently from external RPC and Neon availability. Set `KEYVORA_PORT` to change the loopback port. Put a TLS reverse proxy in front before exposing the service beyond localhost. Hosted personal signing remains restricted.

| Target | Process | Runtime configuration |
|---|---|---|
| web | Next.js standalone, port 3000 | Optional pooled reader DATABASE_URL |
| tools | MCP over stdio or monitor command | No credentials |
| importer | Bounded Neon import loop | IMPORT_DATABASE_URL only |

Each runtime uses the unprivileged Node user. Compose sets a read-only root filesystem, a writable temporary mount and drops Linux capabilities. The [Docker context](../../.dockerignore) allows only selected source and public assets. Never pass secret values to Docker builds. Runtime environment variables are visible to Docker administrators. Use an isolated trusted host.

## Optional services

Use the [reader and importer setup](../api/08-data.md) first. Compose reads the named environment file for interpolation. Only the role specified by the service enters that container. Never print the interpolated configuration. Stop other importers for the same streams before starting this one.

```sh
docker compose --env-file apps/web/.env.local up -d --wait web
docker compose --env-file .env.local --profile history run --rm importer node db/watch.mjs --once
docker compose --env-file .env.local --profile history up -d importer
docker compose logs --tail 20 importer
```

Run the [monitor](../api/developer-kit.md) or connect an MCP client with command `docker` and arguments `run`, `--rm`, `-i`, `--read-only`, `keyvora-tools:local`. Leave TTY allocation off for stdio.

```sh
docker compose run --rm -T tools node apps/monitor/check.mjs 6417679 GAMZGOW7IHNFFJQHNWVRCP6LIUAR2IRVX6S3BEGQSFH322MCIP2WDIXO
docker compose --profile '*' down
```

Rebuild after dependency changes. Keep the Node base digest, .node-version, npm pin and Rust toolchain consistent. Review any contract hash change against the registry and vault manifests before changing CI expectations.
