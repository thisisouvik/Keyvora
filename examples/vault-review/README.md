# Vault review

Copy this folder outside the Keyvora workspace. Use Node 24.19.x and install the published SDK in the copied folder.

```sh
npm install --ignore-scripts @keyvora/sdk@0.1.0
node review.mjs GB32T66PMLNQJOLQMSXRC2OKC3ESH4IY5S6SZY2IEIRW73HANMVEI6JO CBXSZWFRXJSGSW5OCVWU6ABHZGZTDOROKDRAUJHLIYG2VBBGK4TOMFZO
```

Keep the example's package.json alongside the script. Its Axios override applies the tested patch to the Stellar dependency. Run `npm audit --omit=dev` after installing.

The command reads the pinned Stellar testnet registry and a single-deposit recovery vault. It prints JSON with the owner, seal, cutoff, amount in stroops, payout state and destination. Exit 0 means payment observed, 1 means a verified unpaid state and 2 means invalid input or unavailable verification. The example uses a real paid vault. A testnet reset or expired ledger entry can make its state unavailable.

For a different vault, pass the original owner's public account and the vault's contract address. The client requires no wallet, secret, API key or database. A timing check alone cannot authorize payment.
