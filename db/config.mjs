import { readFileSync } from "node:fs";
import { neon } from "@neondatabase/serverless";
import { registry } from "@keyvora/sdk/registry";

const drill = JSON.parse(
  readFileSync(
    new URL("../evidence/phase4/drill.json", import.meta.url),
    "utf8",
  ),
);
if (!drill.verified || drill.registry !== registry.contract)
  throw Error("Unexpected drill deployment");
export const deployments = [
  {
    kind: "registry",
    contract: registry.contract,
    digest: registry.wasmHash,
    start: registry.deploymentLedger,
  },
  {
    kind: "drill",
    contract: drill.drill,
    digest: drill.wasmHash,
    start: drill.transactions.deploy.ledger,
  },
];

export function connection(name) {
  const value = process.env[name];
  if (!value) throw Error(`Missing ${name}`);
  return neon(value);
}
export async function main(task) {
  try {
    await task();
  } catch (error) {
    console.error(
      "Database job failed",
      error.code ?? error.name,
      error.sourceError?.cause?.code ?? "",
      error.stack
        ?.split("\n")
        .find((s) => s.includes("/db/"))
        ?.trim(),
    );
    process.exitCode = 1;
  }
}
