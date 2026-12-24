import { readFileSync } from "node:fs";
import { connection, deployments, main } from "./config.mjs";

await main(async () => {
  const db = connection("MIGRATION_DATABASE_URL");
  const [lock] = await db.query("select current_user as role");
  if (["keyvora_reader", "keyvora_importer"].includes(lock.role))
    throw Error("Use the migration role");
  const roles = [
    ["keyvora_reader", "DATABASE_URL"],
    ["keyvora_importer", "IMPORT_DATABASE_URL"],
  ];
  for (const [role, variable] of roles) {
    const url = new URL(process.env[variable]);
    if (
      url.username !== role ||
      url.hostname.replace("-pooler.", ".") !==
        new URL(process.env.MIGRATION_DATABASE_URL).hostname
    )
      throw Error("Check Neon role and endpoint");
    if (
      !(await db.query("select 1 from pg_roles where rolname=$1", [role]))
        .length
    ) {
      // Utility statements cannot use bind parameters. Only generated hex is accepted here.
      if (!/^[0-9a-f]{48}$/.test(url.password))
        throw Error("Pre-create this role or supply a 24-byte hex password");
      await db.query(`CREATE ROLE ${role} LOGIN PASSWORD '${url.password}'`);
    }
  }
  const ddl = readFileSync(
    new URL("./001_history.sql", import.meta.url),
    "utf8",
  )
    .split(";")
    .map((s) => s.trim())
    .filter(Boolean);
  await db.transaction([
    ...ddl.map((sql) => db.query(sql)),
    ...deployments.flatMap((d) => [
      db.query(
        "INSERT INTO keyvora.deployments VALUES ($1,'testnet',$2,$3,$4) ON CONFLICT DO NOTHING",
        [d.contract, d.kind, d.digest, d.start],
      ),
      db.query(
        "INSERT INTO keyvora.checkpoints(contract,through_ledger,head) VALUES ($1,$2,$2) ON CONFLICT DO NOTHING",
        [d.contract, d.start - 1],
      ),
    ]),
  ]);
  for (const [role, variable] of roles) {
    const [result] = await connection(variable).query(
      "SELECT current_user AS role,count(*)::int AS deployments FROM keyvora.deployments",
    );
    if (result.role !== role) throw Error("Unexpected database role");
    console.log(result);
  }
  console.log("Migration 001 applied");
});
