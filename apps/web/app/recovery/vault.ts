import {
  Address,
  Contract,
  hash,
  nativeToScVal,
  Operation,
  scValToNative,
  StrKey,
  xdr,
} from "@stellar/stellar-sdk";
import { ml_dsa65 } from "@noble/post-quantum/ml-dsa.js";
import { network } from "@keyvora/sdk";
import { hex, registry, type RegistryClient } from "@keyvora/sdk/registry";
import { withBackup } from "../enroll/backup.ts";

import {
  inspectVault,
  RecoveryNotice,
  sealedKey,
  vaultWasmHash as wasm,
  vaultAsset as asset,
  vaultAmount as amount,
  type Vault,
} from "@keyvora/sdk/vault";
export { inspectVault, RecoveryNotice, type Vault };
const address = (value: string) => new Address(value).toScVal();
const u64 = (value: bigint) => nativeToScVal(value, { type: "u64" });
const position = u64(1n);
const bytes = (text: string) => new TextEncoder().encode(text);

export type Action = "deploy" | "deposit" | "freeze" | "claim" | "withdraw";

function requireState(
  condition: unknown,
  message = "Vault data did not match the expected testnet deployment.",
): asserts condition {
  if (!condition) throw new RecoveryNotice(message);
}

export type Claim = {
  destination: string;
  file: Uint8Array<ArrayBuffer>;
  password: string;
  payer?: string;
};

export async function prepareVault(
  client: RegistryClient,
  owner: string,
  action: Action,
  reviewed: Vault | null,
  claim?: Claim,
) {
  if (action === "deploy") {
    requireState(!reviewed);
    await sealedKey(client, owner);
    const reference = await client.server.getContractWasmByContractId(
      "CD3HMCHKC4QOL5ROYYDUXLE45UNYCK766CHTWGVSJA3ZFZDGLQU5JNPG",
    );
    requireState(hex(hash(reference)) === wasm);
    return client.prepare(
      owner,
      Operation.createCustomContract({
        address: new Address(owner),
        wasmHash: hash(reference),
        constructorArgs: [registry.contract, asset, owner].map(address),
      }),
    );
  }
  requireState(reviewed);
  const live = await inspectVault(client, owner, reviewed.id);
  requireState(
    Object.keys(live).every(
      (k) => live[k as keyof Vault] === reviewed[k as keyof Vault],
    ),
    "Vault changed. Refresh before continuing.",
  );
  requireState(!live.paidTo, "This deposit has already been paid.");
  const vault = new Contract(live.id);
  if (action === "deposit") {
    requireState(!live.deposited && !live.cutoff);
    return client.prepare(
      owner,
      vault.call(
        "deposit",
        address(owner),
        nativeToScVal(amount, { type: "i128" }),
      ),
    );
  }
  requireState(live.deposited, "Deposit 1 test XLM first.");
  if (action === "withdraw" || action === "freeze") {
    requireState(!live.cutoff, "This vault is already frozen.");
    return client.prepare(
      owner,
      action === "freeze"
        ? vault.call("freeze")
        : vault.call("withdraw", position),
    );
  }
  requireState(
    live.cutoff && live.seal < live.cutoff,
    "The seal must precede the freeze ledger.",
  );
  requireState(
    claim &&
      StrKey.isValidEd25519PublicKey(claim.destination) &&
      claim.destination !== owner,
    "Select a different funded testnet destination.",
  );
  const destination = claim.destination;
  const payer = claim.payer ?? owner;
  requireState(
    StrKey.isValidEd25519PublicKey(payer),
    "Select a funded fee payer.",
  );
  await client.server.getAccountEntry(destination).catch(() => {
    throw new RecoveryNotice(
      "The destination must be funded and available on testnet.",
    );
  });
  const message = xdr.ScVal.scvVec([
    nativeToScVal(hash(bytes(network.passphrase))),
    address(live.id),
    address(registry.contract),
    position,
    address(owner),
    address(asset),
    nativeToScVal(amount, { type: "i128" }),
    address(destination),
    nativeToScVal(live.cutoff, { type: "u32" }),
    u64(1n),
  ]).toXDR();
  const op = await withBackup(
    owner,
    claim.file,
    claim.password,
    (pk, secret) => {
      requireState(
        hex(hash(pk)) === live.commitment,
        "Backup does not match the sealed fingerprint.",
      );
      const signature = ml_dsa65.sign(message, secret, {
        context: bytes("keyvora:claim:v1"),
      });
      return vault.call(
        "claim",
        position,
        address(destination),
        nativeToScVal(pk),
        nativeToScVal(signature),
      );
    },
  ).catch((error) => {
    if (error instanceof RecoveryNotice) throw error;
    throw new RecoveryNotice(
      "Check the backup, password and original account.",
    );
  });
  return client.prepare(payer, op);
}

export async function verifyReceipt(
  client: RegistryClient,
  owner: string,
  action: Action,
  receipt: { hash: string; ledger: number },
  id: string,
  destination?: string,
) {
  const result = await client.server.getTransaction(receipt.hash);
  requireState(result.status === "SUCCESS" && result.ledger === receipt.ledger);
  if (action === "deploy") {
    requireState(result.returnValue);
    const contract = scValToNative(result.returnValue);
    requireState(typeof contract === "string");
    return inspectVault(client, owner, contract);
  }
  const { events } = await client.server.getEvents({
    startLedger: receipt.ledger,
    endLedger: receipt.ledger + 1,
    filters: [{ type: "contract", contractIds: [id] }],
  });
  const kind =
    action === "deposit"
      ? "deposited"
      : action === "freeze"
        ? "frozen"
        : "paid";
  const event = events.find(
    (e) =>
      e.txHash === receipt.hash &&
      e.contractId?.toString() === id &&
      e.ledger === receipt.ledger &&
      scValToNative(e.topic[0]) === kind,
  );
  requireState(event && event.inSuccessfulContractCall !== false);
  const data = scValToNative(event.value);
  if (action === "freeze") requireState(data.cutoff === receipt.ledger);
  else {
    requireState(
      scValToNative(event.topic[1]) === 1n && data.amount === amount,
    );
    requireState(
      action === "deposit"
        ? data.owner === owner
        : data.destination === (destination ?? owner),
    );
  }
  const state = await inspectVault(client, owner, id);
  requireState(
    state.deposited && (action !== "freeze" || state.cutoff === receipt.ledger),
  );
  if (kind === "paid") requireState(state.paidTo === (destination ?? owner));
  return state;
}
