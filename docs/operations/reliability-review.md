# Keyvora reliability review

[Operations](README.md) · [Cloudflare](cloudflare.md) · [API](../api/08-data.md)

## Observations on 29 December 2026

The [public preview](https://keyvora-preview.souvikmandals10.workers.dev) served Phase 9A. Local tests used the clean Phase 9G checkout at `3ee8c43`. The live check used six sequential requests and one health monitor run. These are single observations from one client. The local burst exercised validation only.

| Check | Result |
| --- | --- |
| Homepage | HTTP 200 in 1,921 ms |
| Health | HTTP 200 in 684 ms. Both streams were 20 ledgers behind. The follow-up monitor reported 19 and matched the live seal. |
| Live registry and one history page | HTTP 200 in 731 and 636 ms. Both responses used `no-store`. |
| Invalid address and page size 51 | HTTP 400 with `invalid_address` and `invalid_limit`. |
| Local rate limit | 120 invalid requests returned 400. The next valid lookup and a separate health request returned 429 in separate runs. No `Retry-After` header. |

## Findings and proposed changes

The [Phase 9H checks](../engineering/phase-9h.md) record implementation and local results. The original observations below describe 9A and 9G. Monitoring alerts and hosted verification remain planned for 9I.

**Rate limiting.** The [shared API handler](../../apps/web/app/api/v1/history.ts) counts all requests before validation. A single counter covers all users and endpoints for 60 seconds in each warm instance. The deployed Worker returned only assets and secret bindings. Account rules could not be inspected because Cloudflare returned 403.

Use a [Workers rate limiting binding](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/) keyed by a trusted client identifier and route group. Avoid storing or logging raw IP addresses. Give health its own budget. Limit invalid traffic separately and validate inputs before expensive work. Start with 60 reads per minute per client and a separate 12 per minute for vault checks. Tune using measured dashboard traffic. Return 429 with a usable `Retry-After` and display the wait in the dashboard. Cloudflare counters are approximate and local to each location.

**Timeouts and retries.** Neon reads have a nine-second deadline. Browser requests have timeouts and manual retry. The [registry client](../../packages/sdk/src/registry.ts) constructs Stellar RPC without an explicit timeout. Add a bounded server deadline for the full read and abort outstanding upstream work. Allow one delayed retry for transient read failures within that budget. Honor upstream backoff. Preserve 400, 422 and 503 distinctions. A timed-out submission requires transaction status verification before another attempt.

**Traffic routing.** [Cloudflare Workers](https://developers.cloudflare.com/workers/reference/how-workers-works/) distribute requests across isolates. The current site has a single Worker and no fleet of origin servers to balance. Prioritize RPC capacity and Neon latency. Keep current registry and vault decisions uncached. Consider short-lived coalescing of concurrent identical deployment checks. Test any alternate RPC against the same network, contract identities and ledger freshness before failover.

**History and monitoring.** The separate importer runs every three minutes. It locks checkpoints and deduplicates events. Health marks lag above 60 ledgers as degraded even with HTTP 200. The [monitor](../../apps/monitor/health.mjs) checks both streams and the live seal. Add periodic alerts for sustained lag, repeated 503s and excessive 429s. Track route, status, latency and dependency category without account identifiers or credentials. Validate log redaction before enabling additional telemetry.

## Release checks

- Exercise two independent clients and a health probe in an isolated Worker. Exhaust one client budget, check the other client and health, verify backoff and recovery after the window.
- Test slow RPC, unavailable Neon, stale history, bad inputs and wallet cancellation. Verify that unavailable records remain unknown and a failed history read leaves direct verification usable.
- Run a controlled local workload at 1, 5 and 10 concurrent readers. Record request count, median, p95, timeouts, 429s and 5xx rates by route. Keep public testnet calls bounded. Report measured capacity separately from local validation.
- Check hosted health, live lookup, history and vault inspection after deployment. Verify alert delivery and rollback using the approved preview procedure. No production capacity estimate has been established.
