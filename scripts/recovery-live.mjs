import assert from "node:assert/strict";
import { Keypair, Operation } from "@stellar/stellar-sdk";
import { RegistryClient } from "@keyvora/sdk/registry";
import { createBackup } from "../apps/web/app/enroll/backup.ts";
import {
  prepareEnrollment,
  confirmEnrollment,
} from "../apps/web/app/enroll/operations.ts";
import {
  inspectVault,
  prepareVault,
  verifyReceipt,
} from "../apps/web/app/recovery/vault.ts";

if (!process.argv.includes("--live"))
  throw Error("Use --live to run the disposable Stellar testnet vault test.");
const client = new RegistryClient();
await client.checkDeployment();
const signer = Keypair.random();
const owner = signer.publicKey();
const discovery = process.argv.includes("--discovery");
const destination = Keypair.random().publicKey();
const feeSigner = Keypair.random();
const payer = feeSigner.publicKey();
const password = crypto.randomUUID();
const backup = await createBackup(owner, password);
const fund = await fetch("https://friendbot.stellar.org/?addr=" + owner, {
  signal: AbortSignal.timeout(45000),
});
assert(fund.ok);
await fund.arrayBuffer();
console.log("Disposable account", owner);
if (!discovery) console.log("destination", destination);
async function send(tx, source = signer) {
  assert.equal(tx.source, source.publicKey());
  tx.sign(source);
  const receipt = await client.submit(tx);
  console.log(receipt.hash, receipt.ledger);
  return receipt;
}
const { TransactionBuilder } = await import("@stellar/stellar-sdk");
const { network } = await import("@keyvora/sdk");
if (!discovery)
  await send(
    new TransactionBuilder(await client.server.getAccount(owner), {
      fee: "1000",
      networkPassphrase: network.passphrase,
    })
      .addOperation(
        Operation.createAccount({ destination, startingBalance: "10" }),
      )
      .addOperation(
        Operation.createAccount({ destination: payer, startingBalance: "10" }),
      )
      .setTimeout(120)
      .build(),
  );
let binding = null;
for (const sealing of [false, true]) {
  const tx = await prepareEnrollment(
    client,
    owner,
    binding,
    backup.publicKey,
    backup.file,
    password,
    false,
  );
  binding = await confirmEnrollment(
    client,
    owner,
    await send(tx),
    backup.publicKey,
    binding,
    sealing,
  );
}
let state = null;
const claim = { destination, file: backup.file, password, payer };
async function action(name) {
  const tx = await prepareVault(
    client,
    owner,
    name,
    state,
    name === "claim" ? claim : undefined,
  );
  const receipt = await send(tx, name === "claim" ? feeSigner : signer);
  state = await verifyReceipt(
    client,
    owner,
    name,
    receipt,
    state?.id ?? "",
    name === "claim" ? destination : undefined,
  );
  console.log(name, state.id, state.cutoff, state.paidTo);
  assert.deepEqual(await inspectVault(client, owner, state.id), state);
}
await action("deploy");
await action("deposit");
if (discovery) {
  const first = state.id;
  state = null;
  await action("deploy");
  await action("deposit");
  assert.notEqual(state.id, first);
  await action("withdraw");
  assert.equal(state.paidTo, owner);
  console.log("Discovery evidence", {
    owner,
    funded: first,
    withdrawn: state.id,
  });
} else {
  await assert.rejects(
    prepareVault(client, owner, "claim", state, claim),
    /precede/,
  );
  const prior = state;
  await action("freeze");
  assert(state.seal < state.cutoff);
  await assert.rejects(
    prepareVault(client, owner, "withdraw", state),
    /frozen/,
  );
  await assert.rejects(prepareVault(client, owner, "freeze", prior), /changed/);
  await assert.rejects(
    prepareVault(client, owner, "claim", state, {
      ...claim,
      password: crypto.randomUUID(),
    }),
    /backup/,
  );
  await assert.rejects(
    prepareVault(client, owner, "claim", state, {
      ...claim,
      destination: owner,
    }),
    /different/,
  );
  const before = (await client.server.getAccountEntry(destination)).balance;
  console.log("Claim fee payer", payer);
  await action("claim");
  assert.equal(
    (await client.server.getAccountEntry(destination)).balance - before,
    10000000n,
  );
  await assert.rejects(
    prepareVault(client, owner, "claim", state, claim),
    /already been paid/,
  );
  console.log(
    "Confirmed 1 test XLM payout. Pre-freeze claim, frozen withdrawal, stale state, wrong password, self-payment and replay rejected.",
  );
}
