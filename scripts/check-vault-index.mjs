import assert from "node:assert/strict";
import pg from "pg";
import { RegistryClient, registry } from "@keyvora/sdk/registry";
import { collect, scanWindow, vaultStatements } from "../db/index-vaults.mjs";
import { candidate, ownerPage } from "../db/discovery.ts";
const url = new URL(process.env.KEYVORA_CI_POSTGRES_URL);
assert.equal(url.hostname, "127.0.0.1");
assert.match(url.pathname, /^\/keyvora_fresh_[a-f0-9]{16}$/);
const [owner, funded, withdrawn, other] = process.argv.slice(2);
assert(owner && funded && withdrawn && other && owner !== other);
const sql = new pg.Client({ connectionString: url.toString() });
await sql.connect();
const db = { query: async (s, p) => (await sql.query(s, p)).rows };
async function commit(p) {
  await sql.query("BEGIN");
  try {
    for (const [s, params] of vaultStatements(p)) await sql.query(s, params);
    await sql.query("COMMIT");
  } catch (e) {
    await sql.query("ROLLBACK");
    throw e;
  }
}
try {
  await sql.query("SET ROLE keyvora_importer");
  const client = new RegistryClient();
  for (let n = 0; n < 12; n++) {
    const p = await collect(db, client);
    if (!p) break;
    await commit(p);
    await commit(p);
    console.log("Replayed", p.from, p.through, p.rows.length);
    if (p.through === p.head) break;
  }
  await sql.query("RESET ROLE");
  await sql.query("SET ROLE keyvora_reader");
  await assert.rejects(sql.query("UPDATE keyvora.vault_scan SET gap=true"), {
    code: "42501",
  });
  const rows = await db.query(ownerPage, [owner, null, 3]);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].contract, withdrawn);
  assert.equal(rows[0].actions.at(-1).kind, "withdrawn");
  assert.equal(rows[1].contract, funded);
  assert.deepEqual(await db.query(ownerPage, [owner, rows[0].id, 1]), [
    rows[1],
  ]);
  const separate = await db.query(ownerPage, [other, null, 3]);
  assert(!separate.some((r) => [funded, withdrawn].includes(r.contract)));
  assert.equal(await candidate(client, other, funded), null);
  const [checkpoint] = await db.query("SELECT * FROM keyvora.vault_scan");
  // Exercise the boundary with two real observed deposits and disjoint ranges.
  const older = rows[1].ledger;
  const newer = rows[0].ledger;
  assert(newer > older + 1);
  assert(scanWindow(older, newer, checkpoint.head).gap);
  assert(!scanWindow(older, older + 1, checkpoint.head).gap);
  assert.throws(() => scanWindow(newer, older, older));
  const [paid] = await db.query(
    "SELECT tx FROM keyvora.vault_activity WHERE kind='recovered' LIMIT 1",
  );
  if (paid) console.log("Indexed recovery", paid.tx);
  assert.equal(await candidate(client, owner, registry.contract), null);
  console.log(
    "Owner pages, replay, withdrawal, permissions and wrong code passed",
  );
} finally {
  await sql.end();
}
