# Keyvora SDK

Read the pinned Stellar testnet registry from an ESM application. The read checks the network and deployed registry code. No signing credentials are needed.

```js
import { inspectAccount } from "@keyvora/sdk/inspect";
console.log(await inspectAccount(process.argv[2], 6417679));
```

Pass a classic public account and optionally a historical cutoff ledger. Treat errors as unavailable. A seal at the cutoff is too late. Only the vault can authorize a claim. This prototype has no mainnet support.
