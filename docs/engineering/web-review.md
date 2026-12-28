# Phase 6 web review

[Engineering](README.md) · [manual test guide](../engineering/manual-testing.md)

1. Run the [local quickstart](../api/quickstart.md). Choose Check account and the multi-revision example. Inspect an indexed event, open its testnet transaction and move between older and newer pages.
2. Scroll to the recorded drill. Compare the [three real outcomes](../../evidence/phase4/README.md) with the synthetic slider at 499, 500 and 501. A seal at the cutoff fails the timing test.
3. Refresh `/#receipt/late` and close it with Escape. Verify focus, readable identifiers and reduced motion. Review the mobile layout and status announcements.

## Local screenshots

The repository ignores generated Phase 6 evidence. Run `npm run build` and `npm run test:ui -- --live` with local Chrome and testnet access. Inspect `hero.png`, `mobile.png`, `comparison.png` and the receipts under `evidence/phase6/`.

With the [Neon reader](../api/08-data.md) configured and Playwright Firefox installed, run `npm run test:history` for `history-chromium.png` and `history-firefox.png`. Automated accessibility scans supplement physical device and screen-reader review.
