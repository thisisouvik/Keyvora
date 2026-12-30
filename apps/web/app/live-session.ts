import {
  Address,
  Asset,
  Contract,
  hash,
  Keypair,
  nativeToScVal,
  Operation,
  rpc,
  scValToNative,
  TransactionBuilder,
  xdr,
} from "@stellar/stellar-sdk";
import { ml_dsa65 } from "@noble/post-quantum/ml-dsa.js";
import { network } from "@keyvora/sdk";
import { enrollmentContext } from "@keyvora/sdk/enrollment";
import {
  activationOperation,
  bindOperation,
  hex,
  registry,
  RegistryClient,
} from "@keyvora/sdk/registry";
import drill from "../../../evidence/phase4/drill.json";

const addr = (value: string) => new Address(value).toScVal();
const u64 = (value: bigint) => nativeToScVal(value, { type: "u64" });
const bytes = (value: string) => new TextEncoder().encode(value);
const amount = 10000000n;
const asset = Asset.native().contractId(network.passphrase);
function requireState(valid: unknown): asserts valid {
  if (!valid) throw Error("Unexpected testnet response");
}

export async function* rehearse(
  mode: "early" | "late" | "missing",
  note: (message: string, tx?: string) => void,
  identify: (role: "owner" | "vault" | "recipient", address: string) => void,
) {
  const client = new RegistryClient();
  const { server } = client;
  const operator = Keypair.random();
  const owner = operator.publicKey();
  const target = Keypair.random().publicKey();
  const keys = ml_dsa65.keygen();
  try {
    note("Checking the pinned registry and vault code");
    await client.checkDeployment();
    const wasmHash = hash(
      await server.getContractWasmByContractId(drill.drill),
    );
    requireState(
      hex(wasmHash) ===
        "b8ffd0cba70c43a3303127fdadfce6d45351b03ddf7ca8c8fc46d6d535d649dd",
    );
    identify("owner", owner);
    note("Funding disposable account");
    const funding = await fetch(
      "https://friendbot.stellar.org/?addr=" + owner,
      { signal: AbortSignal.timeout(45000) },
    );
    requireState(funding.ok);
    async function submit(label: string, op: xdr.Operation, classic = false) {
      const tx = classic
        ? new TransactionBuilder(await server.getAccount(owner), {
            fee: "1000",
            networkPassphrase: network.passphrase,
          })
            .addOperation(op)
            .setTimeout(120)
            .build()
        : await client.prepare(owner, op);
      tx.sign(operator);
      const confirmed = await client.submit(tx).catch((error) => {
        note(`${label} · confirmation unavailable`, hex(tx.hash()));
        throw error;
      });
      const result = await server.getTransaction(confirmed.hash);
      requireState(result.status === "SUCCESS");
      note(
        `${label} · confirmed at ledger ${confirmed.ledger}`,
        confirmed.hash,
      );
      return result.returnValue && scValToNative(result.returnValue);
    }
    await submit(
      "Create destination",
      Operation.createAccount({ destination: target, startingBalance: "10" }),
      true,
    );
    identify("recipient", target);
    const id = await submit(
      "Deploy vault",
      Operation.createCustomContract({
        address: new Address(owner),
        wasmHash,
        constructorArgs: [registry.contract, asset, owner].map(addr),
      }),
    );
    requireState(
      typeof id === "string" &&
        hex(hash(await server.getContractWasmByContractId(id))) ===
          hex(wasmHash),
    );
    const vault = new Contract(id);
    async function simulate(op: xdr.Operation) {
      const tx = new TransactionBuilder(await server.getAccount(owner), {
        fee: "1000",
        networkPassphrase: network.passphrase,
      })
        .addOperation(op)
        .setTimeout(120)
        .build();
      return server.simulateTransaction(tx);
    }
    async function read(op: xdr.Operation) {
      const sim = await simulate(op);
      requireState("result" in sim && sim.result);
      return scValToNative(sim.result.retval);
    }
    const config = await read(vault.call("config"));
    requireState(
      config.registry === registry.contract &&
        config.operator === owner &&
        config.asset === asset,
    );
    identify("vault", id);
    yield "Deposit 1 test XLM";
    const position = await submit(
      "Deposit",
      vault.call(
        "deposit",
        addr(owner),
        nativeToScVal(amount, { type: "i128" }),
      ),
    );
    requireState(typeof position === "bigint");
    async function seal() {
      await client.checkDeployment();
      await submit("Bind key", bindOperation(owner, keys.publicKey));
      const { record } = await client.lookup(owner);
      requireState(record);
      const sig = ml_dsa65.sign(
        await client.challenge(owner, record, keys.publicKey),
        keys.secretKey,
        { context: enrollmentContext },
      );
      await submit(
        "Activate key",
        activationOperation(owner, record, keys.publicKey, sig),
      );
      const ledger = (await client.lookup(owner)).record?.sealed?.ledger;
      requireState(ledger);
      note("Sealed at ledger " + ledger);
    }
    if (mode === "early") {
      yield "Seal before freeze";
      await seal();
    }
    yield "Freeze vault";
    const cutoff = await submit("Freeze", vault.call("freeze"));
    requireState(Number.isSafeInteger(cutoff));
    note("Cutoff ledger " + cutoff);
    if (mode === "late") {
      yield "Seal after freeze";
      await seal();
    }
    yield mode === "early" ? "Claim 1 test XLM" : "Simulate claim";
    const message = xdr.ScVal.scvVec([
      nativeToScVal(hash(bytes(network.passphrase))),
      addr(id),
      addr(registry.contract),
      u64(position),
      addr(owner),
      addr(asset),
      nativeToScVal(amount, { type: "i128" }),
      addr(target),
      nativeToScVal(cutoff, { type: "u32" }),
      u64(1n),
    ]).toXDR();
    const proof = ml_dsa65.sign(message, keys.secretKey, {
      context: bytes("keyvora:claim:v1"),
    });
    const claim = vault.call(
      "claim",
      u64(position),
      addr(target),
      nativeToScVal(keys.publicKey),
      nativeToScVal(proof),
    );
    const balance = (account: string) =>
      read(new Contract(asset).call("balance", addr(account)));
    const before = await balance(target);
    requireState(typeof before === "bigint" && (await balance(id)) === amount);
    if (mode !== "early") {
      const simulation = await simulate(claim);
      const expected = mode === "late" ? /Contract, #7\b/ : /Contract, #6\b/;
      requireState(
        rpc.Api.isSimulationError(simulation) &&
          expected.test(simulation.error.split("\n")[0]) &&
          Number.isSafeInteger(simulation.latestLedger) &&
          simulation.latestLedger >= cutoff &&
          (await balance(target)) === before &&
          (await balance(id)) === amount,
      );
      const reason = mode === "late" ? "seal too late" : "no seal";
      note(
        `Simulation rejected at ledger ${simulation.latestLedger} · ${reason}. No claim submitted. The vault still holds 1 test XLM and the recipient balance is unchanged.`,
      );
    } else {
      await submit("Claim", claim);
      const after = await balance(target);
      const paid = await read(vault.call("get", u64(position)));
      requireState(
        typeof after === "bigint" &&
          after - before === amount &&
          (await balance(id)) === 0n &&
          paid.paid_to === target,
      );
      note("Verified · 1 test XLM paid to the recipient");
    }
  } finally {
    keys.secretKey.fill(0);
  }
}
