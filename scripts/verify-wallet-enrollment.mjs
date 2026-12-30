// Read public testnet evidence only. A match cannot identify a wallet extension.
import assert from "node:assert/strict";
import { hex, RegistryClient, registry } from "@keyvora/sdk/registry";
import { StrKey } from "@stellar/stellar-sdk";

const [owner, origin = "http://127.0.0.1:3112"] = process.argv.slice(2);
assert(
  StrKey.isValidEd25519PublicKey(owner) &&
    /^http:\/\/127\.0\.0\.1:\d+$/.test(origin),
  "Usage: node scripts/verify-wallet-enrollment.mjs PUBLIC_OWNER [LOOPBACK_ORIGIN]",
);
const client = new RegistryClient();
await client.checkDeployment();
const { record, ledger } = await client.lookup(owner);
console.log({
  ledger,
  status: record?.sealed ? "sealed" : record ? "pending" : "missing",
});
const response = await fetch(`${origin}/api/v1/accounts/${owner}/events`, {
  redirect: "error",
  signal: AbortSignal.timeout(20000),
});
assert(response.ok, "Indexed history unavailable");
const page = await response.json();
assert.equal(page.network, "testnet");
assert.equal(page.address, owner);
assert.equal(page.contract, registry.contract);
assert.equal(page.kind, "registry");
console.log({ indexedThrough: page.indexedThrough, gap: page.gap });
function incomplete(message) {
  console.error(message);
  process.exit(2);
}
if (!record) incomplete("No registration on the current testnet registry.");
assert.equal(page.gap, false, "History has a coverage gap");
for (const kind of ["bound", "sealed"]) {
  const stamp = record[kind];
  if (!stamp) incomplete("Binding verified. Waiting for the owner to seal.");
  if (page.indexedThrough < stamp.ledger)
    incomplete(
      "History has not reached this ledger. Retry after the next import.",
    );
  const entry = page.events.find(
    (e) => e.kind === kind && e.revision === String(record.nonce),
  );
  assert(entry, "Expected revision missing from recent history");
  assert.equal(entry.ledger, stamp.ledger);
  assert.equal(entry.commitment, hex(record.commitment));
  const hash = entry.transaction;
  assert.match(hash, /^[a-f0-9]{64}$/);
  const tx = await client.server.getTransaction(hash);
  assert.equal(tx.status, "SUCCESS");
  assert.equal(tx.ledger, stamp.ledger);
  const event = await client.event({ hash, ledger: tx.ledger }, owner, kind);
  assert.equal(event.id, entry.id);
  assert.deepEqual(event.record, {
    ...record,
    sealed: kind === "bound" ? null : record.sealed,
  });
  console.log({ kind, ledger: tx.ledger, hash });
}
console.log("Both indexed receipts match the current Stellar testnet record.");
