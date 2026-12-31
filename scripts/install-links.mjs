import pg from "pg";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { parseEnv } from "node:util";
const file = "apps/link-service/.env.local";
const web = "apps/web/.env.local";
const env = parseEnv(readFileSync(web, "utf8"));
const owner = new URL(process.env.MIGRATION_DATABASE_URL);
const reader = new URL(env.DATABASE_URL);
if (
  existsSync(file) ||
  env.KEYVORA_LINK_TOKEN ||
  reader.username !== "keyvora_reader" ||
  reader.hostname.replace("-pooler.", ".") !== owner.hostname ||
  reader.pathname !== owner.pathname ||
  owner.searchParams.get("sslmode") !== "require"
)
  throw Error("Check local settings");
const password = randomBytes(36).toString("hex");
const token = randomBytes(40).toString("hex");
const client = new pg.Client({ connectionString: owner.href });
try {
  await client.connect();
  await client.query("BEGIN");
  await client.query(
    "CREATE ROLE keyvora_links LOGIN NOINHERIT PASSWORD '" + password + "'",
  );
  await client.query(readFileSync("db/private/0001_links.sql", "utf8"));
  reader.username = "keyvora_links";
  reader.password = password;
  mkdirSync("apps/link-service", { recursive: true });
  writeFileSync(
    file,
    "LINK_DATABASE_URL=" + reader.href + "\nKEYVORA_LINK_TOKEN=" + token + "\n",
    { flag: "wx", mode: 0o600 },
  );
  await client.query("COMMIT");
  writeFileSync(web, "\nKEYVORA_LINK_TOKEN=" + token + "\n", { flag: "a" });
  console.log("Private schema installed");
} catch (e) {
  console.error("Install failed", e.code, e.table, e.schema);
  process.exitCode = 1;
} finally {
  await client.end();
}
