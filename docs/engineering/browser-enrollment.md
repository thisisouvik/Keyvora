# Phase 7 · Browser enrollment

[Engineering](README.md) / [manual test guide](../engineering/manual-testing.md)

**Local review only.** The browser integration uses `@stellar/varial-sdk` 7.0.0. The automated rehearsal uses the actual SDK with a simulated extension, a disposable signing account and the real testnet registry. An installed wallet walkthrough and independent key-handling review remain open. Keep hosted signing disabled.

## Reproduce the checks

From the root, use the pinned Node and npm versions with Chrome installed.

```sh
npm run lint
npm run typecheck
npm test
npm run build
node scripts/smoke.mjs
npm run test:ui
npm run test:enroll
```

The last command reads testnet without funding or submitting. To create a disposable Friendbot account and submit a real binding and seal, run `npm run test:enroll -- --live`. This test deliberately drops the first confirmation request. Expect a failed RPC request followed by a reload and a successful read. The script compares the final fingerprint to the independent CLI result. It overwrites local, ignored files `evidence/phase7/public.json` and `evidence/phase7/receipt.png`. The account is discarded after the rehearsal.

## Evidence from 25 December 2026

The browser restored the downloaded backup in a fresh Chrome context. It rejected the wrong passphrase for the network, a changed wallet account, an incorrect password, an unrelated key and a declined approval. A double click produced one binding signature. After interrupted confirmation the page reloaded, found the pending binding and restored the matching key. The CLI confirmed the seal at ledger **6,422,843** with fingerprint `b95f129d03f1edbaa2b44d5404fa74a8f65701971aa032b681c268e236df9413`.

```sh
npm run cli -- status GDEQV2EWPMDMWVO5UKKIMLGZO7T4V7ASXGZYRCU43KP6BFKDQX5JPRJO
```

This is a historical testnet result. Storage expiration or a network reset can affect later lookups.

## Phase 9D account management

The owner confirmed installed wallet connection. The signing walkthrough below remains a separate check. From the [local dashboard](http://127.0.0.1:3111/dashboard), connect a disposable funded single-signer Varial account. Select the action matching its registry state. Confirm the same address on the enrollment page. A changed selection, mismatched wallet, wrong network or stale revision blocks signing.

- **No binding**. Generate the encrypted file and restore it to check the fingerprint. Review the account, fee and binding operation in Varial. Rejecting the approval should leave the registry empty.
- **Pending**. Resume with the original file or choose **Replace pending key**. Generate and verify a new file, check both fingerprints and confirm replacement. The earlier backup should fail against the new revision. Cancel before signing to keep the original binding.
- **Seal**. Restore the current file, acknowledge permanence and check the activation in Varial. Confirm that the dashboard shows the sealed revision and that the receipt matches the CLI.
- **Sealed**. Select **Verify backup**, check the file and password, then repeat with an incorrect password. Verification reads the registry and decrypts the file locally. It requests no transaction. Replacement is unavailable.

The [live rehearsal](../../scripts/enrollment-live.mjs) runs with `node scripts/enrollment-live.mjs --live`. It funds a new testnet account and submits three transactions using an ephemeral signer. The browser checks use `node scripts/enrollment-browser.mjs http://127.0.0.1:3111 GD5LMQ4WVX3FNOIB4PKXOSFHWOULAOKT3SNO4OI36KMFF6PLZFT6ZEV5` with a clean profile and the Neon reader. Neither test injects a wallet response.

The 29 December 2026 run produced the following public receipts. The CLI confirmed revision 2 and the index caught up through ledger 6502488 with no reported gap.

| Action | Ledger | Testnet transaction |
|---|---:|---|
| Bind | 6502474 | [Revision 1](https://stellar.expert/explorer/testnet/tx/419d493f234b3e0b6659033a8a79dc79c2fd3dd38bb03e362c0808483a8ee63c) |
| Replace | 6502476 | [Revision 2](https://stellar.expert/explorer/testnet/tx/422cdb68fc21cad51df071d6cf4d1be4d59fd2062d89b8188e0133af0070ce51) |
| Seal | 6502478 | [Permanent proof](https://stellar.expert/explorer/testnet/tx/53291a088588ed94a3097b5c254ec90a00bd7b4364746a7e4076b0457064d820) |

## Installed wallet walkthrough

1. Run `npm run dev` and open `http://localhost:3000/enroll`. Record the browser and extension versions. Use only a funded disposable classic account with one signer on Stellar testnet.
2. Connect Varial. Verify the address and the registry against [the SDK pins](../../packages/sdk/src/registry.ts). Create a unique password and download the encrypted backup. Keep the password and file separate. Close the session.
3. Reconnect from a fresh session, restore the file and compare the full fingerprint. Reject the first approval. Verify no binding appeared. Recheck the account, function and fee in the wallet before approving the binding.
4. Refresh after binding. Restore again, read the loss warning, confirm it and approve the seal. A sealed key cannot be replaced. This proof alone cannot recover an account or authorize a vault payment.
5. Open the shareable receipt. Run `npm run cli -- status G_ADDRESS` with the public address and compare the registry, fingerprint, revision and seal ledger. Capture only the public result. Exclude password entry, backup files, wallet internals and raw requests.

## Key-handling review

- [Backup code](../../apps/web/app/enroll/backup.ts) uses Web Crypto with PBKDF2-HMAC-SHA-256, 600,000 iterations, a random 16-byte salt and AES-256-GCM with a random 12-byte IV. The encrypted data is a 32-byte ML-DSA-65 seed. Authenticated metadata binds the version, testnet passphrase, registry and account. [OWASP password guidance](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) informs the work factor.
- [Wallet checks](../../apps/web/app/enroll/wallet.ts) validate the active address and passphrase around approval, the signer, transaction hash and signature. [Enrollment](../../apps/web/app/enroll/form.tsx) checks deployment identity and the live challenge. Web Locks serialize submissions across tabs on the same origin. Only a public transaction hash and expiry keyed by account persist during uncertain confirmation. Recheck the live record before retrying.
- The Chrome test checks requests, console messages, cookies, local and session storage and IndexedDB for known password, Stellar secret, encoded backup and expanded private key values. No matching values or app API or Neon calls were observed during enrollment. Public proof data goes directly to testnet RPC. No Vercel deployment or production traffic was inspected.
- Before enabling hosted signing, independently inspect network destinations, storage, extension behavior and logs with disposable credentials. Check the seed lifecycle, password manager behavior and device compatibility. Buffers are cleared where practical. JavaScript strings, runtime copies and compromised extensions remain risks. Stop signing on any unexpected disclosure and retain the public viewer.
