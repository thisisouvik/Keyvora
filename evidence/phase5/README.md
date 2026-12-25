# Phase 5 verification

On 24 December 2026, Keyvora imported 13 registry events and seven recovery vault events on Stellar testnet. Both streams covered deployment through ledger 6418584 without a gap. All five projected accounts matched the registry for revision, commitment and both ledger stamps.

See [machine results](verification.json), [masked responses](responses.json) and [setup and reproduction](../../docs/api/08-data.md#reproduce-phase-5).

| Check | Result |
|---|---|
| Blank Neon setup and repeated migration | Passed. Two deployment rows, two checkpoints, event table and two read views |
| Access boundaries | Passed. Reader update and importer delete rejected with PostgreSQL 42501 |
| Retry and concurrency | Passed. Forced transaction failure preserved the checkpoint. Exactly one concurrent retry advanced each stream. Replay preserved IDs and timestamps |
| Coverage | Passed. Simulated retention boundary raised the gap flag inside a rolled-back transaction. A backwards head was rejected |
| Local production API | Passed. Sealed and unknown states, descending pages, invalid address, malformed and cross-account cursors, page bounds and rate limit |
| Database outage | Passed. All three routes returned 503 with an unreachable database host. The SDK verified the early seal directly |
| Regression | Passed. Ten SDK tests, type checking, lint, production build and HTTP smoke |
| Credentials | Git ignores both local environment files. No configured database password appeared in checked sources, templates, evidence or browser assets |

The temporary Neon project used 114,688 bytes (112 KiB) for Keyvora tables and indexes at verification. This measures relation storage only. Provider compute and transfer totals were unavailable. No scheduled importer or Vercel deployment was enabled.

## Keeping this rehearsal database

The unclaimed project expires on 27 December 2026 at 18:12 IST. From the original workspace, run `node .tools/claimable.mjs claim` and follow the private link to accept the transfer. Leave the command running while signing in. The helper and temporary identity are local only. After transfer, refresh the owner connection in `.env.local` from Neon and recheck both roles with `npm run db:migrate`. See [Neon's transfer instructions](https://neon.com/auth.md). A new checkout can instead initialize a fresh database while RPC history is retained.
