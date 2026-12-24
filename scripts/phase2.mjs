import assert from "node:assert/strict";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { ml_dsa65 } from "@noble/post-quantum/ml-dsa.js";
import {
  Address,
  Contract,
  Keypair,
  Operation,
  StrKey,
  hash,
  nativeToScVal,
  rpc,
  scValToNative,
  xdr,
} from "@stellar/stellar-sdk";
import { network } from "@keyvora/sdk";
import {
  enrollmentBytes,
  enrollmentContext,
  verifyEnrollment,
} from "@keyvora/sdk/enrollment";
import {
  server,
  setup,
  prepare,
  send,
  hex,
  evidenceDir as dir,
} from "./testnet.mjs";

const deployment = JSON.parse(readFileSync(`${dir}/deployment.json`, "utf8"));
const contract = new Contract(deployment.contract);
const save = (name, data) =>
  writeFileSync(`${dir}/${name}.json`, `${JSON.stringify(data, null, 2)}\n`);
const read = (file) => JSON.parse(readFileSync(file, "utf8"));

async function limits() {
  const keys = ["Compute", "LedgerCost", "Bandwidth"].map((s) =>
    xdr.LedgerKey.configSetting(
      new xdr.LedgerKeyConfigSetting({
        configSettingId: xdr.ConfigSettingId[`configSettingContract${s}V0`],
      }),
    ),
  );
  const { entries, latestLedger } = await server.getLedgerEntries(...keys);
  const settings = Object.assign(
    {},
    ...entries.map((e) => e.val.configSetting),
  );
  return {
    ledger: latestLedger,
    instructions: Number(settings.contractCompute.txMaxInstructions),
    memoryBytes: settings.contractCompute.txMemoryLimit,
    txBytes: settings.contractBandwidth.txMaxSizeBytes,
    diskReadBytes: settings.contractLedgerCost.txMaxDiskReadBytes,
    writeBytes: settings.contractLedgerCost.txMaxWriteBytes,
  };
}

async function simulate(key, operation) {
  const tx = await prepare(key, [operation]);
  const sim = await server.simulateTransaction(tx);
  if (sim.error) throw Error(sim.error.slice(0, 300));
  return { tx, sim, value: scValToNative(sim.result.retval) };
}

async function transact(key, operation) {
  const { tx, sim } = await simulate(key, operation);
  const { receipt, value, result } = await send(key, tx, sim);
  receipt.metrics = Object.fromEntries(
    rpc
      .inspectDiagnosticEvents(result)
      .filter((e) => e.topics[0] === "core_metrics")
      .map((e) => [e.topics[1], Number(e.data)]),
  );
  receipt.charged = rpc.inspectChargedFees(result).charged;
  return { receipt, value };
}

async function enroll(key, index) {
  const owner = key.publicKey();
  const address = new Address(owner).toScVal();
  const { secretKey, publicKey } = ml_dsa65.keygen();
  const commitment = hash(publicKey);
  const binding = await transact(
    key,
    contract.call("bind", address, nativeToScVal(commitment)),
  );
  const input = {
    owner,
    contract: deployment.contract,
    passphrase: network.passphrase,
    commitment,
    nonce: 1n,
  };
  const { value: challenge } = await simulate(
    key,
    contract.call("challenge", address),
  );
  const message = enrollmentBytes(input);
  assert.equal(hex(challenge), hex(message));
  const sign = (data, context = enrollmentContext) =>
    ml_dsa65.sign(data, secretKey, { context });
  const signature = sign(message);
  assert.ok(verifyEnrollment(input, publicKey, signature));
  const operation = (sig) =>
    contract.call(
      "activate",
      address,
      nativeToScVal(publicKey),
      nativeToScVal(sig),
    );
  const failures = [];
  if (index === 1) {
    const flipped = signature.slice();
    flipped[0] ^= 1;
    const variants = {
      signature: flipped,
      context: sign(message, new TextEncoder().encode("keyvora:claim:v1")),
      network: sign(
        enrollmentBytes({ ...input, passphrase: "Different network" }),
      ),
      owner: sign(enrollmentBytes({ ...input, owner: deployment.source })),
      contract: sign(
        enrollmentBytes({
          ...input,
          contract: StrKey.encodeContract(new Uint8Array(32)),
        }),
      ),
      nonce: sign(enrollmentBytes({ ...input, nonce: 2n })),
    };
    for (const [name, sig] of Object.entries(variants)) {
      const response = await server.simulateTransaction(
        await prepare(key, [operation(sig)]),
      );
      assert.ok(response.error, `Unexpected success for ${name}`);
      console.log(name, response.error.slice(0, 125));
      assert.match(
        response.error,
        /Crypto, InvalidInput|signature verification failed|invalid signature/i,
      );
      failures.push({
        name,
        ledger: response.latestLedger,
        error: response.error.split("\n")[0].slice(0, 180),
      });
    }
    const pending = await simulate(key, contract.call("get", address));
    assert.equal(pending.value.sealed[0], "Pending");
  }
  secretKey.fill(0);
  const activation = await transact(key, operation(signature));
  const { value: record } = await simulate(key, contract.call("get", address));
  assert.equal(record.sealed[0], "Sealed");
  assert.equal(record.sealed[1].ledger, activation.receipt.ledger);
  assert.equal(hex(record.key_hash), hex(commitment));
  assert.equal(record.nonce, 1n);
  if (index === 1) {
    save("vector", {
      owner,
      contract: input.contract,
      passphrase: input.passphrase,
      nonce: "1",
      context: "keyvora:v1",
      commitment: hex(commitment),
      publicKey: hex(publicKey),
      message: hex(message),
      signature: hex(signature),
      failures,
      activationHash: activation.receipt.hash,
    });
    console.log(activation.receipt);
  }
  const run = {
    index,
    owner,
    commitment: hex(commitment),
    bind: binding.receipt,
    activate: activation.receipt,
  };
  save(`run-${index}`, run);
  console.log("Sealed", index, run.activate.ledger);
}

const missing = Array.from({ length: 10 }, (_, i) => i + 1).filter(
  (i) => !existsSync(`${dir}/run-${i}.json`),
);
if (!missing.length && read(`${dir}/limits.json`).throughLedger) {
  console.log(
    "Benchmark already complete. Use scripts/verify-phase2.mjs to review it.",
  );
  process.exit(0);
}
if (missing.length) {
  const source = await setup();
  const wasm = await server.getContractWasmByContractId(deployment.contract);
  assert.equal(hex(hash(wasm)), deployment.wasmHash);
  if (!existsSync(`${dir}/limits.json`)) save("limits", await limits());
  if (missing.includes(1)) await enroll(source, missing.shift());
  if (missing.length) {
    const owners = missing.map(() => Keypair.random());
    const tx = await prepare(
      source,
      owners.map((key) =>
        Operation.createAccount({
          destination: key.publicKey(),
          startingBalance: "20",
        }),
      ),
    );
    await send(source, tx);
    for (let i = 0; i < owners.length; i += 3) {
      const results = await Promise.allSettled(
        owners.slice(i, i + 3).map((key, j) => enroll(key, missing[i + j])),
      );
      for (const result of results)
        if (result.status === "rejected") throw result.reason;
    }
  }
}
const end = await limits();
const start = read(`${dir}/limits.json`);
for (const k of Object.keys(end))
  if (k !== "ledger") assert.equal(start[k], end[k]);
save("limits", { ...start, throughLedger: end.ledger });
