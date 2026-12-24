import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { hash, rpc, scValToNative } from "@stellar/stellar-sdk";
import { network } from "@keyvora/sdk";
import { server, hex, evidenceDir } from "./testnet.mjs";

const read = (name) =>
  JSON.parse(readFileSync(`${evidenceDir}/${name}.json`, "utf8"));
const limits = read("limits");
const deployment = read("deployment");
const runs = Array.from({ length: 10 }, (_, i) => read(`run-${i + 1}`));
const live = process.argv.includes("--live");
assert.equal(new Set(runs.map((r) => r.owner)).size, 10);
assert.equal(new Set(runs.map((r) => r.commitment)).size, 10);
assert.equal(
  new Set(runs.flatMap((r) => [r.bind.hash, r.activate.hash])).size,
  20,
);
assert.deepEqual(
  read("vector").failures.map((f) => f.name),
  ["signature", "context", "network", "owner", "contract", "nonce"],
);
if (live) {
  assert.equal((await server.getNetwork()).passphrase, network.passphrase);
  assert.equal(
    hex(hash(await server.getContractWasmByContractId(deployment.contract))),
    deployment.wasmHash,
  );
}
async function verifyReceipt(run, stage) {
  const receipt = run[stage];
  const { metrics } = receipt;
  assert.ok(
    receipt.ledger >= limits.ledger && receipt.ledger <= limits.throughLedger,
  );
  assert.equal(receipt.charged.total, receipt.feeCharged);
  assert.ok(
    metrics.cpu_insn <= receipt.instructions &&
      receipt.instructions <= limits.instructions,
  );
  assert.ok(
    metrics.mem_byte <= limits.memoryBytes && receipt.txBytes <= limits.txBytes,
  );
  assert.ok(
    receipt.diskReadBytes <= limits.diskReadBytes &&
      receipt.writeBytes <= limits.writeBytes,
  );
  if (!live) return;
  const tx = await server.getTransaction(receipt.hash);
  assert.equal(tx.status, "SUCCESS");
  assert.equal(tx.ledger, receipt.ledger);
  assert.equal(tx.resultXdr.feeCharged.toString(), receipt.feeCharged);
  assert.equal(tx.envelopeXdr.toXDR().length, receipt.txBytes);
  const record = scValToNative(tx.returnValue);
  assert.equal(hex(record.key_hash), run.commitment);
  assert.equal(record.sealed[0], stage === "bind" ? "Pending" : "Sealed");
  const actual = rpc
    .inspectDiagnosticEvents(tx)
    .filter((e) => e.topics[0] === "core_metrics");
  assert.ok(actual.length);
  // Validator execution time varies by RPC backend. Compare deterministic counters.
  for (const event of actual) {
    const name = event.topics[1];
    if (name !== "invoke_time_nsecs")
      assert.equal(Number(event.data), metrics[name], name);
  }
}
for (const run of runs) {
  assert.ok(run.bind.ledger < run.activate.ledger);
  await Promise.all(
    ["bind", "activate"].map((stage) => verifyReceipt(run, stage)),
  );
  console.log("Verified", run.index, run.activate.hash);
}
for (const stage of ["bind", "activate"]) {
  const rows = runs.map((r) => r[stage]);
  const maximum = (fn) => Math.max(...rows.map(fn));
  console.log(stage, {
    cpu: maximum((r) => r.metrics.cpu_insn),
    reserved: maximum((r) => r.instructions),
    memory: maximum((r) => r.metrics.mem_byte),
    bytes: maximum((r) => r.txBytes),
    diskRead: maximum((r) => r.diskReadBytes),
    write: maximum((r) => r.writeBytes),
  });
}
console.table(
  runs.map(({ index, bind, activate: a }) => ({
    index,
    ledger: a.ledger,
    bindFee: bind.feeCharged,
    minFee: a.minResourceFee,
    charged: a.feeCharged,
    cpu: a.metrics.cpu_insn,
    memory: a.metrics.mem_byte,
    ms: a.confirmedMs,
  })),
);
