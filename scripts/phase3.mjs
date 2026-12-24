import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { ml_dsa65 } from "@noble/post-quantum/ml-dsa.js";
import { Address, Contract } from "@stellar/stellar-sdk";
import {
  RegistryClient,
  registry,
  bindOperation,
  activationOperation,
} from "@keyvora/sdk/registry";
import { enrollmentContext } from "@keyvora/sdk/enrollment";
import { loadProfile } from "../apps/cli/src/profile.ts";
import { prepare } from "./testnet.mjs";

process.env.KEYVORA_PASSWORD = randomBytes(32).toString("hex");
const name = `test-${randomBytes(5).toString("hex")}`;
const other = `${name}-payer`;
function cli(...args) {
  console.log(args[0]);
  const result = execFileSync(
    process.execPath,
    ["apps/cli/src/index.ts", ...args],
    { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] },
  );
  return JSON.parse(result);
}
const a = cli("keygen", name);
const b = cli("keygen", other);
const client = new RegistryClient();
const owner = a.owner;
const first = loadProfile(name);
const second = loadProfile(other);
const report = {
  owner,
  sponsor: b.owner,
  contract: registry.contract,
  rejections: [],
};
const contract = new Contract(registry.contract);
const addr = new Address(owner).toScVal();
async function reject(label, key, op, reason) {
  const tx = await prepare(key.signer, [op]);
  const sim = await client.server.simulateTransaction(tx, undefined, "enforce");
  console.log(label, sim.error?.split("\n")[0]);
  assert.match(sim.error ?? "", reason);
  report.rejections.push({
    label,
    ledger: sim.latestLedger,
    error: sim.error.split("\n")[0],
  });
}
function proof(key, record, message) {
  const sig = ml_dsa65.sign(message, key.secretKey, {
    context: enrollmentContext,
  });
  return activationOperation(owner, record, key.publicKey, sig);
}
assert.equal(cli("status", owner).status, "missing");
cli("fund", name);
cli("fund", other);
await reject("missing", first, contract.call("bump", addr), /Contract, #2/);
await reject(
  "wrong owner",
  second,
  bindOperation(owner, second.publicKey),
  /Auth/,
);
// Preserve the source-account authorization for the same bind after sealing.
// Enforce mode with an empty authorization list fails before the seal check.
const authorizedBind = await client.prepare(
  owner,
  bindOperation(owner, first.publicKey),
);
report.bind = cli("bind", name);
const pending = (await client.lookup(owner)).record;
const stale = proof(
  first,
  pending,
  await client.challenge(owner, pending, first.publicKey),
);
report.sameKey = cli("bind", name, "--replace");
assert.equal(report.sameKey.record.nonce, "2");
await reject("stale proof", first, stale, /Crypto/);
report.replacement = cli("bind", name, "--replace", "--key", other);
assert.equal(report.replacement.record.commitment, b.commitment);
assert.equal(report.replacement.record.nonce, "3");
await reject("wrong key", first, stale, /Contract, #4/);
const current = (await client.lookup(owner)).record;
const replay = proof(
  second,
  current,
  await client.challenge(owner, current, second.publicKey),
);
assert.equal(cli("status", owner).status, "pending");
report.activation = cli("activate", name, "--key", other);
await reject("second activation", first, replay, /Contract, #3/);
const overwrite = await client.server.simulateTransaction(
  authorizedBind,
  undefined,
  "enforce",
);
assert.match(overwrite.error ?? "", /Contract, #3/);
report.rejections.push({
  label: "sealed overwrite",
  ledger: overwrite.latestLedger,
  error: overwrite.error.split("\n")[0],
});
report.renewal = cli("bump", other, owner);
assert.ok(report.renewal.liveUntilLedger > report.activation.liveUntilLedger);
assert.deepEqual(report.renewal.record, report.activation.record);
const final = cli("status", owner);
assert.equal(final.status, "sealed");
assert.deepEqual(final.record, report.activation.record);
writeFileSync(
  `.keyvora/${name}-lifecycle.json`,
  `${JSON.stringify(report, null, 2)}\n`,
);
console.log(
  "Verified",
  owner,
  report.activation.receipt,
  report.renewal.liveUntilLedger,
);
