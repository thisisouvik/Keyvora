import assert from "node:assert/strict";
import drill from "../evidence/phase4/drill.json" with { type: "json" };

const base = new URL(process.argv[2] ?? "http://127.0.0.1:8787");
const request = (path) =>
  fetch(new URL(path, base), { signal: AbortSignal.timeout(20000) });

const pages = [
  ["/", "Recover a deposit"],
  ["/how-it-works", "How it works"],
  ["/recovery-drill", "Three accounts"],
  ["/developers", "Developer docs"],
  ["/developers/agents", "Coding agent guide"],
  ["/check-account", "Check account"],
  ["/dashboard", "Connect your wallet"],
  ["/recovery", "Recovery vault"],
  ["/faq", "FAQ"],
  ["/enroll", "Signing is restricted to local review"],
];
await Promise.all(
  pages.map(async ([path, title]) => {
    const response = await request(path);
    assert.equal(response.status, 200, path);
    assert.ok((await response.text()).includes(title), path);
  }),
);

const asset = await request("/dawn.webp");
assert.equal(asset.status, 200);
assert.match(asset.headers.get("content-type") ?? "", /^image\/webp/);

const invalid = await request("/api/v1/accounts/invalid/live");
assert.equal(invalid.status, 400);

const live = await request(`/api/v1/accounts/${drill.accounts.early}/live`);
assert.equal(live.status, 200, "Direct Stellar testnet lookup");
const receipt = await live.json();
assert.equal(receipt.network, "testnet");
assert.equal(receipt.contract, drill.registry);
assert.equal(receipt.record?.details.sealed.ledger, drill.seals.early);

console.log(
  "Worker routes, assets, address validation and live receipt passed.",
);
