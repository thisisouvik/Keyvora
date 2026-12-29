import {
  Account,
  Asset,
  Contract,
  hash,
  nativeToScVal,
  rpc,
  scValToNative,
  StrKey,
  TransactionBuilder,
  type xdr,
} from "@stellar/stellar-sdk";
import { network } from "@keyvora/sdk";
import { hex, registry, RegistryClient } from "@keyvora/sdk/registry";

export const vaultWasmHash =
  "b8ffd0cba70c43a3303127fdadfce6d45351b03ddf7ca8c8fc46d6d535d649dd";
export const vaultAsset = Asset.native().contractId(network.passphrase);
export const vaultAmount = 10000000n;
const u64 = (value: bigint) => nativeToScVal(value, { type: "u64" });
const position = u64(1n);

export class RecoveryNotice extends Error {}
export type Vault = {
  id: string;
  owner: string;
  seal: number;
  commitment: string;
  cutoff: number | null;
  deposited: boolean;
  paidTo: string | null;
};

function requireState(
  condition: unknown,
  message = "Vault data did not match the expected testnet deployment.",
): asserts condition {
  if (!condition) throw new RecoveryNotice(message);
}

export async function sealedKey(client: RegistryClient, owner: string) {
  await client.checkDeployment();
  const { record } = await client.lookup(owner);
  requireState(
    record?.sealed,
    "Seal your key before starting a recovery vault.",
  );
  return { seal: record.sealed.ledger, commitment: hex(record.commitment) };
}

async function read(client: RegistryClient, owner: string, op: xdr.Operation) {
  const tx = new TransactionBuilder(new Account(owner, "0"), {
    fee: "1000",
    networkPassphrase: network.passphrase,
  })
    .addOperation(op)
    .setTimeout(120)
    .build();
  const result = await client.server.simulateTransaction(tx);
  if (!rpc.Api.isSimulationSuccess(result) || !result.result)
    throw Error("Read unavailable");
  return scValToNative(result.result.retval);
}

export async function inspectVault(
  client: RegistryClient,
  owner: string,
  id: string,
): Promise<Vault> {
  requireState(
    StrKey.isValidEd25519PublicKey(owner),
    "Enter a valid Stellar account.",
  );
  requireState(
    StrKey.isValidContract(id),
    "Enter a valid Stellar contract address.",
  );
  const key = await sealedKey(client, owner);
  const code = await client.server.getContractWasmByContractId(id);
  requireState(hex(hash(code)) === vaultWasmHash);
  const contract = new Contract(id);
  const config = await read(client, owner, contract.call("config"));
  requireState(
    config.registry === registry.contract && config.asset === vaultAsset,
  );
  requireState(
    config.operator === owner,
    "This vault belongs to a different operator.",
  );
  requireState(
    config.next === 1n || config.next === 2n,
    "This workflow supports a single deposit.",
  );
  const cutoff = config.cutoff ?? null;
  requireState(cutoff === null || (Number.isSafeInteger(cutoff) && cutoff > 0));
  const deposit = await read(client, owner, contract.call("get", position));
  const deposited = config.next === 2n;
  requireState(deposited === !!deposit);
  if (deposited) {
    requireState(deposit.owner === owner && deposit.amount === vaultAmount);
    requireState(deposit.nonce === (deposit.paid_to ? 2n : 1n));
    requireState(
      !deposit.paid_to || StrKey.isValidEd25519PublicKey(deposit.paid_to),
    );
  }
  return {
    id,
    owner,
    ...key,
    cutoff,
    deposited,
    paidTo: deposit?.paid_to ?? null,
  };
}

/** Inspect one owner-operated vault. A timing result never authorizes a claim. */
export async function inspectRecoveryVault(
  account: string,
  contract: string,
  client = new RegistryClient(),
) {
  const vault = await inspectVault(client, account, contract);
  return {
    network: "testnet",
    registry: registry.contract,
    contract: vault.id,
    account: vault.owner,
    asset: vaultAsset,
    amountStroops: vault.deposited ? String(vaultAmount) : "0",
    sealLedger: vault.seal,
    cutoff: vault.cutoff,
    timing:
      vault.cutoff === null
        ? "unchecked"
        : vault.seal < vault.cutoff
          ? "before"
          : "at-or-after",
    state: vault.paidTo
      ? "paid"
      : !vault.deposited
        ? "empty"
        : vault.cutoff
          ? "frozen"
          : "deposited",
    paidTo: vault.paidTo,
    scope: "Read-only observation. Only the vault can authorize a payment.",
  } as const;
}
