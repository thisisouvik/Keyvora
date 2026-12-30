// Public Stellar testnet inputs only. No wallet access, signing or submission.
import assert from "node:assert/strict";
import { StrKey, TransactionBuilder } from "@stellar/stellar-sdk";
import { network } from "@keyvora/sdk";
import { RegistryClient } from "@keyvora/sdk/registry";
import {
  inspectVault,
  prepareVault,
  verifyReceipt,
} from "../apps/web/app/recovery/vault.ts";

const [owner, contract, hash] = process.argv.slice(2);
assert(
  process.argv.length === 5 &&
    StrKey.isValidEd25519PublicKey(owner) &&
    StrKey.isValidContract(contract) &&
    /^[a-f0-9]{64}$/.test(hash),
  "Usage: node scripts/verify-wallet-claim.mjs PUBLIC_OWNER VAULT_ID CLAIM_HASH",
);

const client = new RegistryClient();
const result = await client.server.getTransaction(hash);
assert.equal(result.status, "SUCCESS", "Claim unavailable or unsuccessful");
const transaction = TransactionBuilder.fromXDR(
  result.envelopeXdr.toXDR("base64"),
  network.passphrase,
);
assert.equal(Buffer.from(transaction.hash()).toString("hex"), hash);
assert.equal(transaction.operations.length, 1);
const payer = transaction.source;
assert(
  StrKey.isValidEd25519PublicKey(payer) && payer !== owner,
  "The rehearsal requires a separate fee payer",
);
const { paidTo } = await inspectVault(client, owner, contract);
assert(
  paidTo && paidTo !== owner && paidTo !== payer,
  "The rehearsal requires a separate funded recipient",
);
const vault = await verifyReceipt(
  client,
  owner,
  "claim",
  { hash, ledger: result.ledger },
  contract,
  paidTo,
);
assert(
  vault.seal > 0 && vault.seal < vault.cutoff && vault.cutoff < result.ledger,
);

// Inspect the operation itself. Later transfers cannot affect this comparison.
const changes = result.resultMetaXdr.value.operations[0].changes;
const balances = [];
for (const change of changes) {
  const data = change.value.data;
  if (data?.type !== "account") continue;
  const account = data.account;
  if (
    StrKey.encodeEd25519PublicKey(account.accountId.ed25519.toBytes()) ===
    paidTo
  )
    balances.push([change.type, account.balance]);
}
assert.deepEqual(
  balances.map(([kind]) => kind),
  ["ledgerEntryState", "ledgerEntryUpdated"],
);
const increase = balances[1][1] - balances[0][1];
assert.equal(increase, 10_000_000n);
await assert.rejects(
  prepareVault(client, owner, "claim", vault),
  /already been paid/,
);
console.log({
  network: "testnet",
  owner,
  contract,
  hash,
  payer,
  paidTo,
  seal: vault.seal,
  freeze: vault.cutoff,
  claim: result.ledger,
  recipientIncreaseStroops: String(increase),
  repeatClaim: "blocked by client before signing",
});
