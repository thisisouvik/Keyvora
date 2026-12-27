import { StrKey } from "@stellar/stellar-sdk";
import { registry, RegistryClient, hex } from "@keyvora/sdk/registry";

export async function inspectAccount(account: string, cutoff?: number) {
  if (!StrKey.isValidEd25519PublicKey(account))
    throw Error("Invalid classic account");
  if (
    cutoff !== undefined &&
    (!Number.isSafeInteger(cutoff) || cutoff < 1 || cutoff > 0xffffffff)
  )
    throw Error("Invalid cutoff ledger");
  const client = new RegistryClient();
  await client.checkDeployment();
  const { record, ledger } = await client.lookup(account);
  if (cutoff !== undefined && cutoff > ledger)
    throw Error("Cutoff exceeds observed ledger");
  const sealed = record?.sealed?.ledger ?? null;
  return {
    network: "testnet",
    registry: registry.contract,
    account,
    ledger,
    state: !record ? "missing" : sealed === null ? "pending" : "sealed",
    revision: record?.nonce.toString() ?? null,
    commitment: record ? hex(record.commitment) : null,
    sealLedger: sealed,
    cutoff: cutoff ?? null,
    timing:
      cutoff === undefined
        ? "unchecked"
        : sealed === null
          ? "no-seal"
          : sealed < cutoff
            ? "before"
            : "at-or-after",
    scope:
      "Timing only. A vault must independently verify a fresh claim proof.",
  } as const;
}
