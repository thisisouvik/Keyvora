import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:net";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { writeFileSync } from "node:fs";
import { RegistryClient } from "@keyvora/sdk/registry";
import drill from "../evidence/phase4/drill.json" with { type: "json" };
const { early, missing, late } = drill.accounts;
const path = `/accounts/${early}`;
const examples = {};
for (const online of [true, false]) {
  const probe = createServer();
  probe.listen(0, "127.0.0.1");
  await once(probe, "listening");
  const { port } = probe.address();
  await new Promise((done) => probe.close(done));
  const require = createRequire(resolve("apps/web/package.json"));
  const env = {
    ...process.env,
    DATABASE_URL: online
      ? process.env.DATABASE_URL
      : "postgresql://keyvora_reader:fake@unreachable.invalid/neondb",
  };
  delete env.MIGRATION_DATABASE_URL;
  delete env.IMPORT_DATABASE_URL;
  delete env.KEYVORA_PASSWORD;
  const server = spawn(
    process.execPath,
    [
      require.resolve("next/dist/bin/next"),
      "start",
      "-H",
      "127.0.0.1",
      "-p",
      String(port),
    ],
    { cwd: resolve("apps/web"), env, stdio: "inherit" },
  );
  const closed = once(server, "exit");
  const base = `http://127.0.0.1:${port}`;
  const get = async (route, status = 200) => {
    const response = await fetch(`${base}/api/v1${route}`);
    assert.equal(
      response.status,
      status,
      `${route} returned ${response.status}`,
    );
    const value = await response.json();
    assert.doesNotMatch(
      JSON.stringify(value),
      /postgresql|neon\.tech|PASSWORD|stack/i,
    );
    return value;
  };
  try {
    for (let i = 0; i < 60; i++) {
      try {
        await fetch(base);
        break;
      } catch {
        await delay(250);
      }
    }
    if (!online) {
      for (const route of [path, `${path}/events`, "/health"])
        examples.outage = await get(route, 503);
      const client = new RegistryClient();
      await client.checkDeployment();
      assert.ok((await client.lookup(early)).record.sealed);
      console.log("Outage and independent RPC verification passed");
      continue;
    }
    examples.health = await get("/health");
    assert.equal(examples.health.streams.length, 2);
    examples.account = await get(path);
    assert.equal(examples.account.status, "sealed");
    assert.equal((await get(`/accounts/${missing}`)).status, "unknown");
    const first = await get(`${path}/events?limit=1`);
    assert.ok(first.nextCursor);
    examples.history = first;
    const second = await get(`${path}/events?cursor=${first.nextCursor}`);
    assert.ok(first.events[0].id > second.events[0].id);
    assert.equal(second.nextCursor, null);
    for (const route of [
      "/accounts/invalid",
      `/accounts/${late}/events?cursor=${first.nextCursor}`,
      ...[
        "limit=51",
        "limit=0",
        "limit=-1",
        "limit=20&limit=1",
        "cursor=bad",
        "cursor=",
      ].map((q) => `${path}/events?${q}`),
    ])
      await get(route, 400);
    let limited = false;
    for (let i = 0; i < 125; i++) {
      if ((await fetch(`${base}/api/v1/accounts/invalid`)).status === 429) {
        limited = true;
        break;
      }
    }
    assert.ok(limited);
    console.log("Reads, pagination, validation and rate limiting passed");
  } finally {
    server.kill();
    await closed;
  }
}
writeFileSync(
  "evidence/phase5/responses.json",
  `${JSON.stringify(examples, (key, value) => (["contract", "address", "commitment", "transaction"].includes(key) ? "[masked]" : value), 2)}\n`,
);
