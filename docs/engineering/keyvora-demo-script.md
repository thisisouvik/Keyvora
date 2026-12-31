# Keyvora | Two-minute owner walkthrough

[Engineering](README.md) · [Wallet checks](browser-enrollment.md) · [Recovery steps](manual-testing.md)

The [published demo](https://youtu.be/Iqd21uXSAc0) follows a disposable browser drill. Its [transaction evidence](../../README.md#follow-the-1-test-xlm-in-the-video) and [sequence diagram](../architecture/06-architecture.md#what-moves-on-stellar) cover the same payout.

## Separate installed-wallet rehearsal

Record a new disposable Stellar testnet session in the local build with an installed Varial wallet. Keep the network and local build label in frame. Hide passwords, backups, file paths, notifications and wallet secrets. Record only safe transaction summaries and confirmed results. Mark time cuts. Replace every ledger and transaction reference with evidence from this run.

| Time | Screen and action | Narration |
| --- | --- | --- |
| 0–12s | Open the dashboard. Introduce the freeze policy. | If my wallet is compromised today, how can a vault tell which backup key I controlled yesterday? Keyvora gives the vault a timestamp it can check on Stellar. |
| 12–24s | Choose Varial and approve address access. Show a funded account without enrollment. | Connecting lets me read this public account. I still have to authorize registration. |
| 24–46s | Open Manage your key. Pause capture for backup creation and verification. Show bind approval, pending state and seal approval. | I keep my encrypted backup offline. My wallet authorizes a fingerprint. Then the registry checks that I control the corresponding signing key. Here's the ledger where it was sealed. |
| 46–65s | Open Recovery vault. Deploy, deposit one test XLM and freeze. Show the two ledgers. | For this drill I operate my own vault. I freeze ordinary withdrawals. Only this deposit is covered. My seal predates the freeze. |
| 65–89s | Choose a fresh funded destination. Restore the backup off camera. Review and approve the claim. Wait for confirmation. | The receipt alone cannot pay anyone. I need a fresh signature for this destination. The vault checks the proof and decides whether to release the deposit. |
| 89–104s | Open the transaction in Stellar Expert. Compare the recipient’s balance before and after using a separate fee payer. | The destination gained one test XLM. I recovered the deposit. My original Stellar account has not changed hands. |
| 104–114s | Switch to the separate recorded drill and show late and missing results. | In a separate drill, Stellar simulation rejected both a late seal and a missing seal. Neither rejection was submitted as a payment. |
| 114–120s | Show Developer docs and a live response for this account. | A wallet or issuer can verify the record independently and apply its own policy. |

If an approval fails, keep the result visible and resolve it before recording a success. Check playback in a signed-out browser before sharing. Never present a prerecorded receipt as the result of a new wallet action.
