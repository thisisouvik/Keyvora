import assert from "node:assert/strict";
import { registry } from "@keyvora/sdk/registry";
import { inspectAccount } from "@keyvora/sdk/inspect";
import drill from "../../evidence/phase4/drill.json" with { type: "json" };

const base = "https://keyvora-preview.souvikmandals10.workers.dev/api/v1";
async function get(path) {
  const response = await fetch(base + path, {
    redirect: "error",
    signal: AbortSignal.timeout(30000),
  });
  assert.equal(response.status, 200);
  return response.json();
}
try {
  const address = drill.accounts.early;
  const [health, receipt, direct] = await Promise.all([
    get("/health"),
    get(`/accounts/${address}/live`),
    inspectAccount(address),
  ]);
  assert.equal(receipt.network, "testnet");
  assert.equal(health.network, "testnet");
  assert.equal(receipt.contract, registry.contract);
  assert.equal(receipt.record.details.sealed.ledger, direct.sealLedger);
  assert.equal(direct.sealLedger, drill.seals.early);
  assert.equal(health.streams.length, 2);
  assert(Number.isSafeInteger(health.head));
  const lag = {};
  for (const contract of [registry.contract, drill.drill]) {
    const row = health.streams.find((s) => s.contract === contract);
    assert(Number.isSafeInteger(row.indexedThrough));
    lag[row.kind] = health.head - row.indexedThrough;
  }
  const degraded =
    health.degraded !== false ||
    health.streams.some(
      (s) =>
        s.gap !== false || !s.lastImport || lag[s.kind] < 0 || lag[s.kind] > 60,
    );
  console.log(
    JSON.stringify({
      checkedAt: new Date().toISOString(),
      head: health.head,
      lag,
      degraded,
    }),
  );
  if (degraded) process.exitCode = 1;
} catch {
  console.error(
    "Preview unavailable or receipt mismatch. Check RPC, deployment and reader.",
  );
  process.exitCode = 2;
}
