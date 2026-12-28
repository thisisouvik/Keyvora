# Keyvora manual acceptance test

[Engineering](README.md) · 27 December 2026 · Stellar testnet

Start in a clean Chrome profile at the [Cloudflare preview](https://keyvora-preview.souvikmandals10.workers.dev). Repeat on Firefox, then on a physical phone. Use only public addresses in the search box. Skip signing until the local wallet section. Mark each row pass, fail or blocked.

## Public accounts for this run

| Expected state | Copy this address |
|---|---|
| Sealed at ledger 6472665, revision 3 | `GCWPEPPJUUEFV3FMKLW44HH3TFOLOOOEIKBZ2FETWP3QFBZDQFHVUDQP` |
| Pending | `GDPNESJ55WVFDBSQ7IEDAFM7KK7KSHDD36VDWYLUEEDWCEYKE4CP4BDH` |
| No enrollment | `GCTGGLAC3W45BFWHN73WUUSTTZ5LXO2GIHRCUYHCZRGNGJZPDBA6RYHG` |
| Multiple indexed revisions locally | `GAFGILURFATB45YQNU4RCDHJH4QHAIYERLQB3AYYNZRW26WKJVEJRC4M` |

Testnet can reset and records can expire. If results change, compare against `npm run cli -- status ADDRESS` with the actual public address. Record the ledger and deployment before diagnosing a UI regression.

## Walk through the preview

| ID | Action | Pass condition |
|---|---|---|
| 01 | Load Home. Use Tab and Enter to open each navigation item. Try the mobile menu, back and reload on every route. | The current page is clear, focus visible, Enroll a key reachable and the page never scrolls sideways. |
| 02 | Pause motion and reload. Play again. Enable reduced motion in the OS and reload. | Pause persists. Reduced motion suppresses automatic movement and the pause control. |
| 03 | Search for `bad`, then a G followed by 55 A characters. | Length and checksum errors are distinct. Neither produces a valid receipt. Escape closes the dialog. |
| 04 | Paste the sealed address with surrounding spaces. Copy the receipt link and open it in another tab. | Live testnet shows Sealed. Compare the full fingerprint, revision and ledger against CLI status. Reload preserves the lookup. |
| 05 | Check pending, then missing, then sealed again. Change the input before the response arrives. | Pending has no seal. Missing has no enrollment. A previous result must never appear as the new account's result. |
| 06 | With Home loaded, disconnect networking, check an account, reconnect and select Retry. | Verification is unavailable while offline. A fresh live result returns after retry. An outage must never imply a missing key. |
| 07 | Open indexed history for the multi-revision address on the preview and locally. | Expect HTTP 200. Expand an event, go to page 2 for revision 1 and return to page 1. Check coverage and lag independently. |
| 08 | Go through How it works to Recovery drill. Open early, missing and late with Enter. Close each with Escape. | Compare addresses with the [recorded drill](../../evidence/phase4/drill.json). Early 6417675 precedes cutoff 6417679. Late 6417681 and missing are denied. These are recorded outcomes. Moving a teaching control does not submit a claim. |
| 09 | On Developers, open the live JSON and paste the copied URL into a new tab. Expand every FAQ. Use the footer account check. | JSON shows the early record at 6417675. Answers open and close. Footer opens account lookup. |
| 10 | Click Enroll a key on the preview, then locally without an extension. | Hosted signing is restricted. Local Connect Varial explains how to open the wallet. Neither path should claim success. |
| 11 | Repeat at 320 px, 200% zoom and phone portrait and landscape. Deny clipboard access and try copying. | Identifiers wrap, controls stay reachable and a failed copy has visible feedback. Check keyboard focus after closing dialogs. |

## Interactive drill

Open Recovery drill and scroll to **Try your own freeze**. Each run sends transactions on testnet using disposable accounts with ephemeral keys. Keep the tab open. Reloading loses the keys. Check each public transaction link before restarting after a timeout.

1. Choose Before freeze. Start the live drill, deposit 1 test XLM, seal, freeze and claim. Confirm the seal precedes the cutoff and the fresh destination gains 1 test XLM.
2. Reset and choose After freeze. Deposit, freeze, seal and simulate. Expect a late-seal denial with no destination balance change.
3. Reset and skip enrollment. Deposit, freeze and simulate. Expect a missing-seal denial. Verify no claim transaction was submitted for either denial.

Automate the three fresh runs with `node scripts/live-drill.mjs http://127.0.0.1:3548 --live` while the app is running. Use `npm run test:ui -- --live --real-only` for the separate navigation and accessibility walkthrough.

## Real wallet acceptance gate

Use the [installed wallet walkthrough](browser-enrollment.md#installed-wallet-walkthrough) locally with a funded disposable single-signer Varial testnet account. Skip the simulated extension commands. Keep backup and password separate. Never share either.

1. Verify the network, address and contract. Download an encrypted backup. Close the session, reconnect and try an incorrect password. Correct restoration must reproduce the full fingerprint.
2. Decline binding and check status independently. Expect no new record. Switch accounts before approval and confirm a mismatch blocks the operation. Cancel if the wallet offers the wrong network or account.
3. Reconnect the original account. Approve binding once and reload. Expect pending. Restore the same backup and compare fingerprints again.
4. Only on the disposable account, accept the irreversible seal warning and approve activation. Open the receipt and compare with CLI status. Attempt replacement and expect refusal. If confirmation times out, read status before doing anything again.

## Reproduce the automated run

Use the pinned toolchain, installed Chrome and Playwright Firefox. Run from the repository root after installing dependencies. On Windows use `npm.cmd` if needed.

```sh
node scripts/smoke-cloudflare.mjs https://keyvora-preview.souvikmandals10.workers.dev
node scripts/real-user.mjs https://keyvora-preview.souvikmandals10.workers.devundefined
node scripts/verify-phase2.mjs --live
node scripts/verify-drill.mjs --live
```

For local history follow [database operations](../api/08-data.md). Give the web process only the reader URL. Run `npm run build` and `npm run start -w @keyvora/web -- -H 127.0.0.1 -p 3548`. In another terminal repeat the real-user command with origin `http://127.0.0.1:3548`. Both environments now expect HTTP 200 for history. Set KEYVORA_HISTORY=unavailable only for a deliberately unconfigured test deployment. It reads real RPC and HTTP responses without stubs.

### Optional fresh transactions

These commands fund disposable accounts and submit testnet transactions. Keep generated profiles private. Run `node scripts/phase3.mjs` for registration, replacement, activation and renewal. Run `npm run drill` for a new vault. Pass the resulting local report path to `node scripts/verify-drill.mjs REPORT_PATH --live`. Check balance changes, cutoff ordering and replay denial. The preview continues to display its original drill.

## Results and limits on 27 December

- The deployed browser drill denied a late seal at 6473308 against cutoff 6473306 and an unsealed account at cutoff 6473318. Both used real RPC simulation and preserved the destination balance.
- Cloudflare browser run with fresh disposable accounts [paid 1 test XLM](https://stellar.expert/explorer/testnet/tx/9092c2e70668aa2a549da6547934ab430691e61d4f462471a9d5f6063a4fea09). The seal at 6473287 preceded cutoff 6473288. Local browser runs also verified an early payout, a late seal at 6473224 after cutoff 6473222 and a missing seal at cutoff 6473230. These were separate from the CLI run below.

- Cloudflare smoke passed. Chrome desktop and narrow Firefox with reduced motion exercised navigation, live lookups, receipts, history behavior, FAQ, developer JSON and enrollment boundaries. Chrome also checked clipboard and offline recovery. Error cases covered invalid account types, malformed checksums, invalid and duplicate parameters, page sizes 1 and 50, zero, negative, 51, malformed cursor and unknown route.
- Fresh [binding](https://stellar.expert/explorer/testnet/tx/f32750dde6a6218b9c3135a883eeeb68ab6fe9e4625fffebec34f26a8aaa7b11) remained pending and duplicate binding was refused. A separate [seal](https://stellar.expert/explorer/testnet/tx/289f66f9006f9d81eeae9deb6e515dea012f0d55cd475c764071e255d27c9a75) survived storage extension unchanged. Registry negatives included missing state, wrong owner, stale proof, wrong key, repeat activation and sealed replacement.
- Fresh vault [claim](https://stellar.expert/explorer/testnet/tx/c8604956d67f8e6ec37965cc28f60f99d6233d1fca6ef01d0d182712b1916598) at 6472686 transferred 1 test XLM. Vault balance went from 3 to 2 and destination from 30 to 31. Early 6472677 preceded cutoff 6472681 and late 6472684 followed it. Seven events verified. Nine negative checks covered duplicate withdrawal, unauthorized and repeated freeze, withdrawal and deposit after freeze, late, missing, changed destination and replay. Rejections used real RPC simulation without submitting failed transactions.
- Encrypted backup round trip, wrong password and tampered backup passed separately. Installed extension approvals, phone hardware, clipboard denial, rapid input races and independent key-handling review remain manual. The original history outage was resolved by configuring the preview reader. No simulated extension results count toward this run.

Record browser, OS, origin, time, case ID, expected and observed behavior, public transaction or ledger, and a redacted screenshot. Stop on incorrect identity, payout, stale data represented as live or any secret disclosure.
