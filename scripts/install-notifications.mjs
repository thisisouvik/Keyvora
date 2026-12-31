import pg from "pg";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { parseEnv } from "node:util";
const file = "apps/notifications/.env.local";
const owner = new URL(process.env.MIGRATION_DATABASE_URL);
const linked = new URL(
  parseEnv(readFileSync("apps/link-service/.env.local", "utf8"))
    .LINK_DATABASE_URL,
);
if (
  existsSync(file) ||
  linked.username !== "keyvora_links" ||
  linked.hostname.replace("-pooler.", ".") !== owner.hostname ||
  linked.pathname !== owner.pathname ||
  owner.searchParams.get("sslmode") !== "require"
)
  throw Error("Check project configuration");
const password = randomBytes(36).toString("hex");
const client = new pg.Client({ connectionString: owner.href });
try {
  await client.connect();
  await client.query("BEGIN");
  await client.query(
    "CREATE ROLE keyvora_delivery LOGIN NOINHERIT PASSWORD '" + password + "'",
  );
  await client.query(readFileSync("db/private/0002_notifications.sql", "utf8"));
  linked.username = "keyvora_delivery";
  linked.password = password;
  mkdirSync("apps/notifications", { recursive: true });
  writeFileSync(file, "DELIVERY_DATABASE_URL=" + linked.href + "\n", {
    flag: "wx",
    mode: 0o600,
  });
  await client.query("COMMIT");
  console.log("Notification schema installed");
} catch (error) {
  console.error("Install failed", error.code);
  process.exitCode = 1;
} finally {
  await client.end();
}
