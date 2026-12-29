import assert from "node:assert/strict";
import { read } from "../apps/web/app/api/v1/history.ts";
import { vaultOwner } from "../apps/web/app/recovery/example.ts";

// Run in a fresh Node process. Invalid input must never consume read capacity.
const request = new Request("http://localhost/api/v1/accounts/invalid/live");
const burst = await Promise.all(
  Array.from({ length: 31 }, () => read(request, "live", "invalid")),
);
assert.equal(burst.filter((r) => r.status === 400).length, 30);
const limited = burst.find((r) => r.status === 429);
assert(limited);
assert(Number(limited.headers.get("Retry-After")) > 0);
assert.deepEqual(await limited.json(), { error: "rate_limited" });
const live = await read(
  new Request("http://localhost/api/v1/accounts/" + vaultOwner + "/live"),
  "live",
  vaultOwner,
);
assert.equal(live.status, 200);
assert((await live.json()).record.details.sealed);
const health = await read(
  new Request("http://localhost/api/v1/health"),
  "health",
);
assert.equal(health.status, process.env.DATABASE_URL ? 200 : 503);
console.log(
  "Invalid burst, backoff, live lookup and independent health budget passed",
);
