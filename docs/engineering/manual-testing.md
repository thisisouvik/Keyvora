# Keyvora manual acceptance test

[Engineering](README.md) · 27 December 2026 · Stellar testnet

Start in a clean Chrome profile at the [Cloudflare preview](https://keyvora-preview.souvikmandals10.workers.dev). Repeat on Firefox, then on a physical phone. Use only public addresses in the search box. Skip signing until the local wallet section. Mark each row pass, fail or blocked.

## Phase 9B · Read-only wallet session

Use the local review build. From the root run `npm run build` and then `node node_modules/next/dist/bin/next start apps/web -H 127.0.0.1 -p 3111`. In a second terminal run `node scripts/wallet-session.mjs http://127.0.0.1:3111` for clean-browser checks. This uses Chrome and Firefox without injected wallet responses.

In Chrome with Varial, Scopuly or Cactus Link installed, open [the local app](http://127.0.0.1:3111). Use a disposable testnet account. No funds, transaction approvals, signatures or backup files are needed for these steps.

1. Select **Connect wallet** (Wallet on narrow screens), then choose your wallet. If Varial opens in the sidebar, approve access there. Decline the first access request. Confirm there is no connected address.
2. Retry and approve public address access. Compare the full address in the panel with your wallet. Select **View dashboard**. Check the live result against the same public address in the CLI.
3. Reload and navigate to Developer docs in the same tab. Check that the connection returns without another permission prompt. Keyvora stores the wallet ID and public address for the tab. Stellar Wallets Kit also remembers selected wallet IDs in browser storage. This does not authenticate the user or prove ownership.
4. Switch disposable accounts in your wallet and refocus the page. Within 15 seconds the session should clear. Reconnect explicitly. Repeat with site permission revoked. On a different network the connection should fail with a testnet reminder. Never approve a signing request.
5. Return to testnet, reconnect, disconnect and reload. Confirm the header stays disconnected. For Cactus Link, remove site access in the extension. The public lookup URL may still show the previously viewed public record.
6. Check the separate local enrollment screen. Its transaction flow uses Varial and requires its own explicit confirmation. Stop before generating keys or signing.

## Phase 9C · Account dashboard

Start the production build on port 3111 using the Phase 9B command with the updated port. Open [Dashboard](http://127.0.0.1:3111/dashboard). For the browser checks run `node scripts/dashboard.mjs http://127.0.0.1:3111` from the root with the Neon reader configured.

1. Select **Choose a wallet** and approve public address access in a disposable testnet wallet. Verify the displayed provider and address. Compare the total testnet XLM balance and active signer count with the account on Stellar Expert. Use Copy address and Copy commitment to compare the full values. Compare the current record with the CLI. Reload the tab and check that the wallet is revalidated before the account appears.
2. Expand a history entry and inspect its Stellar Expert transaction. Compare its ledger and commitment with the registry. Use **Refresh** to retrieve a fresh live record and the first page of history. The index can lag behind the registry. Refresh also rereads the account balance. Verify the activity rows show only Keyvora registry events.
3. On the dashboard, open the connected wallet in the sidebar and select Disconnect. The account and history should disappear. Use **View public account** with the addresses below. Check the disconnected label and confirm the lookup clears on reload.
4. Disconnect the browser from the network and refresh a public record. Expect **Unavailable**. Reconnect and select **Retry**. Compare the resulting status with the live registry.

5. Open **Key details** and **Activity** from the sidebar. On phones use **Menu**. Confirm the selected page is highlighted and the account stays the same. Select **Overview** to see both panels together.
6. Open **Network status** before or after connecting. Compare the registry and vault checkpoints with the current health response. Select **Refresh status** and verify the contract links. Check that Esc closes the mobile menu and returns focus to Menu.

## Phase 9E · Recovery vault

Use the [local dashboard](http://127.0.0.1:3111/dashboard) with a funded disposable Varial testnet account and its sealed Keyvora backup. This workflow covers one deposit of 1 test XLM.

1. Open **Recovery vault**, select **Deploy vault** and review the account and fee. Approve in Varial and copy the contract address. Reload and inspect the vault with the original owner address and contract ID.
2. Deposit 1 test XLM. Use a separate vault to test **Withdraw to owner** before freezing.
3. Select **Freeze vault** only with a verified backup and password. Freezing is permanent. Check that the seal ledger precedes the cutoff.
4. To use another fee payer, disconnect the owner and connect a different funded Varial wallet. Reopen the vault with the original owner's public address. Enter a funded destination distinct from the owner. Select the backup, enter its password and review the destination, fee payer and fee before approving.
5. Confirm the destination received exactly 1 test XLM. Check the paid event and refresh the vault. A paid vault has no remaining claim action. After interrupted confirmation, reconnect the same payer and select **Check transaction** before retrying.

### Live receipts

On 29 December 2026, the owner sealed at ledger 6502810. A separate account paid the claim fee and the destination gained 10,000,000 stroops. Direct RPC confirmed the payment and transaction source.

| Action | Ledger | Transaction |
|---|---:|---|
| Deploy | 6502811 | [Vault creation](https://stellar.expert/explorer/testnet/tx/4c4d020c5865d118acdfce014b71a1813b823b6e8cd7666f4970d1db21fa5f9a) |
| Deposit | 6502814 | [Deposit](https://stellar.expert/explorer/testnet/tx/0840d7cfb1527c9801159327732cdb1c8d28193c52848bc5c92bc04dc19f9923) |
| Freeze | 6502817 | [Cutoff](https://stellar.expert/explorer/testnet/tx/84e915b3bcf5e5ab2d0de73e76970d1cd624320eb907cc9e87022f812ca552d2) |
| Claim | 6502823 | [Payment](https://stellar.expert/explorer/testnet/tx/92d35497e6db61973dcfcbba468755ecd4e4122e56001c40a1bee0f3edb9edf6) |

Inspect this vault with owner `GB32T66PMLNQJOLQMSXRC2OKC3ESH4IY5S6SZY2IEIRW73HANMVEI6JO` and contract `CBXSZWFRXJSGSW5OCVWU6ABHZGZTDOROKDRAUJHLIYG2VBBGK4TOMFZO`. The fee payer was `GC46YUNHPUFJYT6SEVDVITG3IFQZECA7QBPE4U2APTF3CB2U7Z2O45RP`.

Run `node scripts/recovery-live.mjs --live` to fund fresh disposable accounts and submit real testnet transactions with in-memory signers. For read-only browser checks, use `node scripts/recovery-browser.mjs http://127.0.0.1:3111 GCGT3QWFFFACGZQ3YR47P6VI7R242R6VMSGDLFSDLTWD3GTYF4F3KPKY CACESHORRA2W73RVLOISYYP7WDGUIVV2VAMPLODW2WD7UMDRILICQK7E` with the local build running.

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
| 08 | Go through How it works to Recovery drill. Open early, missing and late with Enter. Close each with Escape. | Compare addresses with the [recorded drill](../../evidence/phase4/drill.json). Early 6417675 precedes cutoff 6417679. Late 6417681 and missing are denied. These are recorded outcomes. |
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

For the current dashboard flow, follow [Phase 9D account management](browser-enrollment.md#phase-9d-account-management).

Use the [installed wallet walkthrough](browser-enrollment.md#installed-wallet-walkthrough) locally with a funded disposable single-signer Varial testnet account. Skip the simulated extension commands. Keep backup and password separate. Never share either.

1. Verify the network, address and contract. Download an encrypted backup. Close the session, reconnect and try an incorrect password. Correct restoration must reproduce the full fingerprint.
2. Decline binding and check status independently. Expect no new record. Switch accounts before approval and confirm a mismatch blocks the operation. Cancel if the wallet offers the wrong network or account.
3. Reconnect the original account. Approve binding once and reload. Expect pending. Restore the same backup and compare fingerprints again.
4. Only on the disposable account, accept the irreversible seal warning and approve activation. Open the receipt and compare with CLI status. Attempt replacement and expect refusal. If confirmation times out, read status before doing anything again.

## Reproduce the automated run

Use the pinned toolchain, installed Chrome and Playwright Firefox. Run from the repository root after installing dependencies. On Windows use `npm.cmd` if needed.

```sh
node scripts/smoke-cloudflare.mjs https://keyvora-preview.souvikmandals10.workers.dev
node scripts/real-user.mjs https://keyvora-preview.souvikmandals10.workers.dev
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
