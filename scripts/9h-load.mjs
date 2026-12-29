import assert from "node:assert/strict";
import { vaultOwner } from "../apps/web/app/recovery/example.ts";

const url = new URL(process.argv[2]);
assert(["127.0.0.1", "127.0.0.2", "localhost"].includes(url.hostname));
const base = url.origin + "/api/v1";
const invalid = base + "/accounts/invalid/live";
const read = (path, ip) =>
  fetch(path, {
    headers: { "CF-Connecting-IP": ip },
    signal: AbortSignal.timeout(12000),
  });
const first = "192.0.2.1";
const second = "192.0.2.2";
for (const concurrency of [1, 5, 10]) {
  const times = [];
  const codes = [];
  for (let i = 0; i < 10; i += concurrency) {
    await Promise.all(
      Array.from({ length: concurrency }, async () => {
        const start = performance.now();
        const response = await read(invalid, first);
        await response.text();
        times.push(performance.now() - start);
        codes.push(response.status);
      }),
    );
  }
  times.sort((a, b) => a - b);
  console.log({
    concurrency,
    requests: times.length,
    medianMs: Math.round((times[4] + times[5]) / 2),
    p95Ms: Math.round(times[9]),
    limited: codes.filter((c) => c === 429).length,
    failures: codes.filter((c) => c >= 500).length,
  });
  assert(codes.every((code) => code === 400));
}
const limited = await read(invalid, first);
assert.equal(limited.status, 429);
assert(Number(limited.headers.get("Retry-After")) > 0);
assert.equal((await read(invalid, second)).status, 400);
const live = await read(base + "/accounts/" + vaultOwner + "/live", first);
assert.equal(live.status, 200);
assert((await live.json()).record.details.sealed);
const health = await read(base + "/health", first);
assert([200, 503].includes(health.status));
if (health.status === 503)
  assert.equal((await health.json()).error, "history_unavailable");
console.log(
  "Independent clients, backoff, direct read and health budget passed",
);
await new Promise((resolve) => setTimeout(resolve, 61000));
assert.equal((await read(invalid, first)).status, 400);
console.log("Budget recovered after the window");
