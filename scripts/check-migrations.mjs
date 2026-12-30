import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import pg from "pg";
import { deployments } from "../db/config.mjs";

const service = process.env.KEYVORA_CI_POSTGRES_URL;
assert(service, "Supply the loopback PostgreSQL CI service URL");
const owner = new URL(service);
assert.equal(owner.hostname, "127.0.0.1", "Use an isolated loopback database");
assert.equal(owner.pathname, "/postgres");
assert.equal(owner.username, "postgres");

const readerPassword = randomBytes(24).toString("hex");
const importerPassword = randomBytes(24).toString("hex");
const run = randomBytes(8).toString("hex");
const fresh = `keyvora_fresh_${run}`;
const legacy = `keyvora_legacy_${run}`;

function url(database, role, password) {
  const value = new URL(owner);
  value.pathname = `/${database}`;
  if (role && password) {
    value.username = role;
    value.password = password;
  }
  return value.toString();
}

function migrate(database) {
  execFileSync(process.execPath, ["db/migrate.mjs"], {
    stdio: "inherit",
    env: {
      ...process.env,
      MIGRATION_DATABASE_URL: url(database),
      DATABASE_URL: url(database, "keyvora_reader", readerPassword),
      IMPORT_DATABASE_URL: url(database, "keyvora_importer", importerPassword),
    },
  });
}

async function useDatabase(database, task) {
  const client = new pg.Client({ connectionString: url(database) });
  await client.connect();
  try {
    return await task(client);
  } finally {
    await client.end();
  }
}

async function status(client) {
  const {
    rows: [row],
  } = await client.query(`
    SELECT
      (SELECT count(*)::int FROM drizzle.__drizzle_migrations) AS migrations,
      (SELECT count(*)::int FROM keyvora.deployments) AS deployments,
      (SELECT count(*)::int FROM keyvora.checkpoints) AS checkpoints,
      (SELECT count(*)::int FROM keyvora.events) AS events
  `);
  return row;
}

await useDatabase("postgres", async (admin) => {
  await admin.query(`CREATE DATABASE ${fresh}`);
  await admin.query(`CREATE DATABASE ${legacy}`);
});

migrate(fresh);
migrate(fresh);
assert.deepEqual(await useDatabase(fresh, status), {
  migrations: 2,
  deployments: 2,
  checkpoints: 2,
  events: 0,
});

const { contract, kind, digest, start } = deployments[1];
const checkpoint = start + 100;
await useDatabase(legacy, async (db) => {
  await db.query(
    readFileSync(new URL("../db/001_history.sql", import.meta.url), "utf8"),
  );
  await db.query(
    "INSERT INTO keyvora.deployments VALUES ($1,'testnet',$2,$3,$4)",
    [contract, kind, digest, start],
  );
  await db.query(
    "INSERT INTO keyvora.checkpoints(contract,through_ledger,head) VALUES ($1,$2,$2)",
    [contract, checkpoint],
  );
  await db.query(
    "INSERT INTO keyvora.events (contract,id,ledger,tx_hash,closed_at,kind,details) VALUES ($1,$2,$3,$4,$5,'frozen','{}')",
    [
      contract,
      "0000000000000000001-0000000001",
      checkpoint,
      "a".repeat(64),
      "2026-01-01T00:00:00Z",
    ],
  );
});

migrate(legacy);
migrate(legacy);
await useDatabase(legacy, async (db) => {
  assert.deepEqual(await status(db), {
    migrations: 2,
    deployments: 2,
    checkpoints: 2,
    events: 1,
  });
  const {
    rows: [saved],
  } = await db.query(
    "SELECT through_ledger::int AS ledger FROM keyvora.checkpoints WHERE contract=$1",
    [contract],
  );
  assert.equal(saved.ledger, checkpoint);
});
console.log(
  "Drizzle fresh setup, legacy adoption, role permissions and repeat runs passed.",
);
