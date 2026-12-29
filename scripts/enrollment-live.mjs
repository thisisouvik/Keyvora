import assert from "node:assert/strict";
import { Keypair } from "@stellar/stellar-sdk";
import { RegistryClient, hex, registry } from "@keyvora/sdk/registry";
import { createBackup } from "../apps/web/app/enroll/backup.ts";
import {
  prepareEnrollment,
  confirmEnrollment,
  verifyBackup,
  fingerprint,
} from "../apps/web/app/enroll/operations.ts";

if (!process.argv.includes("--live"))
  throw Error(
    "Pass --live to fund a disposable testnet account and submit three transactions.",
  );
const client = new RegistryClient();
await client.checkDeployment();
const signer = Keypair.random();
const address = signer.publicKey();
const password = crypto.randomUUID();
const first = await createBackup(address, password);
const next = await createBackup(address, password);
const fund = await fetch("https://friendbot.stellar.org/?addr=" + address, {
  signal: AbortSignal.timeout(30000),
});
assert(fund.ok, "Friendbot unavailable");
await fund.arrayBuffer();
await client.server.getAccountEntry(address);
assert.equal((await client.lookup(address)).record, null);
console.log(
  "Disposable testnet account",
  address,
  "registry",
  registry.contract,
);

async function submit(reviewed, backup, replace) {
  const key = await verifyBackup(
    address,
    backup.file,
    password,
    fingerprint(backup.publicKey),
  );
  const tx = await prepareEnrollment(
    client,
    address,
    reviewed,
    key,
    backup.file,
    password,
    replace,
  );
  assert.equal(tx.source, address);
  tx.sign(signer);
  const receipt = await client.submit(tx);
  const event = await confirmEnrollment(
    client,
    address,
    receipt,
    key,
    reviewed,
    !!reviewed && !replace,
  );
  const { record } = await client.lookup(address);
  assert.deepEqual(record, event);
  console.log(
    replace ? "Replaced" : reviewed ? "Sealed" : "Bound",
    receipt.hash,
    receipt.ledger,
    String(record.nonce),
  );
  return record;
}

const pending = await submit(null, first, false);
await assert.rejects(
  prepareEnrollment(
    client,
    address,
    pending,
    first.publicKey,
    first.file,
    password,
    true,
  ),
  /different key/,
);
const replaced = await submit(pending, next, true);
await assert.rejects(
  verifyBackup(address, first.file, password, hex(replaced.commitment)),
  /does not match/,
);
await assert.rejects(
  verifyBackup(
    address,
    next.file,
    crypto.randomUUID(),
    hex(replaced.commitment),
  ),
  /password/,
);
await assert.rejects(
  prepareEnrollment(
    client,
    address,
    pending,
    first.publicKey,
    first.file,
    password,
    false,
  ),
  /registry changed/,
);
const sealed = await submit(replaced, next, false);
assert(sealed.sealed);
await assert.rejects(
  prepareEnrollment(
    client,
    address,
    sealed,
    first.publicKey,
    first.file,
    password,
    true,
  ),
  /registry changed/,
);
assert.equal(
  fingerprint(
    await verifyBackup(address, next.file, password, hex(sealed.commitment)),
  ),
  hex(sealed.commitment),
);
console.log(
  "Old backup, wrong password, stale revision and sealed replacement rejected. Sealed backup verified.",
);
