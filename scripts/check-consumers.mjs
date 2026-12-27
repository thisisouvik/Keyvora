import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import drill from "../evidence/phase4/drill.json" with { type: "json" };
import { inspectAccount } from "@keyvora/sdk/inspect";

const client = new Client({ name: "keyvora-acceptance", version: "1.0.0" });
await client.connect(
  new StdioClientTransport({
    command: process.execPath,
    args: ["apps/mcp/server.mjs"],
  }),
);
try {
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map((t) => t.name).sort(), [
    "compare_seal",
    "inspect_account",
  ]);
  const call = (name, args) => client.callTool({ name, arguments: args });
  const { early, late, missing } = drill.accounts;
  for (const [account, cutoff, timing] of [
    [early, drill.cutoff, "before"],
    [early, drill.seals.early, "at-or-after"],
    [missing, drill.cutoff, "no-seal"],
    [late, drill.cutoff, "at-or-after"],
  ]) {
    const response = await call("compare_seal", { account, cutoff });
    assert.equal(response.structuredContent?.timing, timing);
    assert.equal(response.structuredContent.account, account);
  }
  const direct = await inspectAccount(early);
  const single = await call("inspect_account", { account: early });
  assert.equal(single.structuredContent.commitment, direct.commitment);
  assert.equal(single.structuredContent.sealLedger, drill.seals.early);
  for (const args of [
    { account: "bad" },
    { account: early, cutoff: 0 },
    { account: early, cutoff: 4294967295 },
    { account: early, cutoff: 3, url: "extra" },
  ]) {
    assert.equal((await call("compare_seal", args)).isError, true);
  }
  console.log(
    "MCP stdio, live SDK comparison, timing boundaries and invalid inputs passed",
  );
} finally {
  await client.close();
}
