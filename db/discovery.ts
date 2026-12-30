import {
  Address,
  nativeToScVal,
  scValToNative,
  StrKey,
  TransactionBuilder,
} from "@stellar/stellar-sdk";
import { network } from "@keyvora/sdk";
import { hex, registry, type RegistryClient } from "@keyvora/sdk/registry";
import { inspectVault, RecoveryNotice, vaultAmount } from "@keyvora/sdk/vault";

export type Observation = {
  contract: string;
  id: string;
  ledger: number;
  tx: string;
  kind: "deposited" | "paid" | "frozen";
  account: string | null;
};
export const ownerPage = `SELECT d.contract,d.id,d.ledger,d.tx,
 (SELECT json_agg(json_build_object('kind',a.kind,'tx',a.tx,'ledger',a.ledger) ORDER BY a.id)
 FROM keyvora.vault_activity a WHERE a.contract=d.contract AND a.owner=d.owner AND a.kind<>'deposited') AS actions
 FROM keyvora.vault_activity d WHERE d.kind='deposited' AND d.owner=$1 AND ($2::text IS NULL OR d.id<$2)
 ORDER BY d.id DESC LIMIT $3`;
const position = nativeToScVal(1n, { type: "u64" }).toXDR("base64");
const topics = ["deposited", "frozen", "paid"].map((kind) => [
  nativeToScVal(kind, { type: "symbol" }).toXDR("base64"),
  ...(kind === "frozen" ? [] : [position]),
]);

// Only advance past a complete interval. A saturated single ledger requires intervention.
export async function scan(client: RegistryClient, from: number, to: number) {
  if (
    !Number.isSafeInteger(from) ||
    !Number.isSafeInteger(to) ||
    from < registry.deploymentLedger ||
    to < from ||
    to - from >= 5000
  )
    throw Error("Invalid coverage");
  for (;;) {
    const page = await client.server.getEvents({
      startLedger: from,
      endLedger: to + 1,
      filters: [{ type: "contract", topics }],
      limit: 100,
    });
    if (page.latestLedger < to) throw Error("RPC behind");
    if (page.events.length >= 100) {
      if (to === from) throw Error("Ledger saturated");
      to = Math.floor((from + to) / 2);
      continue;
    }
    const unique = new Map<string, Observation>();
    for (const e of page.events) {
      const contract = e.contractId?.toString();
      if (!contract || e.inSuccessfulContractCall === false) continue;
      if (
        e.ledger < from ||
        e.ledger > to ||
        !e.id ||
        !/^[a-f0-9]{64}$/.test(e.txHash)
      )
        throw Error("Invalid event range");
      const kind = scValToNative(e.topic[0]);
      if (!["deposited", "frozen", "paid"].includes(kind)) continue;
      let data: {
        owner?: string;
        destination?: string;
        cutoff?: number;
        amount?: bigint;
      };
      try {
        data = scValToNative(e.value);
      } catch {
        continue;
      }
      const account =
        kind === "frozen"
          ? null
          : kind === "deposited"
            ? data?.owner
            : data?.destination;
      if (
        kind === "frozen"
          ? data?.cutoff !== e.ledger
          : data?.amount !== vaultAmount ||
            typeof account !== "string" ||
            !StrKey.isValidEd25519PublicKey(account) ||
            e.topic[1]?.toXDR("base64") !== position
      )
        continue;
      unique.set(e.id, {
        contract,
        id: e.id,
        ledger: e.ledger,
        tx: e.txHash,
        kind,
        account: account ?? null,
      });
    }
    return {
      from,
      to,
      events: [...unique.values()].sort((a, b) => a.id.localeCompare(b.id)),
    };
  }
}

export async function candidate(
  client: RegistryClient,
  owner: string,
  contract: string,
) {
  // inspectVault verifies the pinned bytecode before calling the contract.
  try {
    const vault = await inspectVault(client, owner, contract);
    return vault.deposited ? vault : null;
  } catch (e) {
    if (e instanceof RecoveryNotice) return null;
    throw e;
  }
}

export async function settlement(client: RegistryClient, event: Observation) {
  const tx = await client.server.getTransaction(event.tx);
  if (tx.status !== "SUCCESS" || tx.ledger !== event.ledger)
    throw Error("Missing settlement receipt");
  const envelope = TransactionBuilder.fromXDR(
    tx.envelopeXdr.toXDR("base64"),
    network.passphrase,
  );
  if (hex(envelope.hash()) !== event.tx) throw Error("Transaction mismatch");
  const ops =
    "innerTransaction" in envelope
      ? envelope.innerTransaction.operations
      : envelope.operations;
  if (ops.length !== 1) return "unknown";
  const op = ops[0];
  if (
    op.type !== "invokeHostFunction" ||
    op.func.type !== "hostFunctionTypeInvokeContract"
  )
    return "unknown";
  const call = op.func.invokeContract;
  if (
    Address.fromScAddress(call.contractAddress).toString() !== event.contract ||
    call.args[0]?.toXDR("base64") !== position
  )
    return "unknown";
  const name = call.functionName.toString();
  return name === "withdraw"
    ? "withdrawn"
    : name === "claim"
      ? "recovered"
      : "unknown";
}
