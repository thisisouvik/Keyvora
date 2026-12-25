import { setTimeout as delay } from "node:timers/promises";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
const job = fileURLToPath(new URL("./import.mjs", import.meta.url));
if (!process.env.IMPORT_DATABASE_URL)
  throw Error("Missing IMPORT_DATABASE_URL");
// A new child on every pass avoids overlapping RPC reads or sharing owner access.
const env = { ...process.env };
for (const key of [
  "DATABASE_URL",
  "MIGRATION_DATABASE_URL",
  "KEYVORA_PASSWORD",
])
  delete env[key];
while (true) {
  const status = await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [job], { stdio: "inherit", env });
    child.once("error", reject);
    child.once("exit", resolve);
  });
  if (status !== 0) console.error("Import failed. Retrying in three minutes.");
  if (process.argv.includes("--once")) {
    process.exitCode = status ?? 1;
    break;
  }
  await delay(180000);
}
