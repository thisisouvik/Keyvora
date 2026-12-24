import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";
import {
  Keypair,
  TransactionBuilder,
  rpc,
  scValToNative,
} from "@stellar/stellar-sdk";
import { network } from "@keyvora/sdk";

export const evidenceDir =
  process.argv[2] && !process.argv[2].startsWith("--")
    ? process.argv[2]
    : "evidence/phase2";
export const server = new rpc.Server("https://soroban-testnet.stellar.org");
export const hex = (bytes) => Buffer.from(bytes).toString("hex");

export async function setup() {
  const identity = await server.getNetwork();
  assert.equal(identity.passphrase, network.passphrase);
  assert.equal(identity.protocolVersion, 30);
  const source = Keypair.random();
  console.log("Disposable account", source.publicKey());
  const funded = await fetch(
    `https://friendbot.stellar.org/?addr=${source.publicKey()}`,
  );
  assert.ok(funded.ok, `Friendbot HTTP ${funded.status}`);
  await funded.arrayBuffer();
  for (let i = 0; i < 12; i++) {
    try {
      await server.getAccount(source.publicKey());
      return source;
    } catch {
      await wait(1200);
    }
  }
  throw Error("Funded account unavailable");
}

export async function prepare(key, ops) {
  const account = await server.getAccount(key.publicKey());
  const builder = new TransactionBuilder(account, {
    fee: "1000",
    networkPassphrase: network.passphrase,
  });
  for (const op of ops) builder.addOperation(op);
  return builder.setTimeout(120).build();
}

export async function send(key, tx, simulation) {
  if (simulation) {
    if (simulation.error) throw Error(simulation.error.slice(0, 400));
    tx = rpc.assembleTransaction(tx, simulation).build();
  }
  tx.sign(key);
  const hash = hex(tx.hash());
  const started = Date.now();
  console.log("Submitting", hash);
  const response = await server.sendTransaction(tx);
  if (!["PENDING", "DUPLICATE"].includes(response.status)) {
    throw Error(`${response.status} ${response.errorResult?.result?.type}`);
  }
  for (let i = 0; i < 45; i++) {
    await wait(1000);
    const result = await server.getTransaction(hash);
    if (result.status === "NOT_FOUND") continue;
    assert.equal(result.status, "SUCCESS", hash);
    const receipt = {
      hash,
      ledger: result.ledger,
      confirmedMs: Date.now() - started,
      txBytes: tx.toEnvelope().toXDR().length,
      feeCharged: String(result.resultXdr.feeCharged),
      feeBid: tx.fee,
    };
    if (simulation) {
      const r = simulation.transactionData.build().resources;
      Object.assign(receipt, {
        minResourceFee: simulation.minResourceFee,
        instructions: r.instructions,
        diskReadBytes: r.diskReadBytes,
        writeBytes: r.writeBytes,
      });
    }
    return {
      receipt,
      value: result.returnValue && scValToNative(result.returnValue),
      result,
    };
  }
  throw Error(`Confirmation pending for ${hash}`);
}

export async function invoke(key, op) {
  const tx = await prepare(key, [op]);
  return send(key, tx, await server.simulateTransaction(tx));
}
