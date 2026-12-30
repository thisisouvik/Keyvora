# 08 · Neon data model and interfaces

[Review index](../README.md) / Optional history service

## Purpose

Neon stores searchable public observations. The registry supplies current evidence. The vault alone decides whether a claim succeeds. A missing database row is never proof of non-enrollment. The primary demonstration must run without Neon.

## Logical schema

| Relation | Identity | Minimum fields |
|---|---|---|
| Deployments | Network ID and registry ID | Version, first ledger, contract artifact digest, active status |
| Registry events | Deployment and RPC event ID | Event type, account, revision, hash, ledger, transaction hash, canonical event order, closed time |
| Latest records | Deployment and account | Current revision, commitment, bound and sealed metadata, last event order |
| Import checkpoints | Deployment and stream | Last committed cursor, fully covered ledger, last attempt, last success, gap flag |
| Drill receipts | Network, drill ID and event ID | Registry, vault ID, cutoff, public transaction reference, outcome for confirmed operations |

Use fixed-length binary hashes or validated canonical hex, UTC timestamps and exact numeric storage for unsigned counters and token amounts. Return large integers as decimal strings to avoid JavaScript rounding. Index owner history by deployment, account and descending canonical order. Keep revision and ordering constraints independent of wall-clock time.

## Ingestion and recovery

1. Verify network identity and allowlisted contract IDs. Read RPC health, oldest available ledger and latest ledger.
2. Start at the deployment ledger or last complete checkpoint. Read bounded pages with [Stellar getEvents](https://developers.stellar.org/docs/data/apis/rpc/api-reference/methods/getEvents). Keep the cursor opaque and follow RPC pagination rules.
3. Validate origin, event version, field lengths, owner and successful execution. Quarantine unexpected schemas without marking that interval complete.
4. Insert deduplicated events, advance the projection in canonical order and commit the checkpoint in one database transaction. Serialize writers per stream. Retry the same page after failure.
5. Compare a sample against direct registry reads. Flag unexplained divergence and stop serving affected projections as current.

RPC retention varies. If the checkpoint predates available history, record a gap. Backfill from a trusted archive or a previously validated export. A current state read can restore a snapshot but cannot reconstruct missing history. Display partial coverage until reconciled.

## Implemented read interface

| Request | Response | Failure behavior |
|---|---|---|
| GET /api/v1/accounts/{address} | Deployment, account, projected status, commitment, revision, ledger references and freshness | Missing projection returns unknown coverage. Direct RPC confirms actual absence. |
| GET /api/v1/accounts/{address}/live | Validate the classic address and pinned testnet network and Wasm, then simulate a read directly against the registry. Return ledger and record or null. | A successful null read confirms absence. RPC failure returns 503. No database or wallet required. |
| GET /api/v1/accounts/{address}/profile | Read the classic account through pinned Stellar testnet RPC. Return the ledger and account with the exact XLM balance in stroops, active signer count and last modified ledger when available. | A missing account returns null. An invalid address returns 400. Failed network checks or unavailable RPC return 503. |
| GET /api/v1/accounts/{address}/vaults/{contract} | Direct testnet check of the owner-operated single-deposit recovery vault. Includes seal, cutoff, amount in stroops, state and recipient. | Invalid identifiers or query parameters return 400. Mismatched vault or owner returns 422. Unavailable state returns 503. |
| GET /api/v1/accounts/{address}/vaults | Verified testnet deposits for one owner. Optional `limit` from 1 to 3 (default 2) and opaque `cursor`. Follow `nextCursor` until null. | Invalid requests return 400. Unavailable checks return 503. The vault read budget also applies to this route. |
| GET /api/v1/accounts/{address}/events | Ordered events, next cursor, gap indicator | Reject invalid cursors. Default 20 and maximum 50 rows. |
| GET /api/v1/health | Network label, indexed-through ledger, RPC head, last successful import and degraded state | Never return credentials, raw traces or provider internals |

Validate address checksum and account type. Pin the deployment server-side. Reject invalid requests with 400, throttle with 429 and mark dependency failures with 503. Use parameterized queries, bounded responses and separate reader and importer roles. No public write endpoint, arbitrary RPC proxy or server-side signing route.

## Personal vault discovery

The dashboard looks for position 1 on owner-operated testnet vaults after checking the owner's seal. By default it scans up to the last 5,000 ledgers. The range moves between requests. A full 100-event page narrows the interval to avoid silently truncating events. Check the actual inclusive `from` and `through` bounds, current `head`, `source`, `gap` and `stale` on every page. A result may be empty when an address has older deposits. A full single ledger fails closed.

The [scanner](../../db/discovery.ts) selects deposit and payment events for position 1 plus freezes. The contract's pinned Wasm, registry, asset, operator, position, owner, amount and nonce must agree. Each list request rechecks current state directly. A successful paid event can represent an ordinary withdrawal or a recovery. Only a matching direct contract call distinguishes those outcomes. An unrecognized operation leaves the settlement method unknown. The remaining amount refers only to the supported deposit. No discovery result authorizes a claim.

An empty deployment has no deposit event. A confirmed local deployment or a manually verified contract can be remembered in the current browser. Up to five public addresses per owner are retained and checked again on the first page. Clearing site data removes these hints. Never store a backup or secret here. A different browser needs an address until a deposit is observed.

### Optional indexed history

1. Rehearse [the additive Drizzle migration](../../db/drizzle/0001_vault_discovery.sql) on a separate database using the existing role setup. The reader can only select. The importer inserts activity and updates a separate checkpoint. The fresh and legacy migration checks run twice each.
2. After the target database is approved and migrated, enable `VAULT_DISCOVERY=enabled` on the importer first. Each run handles one bounded interval. The initial interval starts no earlier than 5,000 ledgers before the head. Subsequent runs resume from the committed checkpoint. Verify the [importer](../../db/index-vaults.mjs) is advancing and compare at least one owner against direct RPC before enabling the same server-only setting on the website. Leave the setting unset for recent RPC discovery.
3. The scan marks a gap if retained history starts beyond its next ledger. History over 60 ledgers behind is stale. Retry transient failures without advancing the checkpoint. For an expired interval, rebuild separately from verified archived events if available and reconcile event IDs and transaction hashes before switching readers. Without an archive, preserve the gap and check older vaults by address. A testnet reset or failed deployment pin requires stopping ingestion, retaining the old dataset separately and validating fresh pins before a new baseline. Never reset or overwrite a live checkpoint to hide a gap.
4. To revert to recent reads, disable the web setting first, then disable the importer setting. Preserve both new tables. No database changes are needed for this fallback.

## Privacy and cost

The Phase 9H Worker uses separate per-client budgets for regular reads, vaults, health and invalid inputs. A 429 response includes `Retry-After` in seconds. Respect the delay before sending another request. The [reliability review](../operations/reliability-review.md) covers local fallback behavior and deployment checks.

In the 9J-E dashboard build, append `?activity=1` to the account vaults endpoint to request transaction times. Times are Unix seconds from successful RPC receipts matching the event ledger. A null time means a receipt was unavailable. The index checkpoint time (`importedAt`) is separate from transaction times and the browser's last successful registry check. Vault totals include only verified positions on the displayed page and deduplicated manual addresses. A paid position without a verified settlement method belongs to neither the withdrawn nor the recovered total.

Store no private keys, backup material, wallet sessions, identity documents, IP analytics or raw signed requests. Hashes and public account histories are linkable. Explain this before enrollment. Keep only the public fields required for verification. Use a short-lived test database and review retention after judging.

## Reproduce Phase 5

Use Node 24.19.x and run `npm ci` at the workspace root. Existing local credentials take precedence. For a fresh setup, copy [the template](../../.env.example) to `.env.local`. Choose the intended Neon branch and database in the Neon console before copying any URLs. Supply its direct owner URL and two URLs for that same endpoint and database with the exact usernames in the template. Generate a distinct 24-byte random hexadecimal password for each new role. Use the pooled host for the reader. The owner must be able to create roles. Existing roles keep their passwords.

Copy only the `DATABASE_URL` line to `apps/web/.env.local`. Only this reader value belongs in a future Vercel server environment. Keep owner access local. Only the [scheduled importer](../operations/cloudflare.md#scheduled-history) may use the hosted importer credential. Set `KEYVORA_PASSWORD` separately in the shell for the encrypted CLI. Never prefix credentials with `NEXT_PUBLIC_`.

1. Run `npm run db:migrate` to create missing roles, apply the [Drizzle baseline](../../db/drizzle/0000_history.sql), seed the pinned deployments and verify both role logins and permissions. Drizzle tracks the baseline in `drizzle.__drizzle_migrations`. The original [SQL baseline](../../db/001_history.sql) is retained for Phase 5 evidence. The new migration supports both a fresh database and an existing Keyvora schema. Repeating it preserves events and checkpoints.
2. Run `npm run db:import` manually until both streams reach the observed head. Each run covers up to 5,000 ledgers per contract. A full 1,000-event response halves the ledger window. A saturated single ledger or malformed event stops the job before advancing that interval. Investigate before retrying. The checkpoint uses complete ledgers instead of a mid-page RPC cursor.
3. Run `npm run db:verify` on the isolated rehearsal database while deployment events remain available and the importer is idle. This advances checkpoints, repeats the first page, checks rollback and rewrites the verification report. If a comparison fails, disable the reader environment until a verified rebuild succeeds.
4. Run `npm run build` then `npm run test:api` for the local production API checks. Use `npm run dev` for manual reads. The test uses the Phase 4 fixture addresses and rewrites masked responses.

### Migration troubleshooting

If you see `NEON_ENDPOINT_OR_DATABASE_MISMATCH`, get the direct owner URL from the branch that supplies the importer and web reader credentials. The pooled reader host can have a `-pooler` suffix. A different endpoint ID or database name means it is a separate target. `MIGRATION_REQUIRES_DIRECT_CONNECTION` means the owner connection uses the pooler. Save the corrected URL in the root `.env.local`. Migrations use a session lock, so run them from the root with the direct owner URL. Add future SQL changes as new entries in [the Drizzle journal](../../db/drizzle/meta/_journal.json). Keep applied migration files immutable.

The API returns projected state as of `indexedThrough`. Missing records and gaps yield `unknown`. The health endpoint marks a gap, absent import, backwards head or more than 60 ledgers of lag as degraded. Refresh manually before demos. Each warm route instance permits 120 requests per minute across visitors. This limit does not coordinate across instances.

## Local history refresh

Run `npm run db:watch` in a separate terminal during a demonstration. The worker runs one bounded import immediately and waits three minutes after each completed or failed pass. Ctrl+C stops it. It needs only the importer URL and omits the owner, reader and CLI password from child processes. Check `/api/v1/health` after catch-up. A retention gap still requires a trusted backfill. This local worker stops when its host shuts down. No hosted schedule is active.

Use `npm run db:watch -- --once` to check a single cycle. Stop the worker before `npm run db:verify`, which also replays events in reverse order and compares projections.

The browser requests three indexed events per page. Expand any event for its fingerprint, timestamp and transaction. A live check takes priority. Indexed coverage, empty results and history errors are displayed separately.
