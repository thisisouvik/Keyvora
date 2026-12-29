import { inspectRecoveryVault } from "@keyvora/sdk/vault";

const [owner, contract] = process.argv.slice(2);
if (!owner || !contract || process.argv.length !== 4) {
  console.error("Usage: node review.mjs OWNER_ADDRESS VAULT_CONTRACT");
  process.exitCode = 2;
} else {
  try {
    const result = await inspectRecoveryVault(owner, contract);
    console.log(JSON.stringify(result, null, 2));
    if (result.state !== "paid") process.exitCode = 1;
  } catch {
    console.error(
      "Vault state unknown. Check the original owner, contract and RPC availability.",
    );
    process.exitCode = 2;
  }
}
