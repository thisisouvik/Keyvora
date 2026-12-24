# 08 · Neon data model and interfaces

[Review index](README.md) / Optional history service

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
| GET /api/v1/accounts/{address}/events | Ordered events, next cursor, gap indicator | Reject invalid cursors. Default 20 and maximum 50 rows. |
| GET /api/v1/health | Network label, indexed-through ledger, RPC head, last successful import and degraded state | Never return credentials, raw traces or provider internals |

Validate address checksum and account type. Pin the deployment server-side. Reject invalid requests with 400, throttle with 429 and mark dependency failures with 503. Use parameterized queries, bounded responses and separate reader and importer roles. No public write endpoint, arbitrary RPC proxy or server-side signing route.

## Privacy and cost

Store no private keys, backup material, wallet sessions, identity documents, IP analytics or raw signed requests. Hashes and public account histories are linkable. Explain this before enrollment. Keep only the public fields required for verification. Use a short-lived test database and review retention after judging.

## Reproduce Phase 5

Use Node 24.19.x and run `npm ci` at the workspace root. Existing local credentials take precedence. For a fresh setup, copy [the template](../.env.example) to `.env.local`. Choose an isolated Neon database. Supply its direct owner URL and two URLs for the same database with the exact usernames in the template. Generate a distinct 24-byte random hexadecimal password for each new role. Use the pooled host for the reader. The owner must be able to create roles. Existing roles keep their passwords.

Copy only the `DATABASE_URL` line to `apps/web/.env.local`. Only this reader value belongs in a future Vercel server environment. Keep owner and importer access local. Set `KEYVORA_PASSWORD` separately in the shell for the encrypted CLI. Never prefix credentials with `NEXT_PUBLIC_`.

1. Run `npm run db:migrate` to create roles, apply [migration 001](../db/001_history.sql) and confirm both logins. Repeating it preserves event history.
2. Run `npm run db:import` manually until both streams reach the observed head. Each run covers up to 5,000 ledgers per contract. A full 1,000-event response halves the ledger window. A saturated single ledger or malformed event stops the job before advancing that interval. Investigate before retrying. The checkpoint uses complete ledgers instead of a mid-page RPC cursor.
3. Run `npm run db:verify` on the isolated rehearsal database while deployment events remain available and the importer is idle. This advances checkpoints, repeats the first page, checks rollback and rewrites the verification report. If a comparison fails, disable the reader environment until a verified rebuild succeeds.
4. Run `npm run build` then `npm run test:api` for the local production API checks. Use `npm run dev` for manual reads. The test uses the Phase 4 fixture addresses and rewrites masked responses.

The API returns projected state as of `indexedThrough`. Missing records and gaps yield `unknown`. The health endpoint marks a gap, absent import, backwards head or more than 60 ledgers of lag as degraded. Refresh manually before demos. Each warm route instance permits 120 requests per minute across visitors. This limit does not coordinate across instances.

Use [Neon's serverless driver](https://neon.com/docs/serverless/serverless-driver) for short requests. Select transaction support appropriate for the importer. Run migrations separately with restricted credentials. Validate a blank setup, replay and restore on an isolated test dataset before enabling history.
