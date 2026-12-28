import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";
import { connection, deployments, main } from "./config.mjs";

const ownerVariable = "MIGRATION_DATABASE_URL";
const roles = [
  ["keyvora_reader", "DATABASE_URL"],
  ["keyvora_importer", "IMPORT_DATABASE_URL"],
];
const migrationsFolder = fileURLToPath(new URL("./drizzle", import.meta.url));
const invalid = (code) => Object.assign(new Error(code), { code });

// Pooler and direct URLs are two ways to reach the same Neon endpoint.
const endpoint = (url) => url.hostname.replace("-pooler.", ".");
function parse(name) {
  if (!process.env[name]) throw invalid(`MISSING_${name}`);
  const url = new URL(process.env[name]);
  if (
    !["postgres:", "postgresql:"].includes(url.protocol) ||
    !url.pathname.slice(1) ||
    [...url.searchParams.keys()].some(
      (key) => !["sslmode", "channel_binding"].includes(key),
    )
  )
    throw invalid(`INVALID_${name}`);
  return url;
}

await main(async () => {
  const owner = parse(ownerVariable);
  if (roles.some(([role]) => role === owner.username))
    throw invalid("MIGRATION_REQUIRES_OWNER");
  const roleUrls = roles.map(([role, variable]) => {
    const url = parse(variable);
    if (
      endpoint(url) !== endpoint(owner) ||
      (url.port || "5432") !== (owner.port || "5432") ||
      url.pathname !== owner.pathname
    )
      throw invalid("NEON_ENDPOINT_OR_DATABASE_MISMATCH");
    if (url.username !== role) throw invalid(`UNEXPECTED_ROLE_${variable}`);
    return { role, variable, url };
  });
  if (endpoint(owner) !== owner.hostname)
    throw invalid("MIGRATION_REQUIRES_DIRECT_CONNECTION");

  const ownerIsNeon = owner.hostname.endsWith(".neon.tech");
  if (ownerIsNeon) owner.searchParams.set("sslmode", "verify-full");
  const client = new pg.Client({
    connectionString: owner.toString(),
    enableChannelBinding: ownerIsNeon,
    connectionTimeoutMillis: 10000,
    lock_timeout: 15000,
    statement_timeout: 60000,
  });
  try {
    await client.connect();
    await client.query(
      "SELECT pg_advisory_lock(hashtext('keyvora.drizzle.migration'))",
    );
    for (const { role, url } of roleUrls) {
      const result = await client.query(
        "SELECT 1 FROM pg_roles WHERE rolname=$1",
        [role],
      );
      if (result.rowCount) continue;
      // Utility statements cannot bind passwords. Only generated hex is accepted.
      if (!/^[0-9a-f]{48}$/.test(url.password))
        throw invalid("PRECREATE_ROLE_OR_SUPPLY_24_BYTE_HEX_PASSWORD");
      await client.query(
        `CREATE ROLE ${role} LOGIN PASSWORD '${url.password}'`,
      );
    }

    await migrate(drizzle(client), { migrationsFolder });
    // Seed the pinned deployment identities without resetting existing checkpoints.
    await client.query("BEGIN");
    try {
      for (const d of deployments) {
        await client.query(
          "INSERT INTO keyvora.deployments VALUES ($1,'testnet',$2,$3,$4) ON CONFLICT DO NOTHING",
          [d.contract, d.kind, d.digest, d.start],
        );
        const { rowCount } = await client.query(
          "SELECT 1 FROM keyvora.deployments WHERE contract=$1 AND network='testnet' AND kind=$2 AND wasm_hash=$3 AND first_ledger=$4",
          [d.contract, d.kind, d.digest, d.start],
        );
        if (rowCount !== 1) throw invalid("PINNED_DEPLOYMENT_MISMATCH");
        await client.query(
          "INSERT INTO keyvora.checkpoints(contract,through_ledger,head) VALUES ($1,$2,$2) ON CONFLICT DO NOTHING",
          [d.contract, d.start - 1],
        );
      }
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
  } finally {
    await client.end();
  }

  for (const { role, variable, url } of roleUrls) {
    const sql =
      "SELECT current_user AS role, count(*)::int AS deployments, " +
      "has_table_privilege(current_user, 'keyvora.events', 'INSERT') AS inserts, " +
      "has_table_privilege(current_user, 'keyvora.checkpoints', 'UPDATE') AS updates " +
      "FROM keyvora.deployments WHERE contract IN ($1,$2)";
    const params = deployments.map((d) => d.contract);
    // For a local Postgres rehearsal, pg supplies the same parameterized read.
    const [result] = ownerIsNeon
      ? await connection(variable).query(sql, params)
      : await pgRead(url, sql, params);
    const writer = role === "keyvora_importer";
    if (
      result.role !== role ||
      result.deployments !== deployments.length ||
      result.inserts !== writer ||
      result.updates !== writer
    )
      throw invalid("DATABASE_ROLE_VERIFICATION_FAILED");
    console.log(`${role} verified`);
  }
  console.log("Drizzle migrations applied and pinned deployments verified");
});

async function pgRead(url, sql, params) {
  const client = new pg.Client({
    connectionString: url.toString(),
    connectionTimeoutMillis: 10000,
  });
  try {
    await client.connect();
    return (await client.query(sql, params)).rows;
  } finally {
    await client.end();
  }
}
