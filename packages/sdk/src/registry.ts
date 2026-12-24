import {
  Account,
  Address,
  Contract,
  hash,
  nativeToScVal,
  rpc,
  scValToNative,
  StrKey,
  TransactionBuilder,
  type Transaction,
  type xdr,
} from "@stellar/stellar-sdk";
import { network } from "@keyvora/sdk";
import { enrollmentBytes, verifyEnrollment } from "@keyvora/sdk/enrollment";

export const registry = {
  contract: "CC3WX3SUCBHYUHPCSDQR7Z264ZXLQ7IDPJHYPNMIL7UBNQ66W57JHIJY",
  wasmHash: "1674ac871377cd489075cf95fbace293ae8a668c9e68549650c07bcd8f12572d",
  deploymentLedger: 6416401,
  rpcUrl: "https://soroban-testnet.stellar.org",
} as const;

type Stamp = { ledger: number; time: bigint };
export type Binding = {
  commitment: Uint8Array;
  nonce: bigint;
  bound: Stamp;
  sealed: Stamp | null;
};
const contract = new Contract(registry.contract);
export const hex = (v: Uint8Array) =>
  Array.from(v, (b) => b.toString(16).padStart(2, "0")).join("");
const address = (owner: string) => {
  if (!StrKey.isValidEd25519PublicKey(owner))
    throw new Error("Expected a classic Stellar account");
  return new Address(owner).toScVal();
};

function stamp(v: Stamp): Stamp {
  if (
    !Number.isSafeInteger(v?.ledger) ||
    v.ledger < 0 ||
    typeof v.time !== "bigint"
  )
    throw Error("Malformed ledger stamp");
  return { ledger: v.ledger, time: v.time };
}

export function decode(v: ReturnType<typeof scValToNative>): Binding {
  if (
    !(v?.key_hash instanceof Uint8Array) ||
    v.key_hash.length !== 32 ||
    typeof v.nonce !== "bigint" ||
    v.nonce < 1n ||
    !Array.isArray(v.sealed)
  )
    throw Error("Malformed registry record");
  const [state, seal] = v.sealed;
  if (
    !(
      (state === "Pending" && v.sealed.length === 1) ||
      (state === "Sealed" && v.sealed.length === 2)
    )
  )
    throw Error("Unknown seal state");
  return {
    commitment: v.key_hash,
    nonce: v.nonce,
    bound: stamp(v.bound),
    sealed: state === "Sealed" ? stamp(seal) : null,
  };
}

export function decodeBinding(value: xdr.ScVal): Binding | null {
  return value.type === "scvVoid" ? null : decode(scValToNative(value));
}

export function bindOperation(owner: string, key: Uint8Array) {
  if (key.length !== 1952) throw Error("Invalid ML-DSA-65 public key");
  return contract.call("bind", address(owner), nativeToScVal(hash(key)));
}

export function bumpOperation(owner: string) {
  return contract.call("bump", address(owner));
}

export function activationOperation(
  owner: string,
  record: Binding,
  pk: Uint8Array,
  signature: Uint8Array,
) {
  if (
    record.sealed ||
    !verifyEnrollment(enrollment(owner, record), pk, signature)
  )
    throw Error("Invalid enrollment proof");
  return contract.call(
    "activate",
    address(owner),
    nativeToScVal(pk),
    nativeToScVal(signature),
  );
}

function enrollment(owner: string, record: Binding) {
  return {
    owner,
    contract: registry.contract,
    passphrase: network.passphrase,
    nonce: record.nonce,
    commitment: record.commitment,
  };
}

export class RegistryClient {
  readonly server: rpc.Server;
  constructor(server = new rpc.Server(registry.rpcUrl)) {
    this.server = server;
  }

  async checkDeployment() {
    const identity = await this.server.getNetwork();
    if (identity.passphrase !== network.passphrase)
      throw Error("Unexpected network");
    const wasm = await this.server.getContractWasmByContractId(
      registry.contract,
    );
    if (hex(hash(wasm)) !== registry.wasmHash)
      throw Error("Unexpected registry code");
  }

  private async simulate(account: Account, op: xdr.Operation) {
    const tx = new TransactionBuilder(account, {
      fee: "1000",
      networkPassphrase: network.passphrase,
    })
      .addOperation(op)
      .setTimeout(120)
      .build();
    const response = await this.server.simulateTransaction(tx);
    if (rpc.Api.isSimulationError(response))
      throw Error(response.error.split("\n")[0]);
    if (rpc.Api.isSimulationRestore(response))
      throw Error("RPC requires a separate footprint restoration");
    if (!response.result) throw Error("Missing registry result");
    return { tx, response, value: response.result.retval };
  }

  async lookup(owner: string) {
    // Read-only simulation needs a syntactically valid source, never a signer.
    const { value, response } = await this.simulate(
      new Account(owner, "0"),
      contract.call("get", address(owner)),
    );
    return { record: decodeBinding(value), ledger: response.latestLedger };
  }

  async challenge(owner: string, record: Binding, pk: Uint8Array) {
    if (record.sealed) throw Error("Already sealed");
    if (hex(hash(pk)) !== hex(record.commitment))
      throw Error("Pending commitment belongs to another key");
    const local = enrollmentBytes(enrollment(owner, record));
    const { value } = await this.simulate(
      new Account(owner, "0"),
      contract.call("challenge", address(owner)),
    );
    const remote = scValToNative(value);
    if (!(remote instanceof Uint8Array) || hex(remote) !== hex(local))
      throw Error("Challenge changed. Refresh the pending record.");
    return local;
  }

  async prepare(source: string, op: xdr.Operation) {
    const { tx, response } = await this.simulate(
      await this.server.getAccount(source),
      op,
    );
    return rpc.assembleTransaction(tx, response).build();
  }

  async submit(tx: Transaction) {
    if (tx.networkPassphrase !== network.passphrase)
      throw Error("Unexpected signing network");
    const id = hex(tx.hash());
    const response = await this.server.sendTransaction(tx);
    if (response.status !== "PENDING" && response.status !== "DUPLICATE")
      throw Error(`Submission ${response.status} for ${id}`);
    for (let i = 0; i < 45; i++) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      const result = await this.server.getTransaction(id);
      if (result.status === "NOT_FOUND") continue;
      if (result.status !== "SUCCESS") throw Error(`Transaction failed: ${id}`);
      return {
        hash: id,
        ledger: result.ledger,
        feeStroops: result.resultXdr.feeCharged.toString(),
      };
    }
    throw Error(
      `Confirmation unresolved for ${id}. Check status before retrying.`,
    );
  }

  async event(
    receipt: { hash: string; ledger: number },
    owner: string,
    kind: "bound" | "sealed",
  ) {
    const page = await this.server.getEvents({
      startLedger: receipt.ledger,
      endLedger: receipt.ledger + 1,
      filters: [
        {
          type: "contract",
          contractIds: [registry.contract],
          topics: [
            [
              nativeToScVal(kind, { type: "symbol" }).toXDR("base64"),
              address(owner).toXDR("base64"),
            ],
          ],
        },
      ],
    });
    const event = page.events.find(
      (e) =>
        e.txHash === receipt.hash &&
        e.contractId?.toString() === registry.contract,
    );
    if (
      !event ||
      event.ledger !== receipt.ledger ||
      event.topic.length !== 2 ||
      scValToNative(event.topic[0]) !== kind ||
      scValToNative(event.topic[1]) !== owner
    )
      throw Error("Expected registry event unavailable");
    const record = decode(scValToNative(event.value).record);
    if (
      (kind === "bound" &&
        (record.sealed || record.bound.ledger !== receipt.ledger)) ||
      (kind === "sealed" && record.sealed?.ledger !== receipt.ledger)
    )
      throw Error("Event state mismatch");
    return { id: event.id, owner, kind, record };
  }
}
