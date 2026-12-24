import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Asset, hash, scValToNative } from "@stellar/stellar-sdk";
import { network } from "@keyvora/sdk";
import { registry, RegistryClient } from "@keyvora/sdk/registry";
import { server, hex } from "./testnet.mjs";

const report = JSON.parse(
  readFileSync(
    process.argv.slice(2).find((arg) => arg !== "--live") ??
      "evidence/phase4/drill.json",
    "utf8",
  ),
);
const { accounts, transactions, ordinary, seals, vaults, cutoff, drill } =
  report;
assert.equal(report.verified, true);
assert.equal(report.network, network.name);
assert.equal(report.registry, registry.contract);
assert.equal(report.asset, Asset.native().contractId(network.passphrase));
assert.equal(cutoff, transactions.freeze.ledger);
assert.equal(seals.early, transactions.earlyActivate.ledger);
assert.equal(seals.late, transactions.lateActivate.ledger);
assert.ok(seals.early < cutoff && seals.late > cutoff);
assert.equal(seals.missing, null);
const amount = BigInt(report.amount);
assert.equal(
  BigInt(ordinary.after) -
    BigInt(ordinary.before) +
    BigInt(transactions.ordinaryWithdrawal.feeCharged),
  amount,
);
assert.equal(BigInt(report.before.vault), amount * 3n);
assert.deepEqual(report.before, report.afterDenials);
assert.deepEqual(report.afterClaim, report.afterReplay);
assert.equal(
  BigInt(report.before.vault) - BigInt(report.afterClaim.vault),
  amount,
);
assert.equal(
  BigInt(report.afterClaim.recipient) - BigInt(report.before.recipient),
  amount,
);
for (const [attempt, expected] of Object.entries({
  duplicateWithdrawal: "#4",
  unauthorizedFreeze: "Auth",
  repeatFreeze: "#2",
  depositAfterCutoff: "#2",
  withdrawAfterCutoff: "#2",
  missing: "#6",
  late: "#7",
  changedDestination: "Crypto",
  replay: "#4",
})) {
  assert.ok(report.rejected[attempt].error.includes(expected), attempt);
}
console.log(
  "Verified cutoff, three outcomes, exact balance changes and nine denials.",
);
if (process.argv.includes("--live")) {
  await new RegistryClient(server).checkDeployment();
  assert.equal(
    hex(hash(await server.getContractWasmByContractId(drill))),
    report.wasmHash,
  );
  const events = await server.getEvents({
    startLedger: transactions.deploy.ledger,
    endLedger: transactions.claim.ledger + 1,
    filters: [{ type: "contract", contractIds: [drill] }],
  });
  function check(label, kind, id, data) {
    const receipt = transactions[label];
    const event = events.events.find((e) => e.txHash === receipt.hash);
    assert.equal(event?.contractId?.toString(), drill);
    assert.equal(event.ledger, receipt.ledger);
    assert.deepEqual(
      event.topic.map((t) => scValToNative(t)),
      id ? [kind, BigInt(id)] : [kind],
    );
    assert.deepEqual(scValToNative(event.value), data);
  }
  check("ordinaryDeposit", "deposited", ordinary.id, {
    owner: accounts.missing,
    amount,
  });
  check("ordinaryWithdrawal", "paid", ordinary.id, {
    destination: accounts.missing,
    amount,
  });
  for (const [role, id] of Object.entries(vaults))
    check(`${role}Deposit`, "deposited", id, { owner: accounts[role], amount });
  check("freeze", "frozen", null, { cutoff });
  check("claim", "paid", vaults.early, {
    destination: accounts.destination,
    amount,
  });
  assert.equal(events.events.length, 7);
  console.log(
    "RPC verified the registry and drill Wasm hashes and all seven vault events.",
  );
}
