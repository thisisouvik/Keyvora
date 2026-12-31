import { neon } from "@neondatabase/serverless";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
const database = new URL(process.env.MIGRATION_DATABASE_URL);
if (
  !database.hostname.endsWith(".neon.tech") ||
  database.username !== "neondb_owner"
)
  throw Error("Use the linked owner connection");
const sql = neon(database.href);
const pending =
  await sql`select owner,requested_at from keyvora_private.deletion_requests order by requested_at`;
if (process.argv.length === 2) {
  console.table(pending);
} else {
  const [command, id] = process.argv.slice(2);
  if (
    command !== "--confirm" ||
    !pending.some((row) => row.owner === id) ||
    !/^[a-f0-9-]{36}$/.test(id)
  )
    throw Error("Choose one pending request");
  const cli = join(process.env.APPDATA, "npm", "neon.cmd");
  const result = spawnSync(
    "powershell.exe",
    [
      "-NoProfile",
      "-NonInteractive",
      "-Command",
      '& "' +
        cli +
        '" neon-auth user delete ' +
        id +
        " --project-id crimson-shadow-79688668 --branch production; exit $LASTEXITCODE",
    ],
    { input: "y\n", encoding: "utf8" },
  );
  if (result.status !== 0) throw Error("Administrator deletion failed");
  const [check] =
    await sql`select exists(select 1 from neon_auth."user" where id=${id}) or exists(select 1 from keyvora_private.deletion_requests where owner=${id}) as pending`;
  if (check.pending) throw Error("Deletion still pending");
  console.log("Identity and deletion request removed");
}
