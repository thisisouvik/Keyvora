# 11 · Deployment and operating plan

The owner selected Cloudflare Workers on 27 December 2026. Use the [Cloudflare runbook](cloudflare.md) for the active preview. The Vercel settings below record the earlier proposal.

[Review index](../README.md) / Proposed hosting

## Zero-cost starting point

| Service | Intended use | Boundary |
|---|---|---|
| [Vercel Hobby](https://vercel.com/pricing) | Personal, non-commercial prototype if eligible | Review the actual team and funding arrangement. A free Hobby deployment is conditional. |
| [Neon Free](https://neon.com/pricing) | Optional public event history | At review, 100 CU-hours monthly per project, 1 GB storage and 5 GB egress per project. Recheck before setup. |
| Stellar testnet | Contract deployment and disposable assets | No real funds. Keep a reproducible deployment manifest in case of network resets. |
| Local machine | Build, integration tests and manual import | No permanent worker, paid scheduler or hosted signer |

The design targets zero recurring infrastructure spend for a small rehearsal. Quotas, eligibility and service availability can change. If hosting is ineligible or limits are reached, keep the demo local and provide a recorded walkthrough. No paid plan or infrastructure purchase is authorized by this proposal.

## Environments

| Environment | Network and data | Access |
|---|---|---|
| Local | Fixtures by default, explicit testnet mode, Neon optional | Developer only |
| Preview | Public fixture set or isolated testnet data | Reviewer preview, no importer credentials |
| Published demo | Reviewed testnet manifest, sanitized history | Public read path after separate release approval |

## Configuration inventory

Public settings include the network label, RPC endpoint if public, registry and drill IDs, asset identity, deployment ledger and explorer base URL. Pin these together in a reviewed manifest. Validate network identity before enabling a write. Do not allow arbitrary contract IDs from URL parameters.

Server-only settings include the read-only Neon connection string and any provider credential. Keep migration and importer credentials separate from the web runtime. Local deployment authority stays with the operator. Never expose server secrets through a public frontend environment variable.

## Preview manifest

Proposed for Phase 9. No Vercel project, domain or deployment is implied. Capture the exact reviewed Git revision, Vercel team and project IDs, deployment ID, environment, access restrictions and previous known-good deployment ID in the release log before sharing a link. Record variable names only.

| Setting | Proposed value |
|---|---|
| Source | A clean checkout of the approved revision. Exclude local profiles, environment files, caches and generated screenshots. |
| Framework and root | Next.js in `apps/web`. Keep [files outside the root available during build](https://vercel.com/docs/builds/configure-a-build) for npm workspaces, fonts and recorded evidence. |
| Node and install | Node 24.x. Compare the build log to local Node 24.19.0 and npm 11.17.0. From `apps/web` use `cd ../.. && npm ci`. |
| Build and output | `npm run build` from `apps/web` runs Next with webpack. Keep the Next.js output preset. No static export, migrations or importer. |
| [Environment scope](https://vercel.com/docs/environment-variables) | Preview only, restricted to the reviewed branch where possible. Optional server-side `DATABASE_URL` for an isolated pooled reader. Leave Production unset. Never upload root dotenv files. |
| Network | Stellar testnet, RPC `https://soroban-testnet.stellar.org`. See [SDK pins](../../packages/sdk/src/registry.ts). |
| Registry | [Deployment](../../evidence/phase3/deployment.json) at ledger 6,416,401. Wasm SHA-256 `1674ac871377cd489075cf95fbace293ae8a668c9e68549650c07bcd8f12572d`. |
| Vault | [Drill manifest](../../evidence/phase4/drill.json) at ledger 6,417,671. Wasm SHA-256 `b8ffd0cba70c43a3303127fdadfce6d45351b03ddf7ca8c8fc46d6d535d649dd`. Check operator, native asset and cutoff against this file. |
| Signing | Localhost only. The hosted enrollment page must explain the restriction. Hosted wallet acceptance remains blocked pending separate review and an approved implementation change. |

### Rehearsal after preview approval

1. Verify plan eligibility and project ownership. Check production branch settings and disable any automatic production publication path before linking a repository. Use a protected preview from a non-production branch. Stop if project import would launch production. Never upload the working directory containing local credentials.
2. Run the [release checks](../engineering/release-review.md) on the exact candidate. Confirm the app can build without Neon. With history enabled, verify isolated roles and refresh the index locally. Review build logs without copying credentials.
3. Open the preview in a clean browser. Refresh the homepage, all four navigation pages, `/enroll` and `/#receipt/early`. Test keyboard focus, mobile menu, reduced motion and the three outcomes. Compare the account live endpoint to the CLI. Check invalid addresses return 400. With the reader enabled, check both health streams and event pagination. With the reader omitted, verify indexed requests fail safely and the direct read and recorded drill still work.
4. Inspect served JavaScript, browser requests and runtime logs. Stop on leaked credentials, incorrect network or receipt, unexplained payout differences or signing enabled on the hosted domain. Save only redacted evidence. Obtain a separate decision before production.

### Rollback and first deployment

- **Preview** — Restrict access to the faulty preview and remove any review alias pointing to it. Return reviewers to the last verified preview of the same deployment manifest. If there is none, withdraw the preview and use the local recorded drill. A new build must repeat the checks above.
- **Future production** — With release authority, verify the team and project first. Use [Vercel production rollback](https://vercel.com/docs/deployments/rollback-production-deployment) to select a compatible prior deployment. Check rollback status, domain routing, the active reader, live account and recorded receipts. If there is no safe target, restrict access and suspend publication.
- **Data and credentials** — Stop the worker on inconsistent history. Disable affected reads, rotate exposed credentials and rebuild the affected environment. Verify checkpoints against RPC before resuming. Web rollback cannot undo migrations, ledger transactions or an immutable seal.

## Release sequence after approval

1. Confirm environment eligibility, toolchain versions, testnet health and a clean reproducible build.
2. Deploy and independently verify the registry first. Confirm the drill references the correct registry, asset and operator. Record artifact hashes and deployment receipts.
3. If history is approved, initialize Neon in an appropriate region. Apply reviewed migrations, create limited roles, import a bounded range and compare records to RPC.
4. Build a Vercel preview with isolated settings. Verify links, network labels, fallback behavior, accessibility and browser bundle contents.
5. Run the [acceptance matrix](../engineering/10-verification.md). Obtain release authorization before publishing the site or submitting to DoraHacks.
6. Save dated evidence before testnet resets. Remove temporary access and review retention after judging.

## Monitoring and recovery

| Signal | Response |
|---|---|
| Indexed coverage falls behind RPC | Show the last indexed ledger and switch to direct reads |
| Neon reaches 70% of a free allowance | Review storage and egress, reduce import frequency and suspend optional history before exhaustion |
| Vercel usage approaches the plan limit | Serve static receipts and disable optional dynamic work |
| Testnet resets or contract identity differs | Disable writes, preserve prior evidence by deployment and refresh the manifest after review |
| Web release breaks | Restore the last compatible deployment and repeat smoke checks |
| Contract bug | Disable affected workflows and identify the obsolete deployment. Web rollback cannot reverse ledger state. |

Start with a manually triggered bounded import before demonstrations. Consider scheduling only after measuring demand. Avoid continuous polling that prevents database scale-to-zero.
