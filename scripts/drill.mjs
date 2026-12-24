import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import {
  Address,
  Asset,
  Contract,
  Keypair,
  Operation,
  hash,
  nativeToScVal,
  scValToNative,
  xdr,
} from "@stellar/stellar-sdk";
import { ml_dsa65 } from "@noble/post-quantum/ml-dsa.js";
import { network } from "@keyvora/sdk";
import {
  activationOperation,
  bindOperation,
  registry,
  RegistryClient,
} from "@keyvora/sdk/registry";
import { enrollmentContext } from "@keyvora/sdk/enrollment";
import { setup, server, prepare, invoke, send, hex } from "./testnet.mjs";

const client = new RegistryClient(server);
const addr = (s) => new Address(s).toScVal();
const u64 = (n) => nativeToScVal(n, { type: "u64" });
const asset = Asset.native().contractId(network.passphrase);
const token = new Contract(asset);
const amount = 10000000n;
const wasm = readFileSync("target/wasm32v1-none/release/keyvora_drill.wasm");
const wasmHash = hash(wasm);
assert.equal(
  hex(wasmHash),
  "b8ffd0cba70c43a3303127fdadfce6d45351b03ddf7ca8c8fc46d6d535d649dd",
);
await client.checkDeployment();
assert.equal(
  (await server.getContractInstance(asset)).executable.type,
  "contractExecutableStellarAsset",
);
const operator = await setup();
const [early, missing, late, destination] = Array.from({ length: 4 }, () =>
  Keypair.random(),
);
const target = destination.publicKey();
const accounts = {
  operator: operator.publicKey(),
  early: early.publicKey(),
  missing: missing.publicKey(),
  late: late.publicKey(),
  destination: target,
};
const report = {
  network: network.name,
  registry: registry.contract,
  asset,
  unit: "stroops of test XLM",
  amount,
  accounts,
  wasmHash: hex(wasmHash),
  transactions: {},
  rejected: {},
};
const output = `.keyvora/drill-${accounts.operator}.json`;
mkdirSync(".keyvora", { recursive: true });
function persist() {
  writeFileSync(
    output,
    `${JSON.stringify(report, (_, v) => (typeof v === "bigint" ? String(v) : v), 2)}\n`,
  );
}
async function submit(label, key, op) {
  const { value, receipt } = await invoke(key, op);
  report.transactions[label] = receipt;
  console.log(label, receipt.ledger);
  persist();
  return value;
}
const funding = await prepare(
  operator,
  [early, missing, late, destination].map((k) =>
    Operation.createAccount({
      destination: k.publicKey(),
      startingBalance: "30",
    }),
  ),
);
report.transactions.funding = (await send(operator, funding)).receipt;
assert.equal(
  hex(await submit("upload", operator, Operation.uploadContractWasm({ wasm }))),
  hex(wasmHash),
);
const drillId = await submit(
  "deploy",
  operator,
  Operation.createCustomContract({
    address: new Address(accounts.operator),
    wasmHash,
    constructorArgs: [registry.contract, asset, accounts.operator].map(addr),
  }),
);
report.drill = drillId;
console.log("Drill", drillId, output);
persist();
const drill = new Contract(drillId);

async function simulate(op, authMode) {
  const tx = await prepare(operator, [op]);
  return server.simulateTransaction(tx, undefined, authMode);
}
async function read(op) {
  const sim = await simulate(op);
  if (sim.error) throw Error(sim.error.slice(0, 200));
  return scValToNative(sim.result.retval);
}
async function deny(label, op, expected, signer = operator) {
  const tx = await prepare(signer, [op]);
  const sim = await server.simulateTransaction(tx, undefined, "enforce");
  assert.match(
    sim.error ?? "",
    expected,
    `${label} ${sim.error?.slice(0, 120)}`,
  );
  report.rejected[label] = {
    ledger: sim.latestLedger,
    error: sim.error.split("\n")[0],
  };
  console.log("Denied", label);
  persist();
}
const get = (id) => read(drill.call("get", u64(id)));
const balance = (address) => read(token.call("balance", addr(address)));
async function enroll(key, label) {
  const owner = key.publicKey();
  const { secretKey, publicKey } = ml_dsa65.keygen();
  const bound = await submit(
    `${label}Bind`,
    key,
    bindOperation(owner, publicKey),
  );
  const { record } = await client.lookup(owner);
  assert.equal(record.nonce, bound.nonce);
  const signature = ml_dsa65.sign(
    await client.challenge(owner, record, publicKey),
    secretKey,
    { context: enrollmentContext },
  );
  const result = await submit(
    `${label}Activate`,
    key,
    activationOperation(owner, record, publicKey, signature),
  );
  assert.equal(result.sealed[0], "Sealed");
  return { secretKey, publicKey, ledger: result.sealed[1].ledger };
}
const config = await read(drill.call("config"));
assert.equal(config.operator, accounts.operator);
assert.equal(config.asset, asset);
assert.equal(config.registry, registry.contract);
assert.equal(
  hex(hash(await server.getContractWasmByContractId(drillId))),
  report.wasmHash,
);
const deposit = (who) =>
  drill.call("deposit", addr(who), nativeToScVal(amount, { type: "i128" }));
const withdraw = (id) => drill.call("withdraw", u64(id));
const pre = await submit("ordinaryDeposit", missing, deposit(accounts.missing));
const before = await balance(accounts.missing);
await submit("ordinaryWithdrawal", missing, withdraw(pre));
const after = await balance(accounts.missing);
const fee = BigInt(report.transactions.ordinaryWithdrawal.feeCharged);
assert.equal(after - before + fee, amount);
assert.equal(await balance(drillId), 0n);
report.ordinary = { id: pre, before, after, fee };
await deny("duplicateWithdrawal", withdraw(pre), /Contract, #4/);
// Each deposit writes the next sequential vault key. Simulate after the prior commit.
const earlyProof = await enroll(early, "early");
const missingId = await submit(
  "missingDeposit",
  missing,
  deposit(accounts.missing),
);
const lateId = await submit("lateDeposit", late, deposit(accounts.late));
const earlyId = await submit("earlyDeposit", early, deposit(accounts.early));
report.vaults = { early: earlyId, missing: missingId, late: lateId };
assert.equal(await balance(drillId), 3n * amount);
await deny("unauthorizedFreeze", drill.call("freeze"), /Auth/, missing);
const cutoff = await submit("freeze", operator, drill.call("freeze"));
assert.equal(cutoff, report.transactions.freeze.ledger);
report.cutoff = cutoff;
const lateProof = await enroll(late, "late");
assert.ok(earlyProof.ledger < cutoff && lateProof.ledger > cutoff);
report.seals = {
  early: earlyProof.ledger,
  missing: null,
  late: lateProof.ledger,
};
assert.equal((await client.lookup(accounts.missing)).record, null);
const createProof = (id, owner, keys) => {
  const message = xdr.ScVal.scvVec([
    nativeToScVal(hash(Buffer.from(network.passphrase))),
    addr(drillId),
    addr(registry.contract),
    u64(id),
    addr(owner),
    addr(asset),
    nativeToScVal(amount, { type: "i128" }),
    addr(target),
    nativeToScVal(cutoff, { type: "u32" }),
    u64(1n),
  ]).toXDR();
  const sig = ml_dsa65.sign(message, keys.secretKey, {
    context: Buffer.from("keyvora:claim:v1"),
  });
  keys.secretKey.fill(0);
  return (to = target) =>
    drill.call(
      "claim",
      u64(id),
      addr(to),
      nativeToScVal(keys.publicKey),
      nativeToScVal(sig),
    );
};
const claim = createProof(earlyId, accounts.early, earlyProof);
const absent = createProof(missingId, accounts.missing, ml_dsa65.keygen());
const tardy = createProof(lateId, accounts.late, lateProof);
async function snapshot() {
  const [vault, recipient] = await Promise.all([
    balance(drillId),
    balance(target),
  ]);
  return { vault, recipient };
}
report.before = await snapshot();
await Promise.all([
  deny("repeatFreeze", drill.call("freeze"), /Contract, #2/),
  deny("withdrawAfterCutoff", withdraw(earlyId), /Contract, #2/),
  deny("depositAfterCutoff", deposit(accounts.early), /Contract, #2/),
]);
await Promise.all([
  deny("missing", absent(), /Contract, #6/),
  deny("late", tardy(), /Contract, #7/),
  deny("changedDestination", claim(accounts.operator), /Crypto/),
]);
report.afterDenials = await snapshot();
assert.deepEqual(report.afterDenials, report.before);
await submit("claim", operator, claim());
report.afterClaim = await snapshot();
assert.equal(report.before.vault - report.afterClaim.vault, amount);
assert.equal(report.afterClaim.recipient - report.before.recipient, amount);
await deny("replay", claim(), /Contract, #4/);
report.afterReplay = await snapshot();
assert.deepEqual(report.afterReplay, report.afterClaim);
for (const [role, id] of Object.entries(report.vaults)) {
  const v = await get(id);
  assert.equal(v.owner, accounts[role]);
  assert.equal(v.amount, amount);
  if (role === "early") assert.equal(v.paid_to, target);
  else assert.ok(v.paid_to == null);
}
report.verified = true;
persist();
console.log(
  "Verified",
  report.seals,
  report.before,
  report.afterReplay,
  output,
);
