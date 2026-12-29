import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:net";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const probe = createServer();
probe.listen(0, "127.0.0.1");
await once(probe, "listening");
const { port } = probe.address();
await new Promise((done) => probe.close(done));
const require = createRequire(resolve("apps/web/package.json"));
const server = spawn(process.execPath, [
  require.resolve("next/dist/bin/next"), "start", "-H", "127.0.0.1", "-p", String(port),
], { cwd: resolve("apps/web"), stdio: "inherit" });
const closed = once(server, "exit");
try {
  const deadline = Date.now() + 60000;
  let response;
  while (Date.now() < deadline && server.exitCode === null) {
    try {
      response = await fetch(`http://127.0.0.1:${port}/`, { signal: AbortSignal.timeout(5000) });
      break;
    } catch {
      await delay(300);
    }
  }
  assert.equal(response?.status, 200);
  const html = await response.text();
  assert.match(html, /Recover a deposit/);
  assert.match(html, /Stellar testnet/);
  console.log("HTTP smoke passed for Keyvora on Stellar testnet.");
} finally {
  server.kill();
  await closed;
}
