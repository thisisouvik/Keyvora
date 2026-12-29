# Phase 9H judge walkthrough

[Engineering](README.md) · [Reliability review](../operations/reliability-review.md)

Open the candidate homepage and select **Try the recovery drill**. The recorded comparison shows one successful payment and two rejected simulations. Select **Verify a paid vault** for a separate live read of the owner-operated vault. The direct shortcut is `/recovery#example`. From the result, open the owner dashboard or the [recorded payment](https://stellar.expert/explorer/testnet/tx/92d35497e6db61973dcfcbba468755ecd4e4122e56001c40a1bee0f3edb9edf6).

The live registry and vault checks matched the example seal at ledger 6502810, freeze at 6502817 and recipient of one test XLM. The browser test independently verified the successful transaction and contract event at ledger 6502823. The page labels the claim ledger as recorded. A mismatch or unavailable live state hides the verified result. The flow requires no wallet. Signing remains restricted to local review.

## Verification

Run the checks from the repository root. Use a local Worker for the burst test. The example below uses a loopback address that exercises the hosted signing restrictions.

```sh
node scripts/limits.mjs
node scripts/phase9h.mjs http://127.0.0.2:8791
node scripts/9h-load.mjs http://127.0.0.2:8791
```

Chrome and Firefox passed the payout walkthrough, keyboard navigation, accessibility and layout at 1366 and 320 pixels. Dashboard, wallet controls, history, offline retry, public lookup, vault inspection and wrong-owner checks passed. The clean Cloudflare build and dry run included four rate limit bindings. The local Worker without Neon returned 503 for history while direct verification worked. A separate run with the reader verified history.

The local Worker separated two client keys, returned 429 with a retry interval and recovered after the window. Regular reads and health retained independent budgets. The Node fallback separates request groups per process and ignores forwarded headers. The Cloudflare binding uses hashed client addresses and approximate counters per location.

| Concurrent requests | Invalid inputs | Median | p95 |
| --- | --- | --- | --- |
| 1 | 10 | 284 ms | 1019 ms |
| 5 | 10 | 492 ms | 803 ms |
| 10 | 10 | 626 ms | 632 ms |

These local validation samples ran alongside browser checks. They measure neither production capacity nor upstream RPC throughput. Hosted monitoring and deployment remain in Phase 9I.
