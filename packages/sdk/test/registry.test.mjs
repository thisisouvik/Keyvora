import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Keypair, nativeToScVal, hash } from "@stellar/stellar-sdk";
import {
  registry,
  RegistryClient,
  decodeBinding,
  bindOperation,
  activationOperation,
  hex,
} from "@keyvora/sdk/registry";

const deployment = JSON.parse(
  readFileSync(
    new URL("../../../evidence/phase3/deployment.json", import.meta.url),
  ),
);
const owner = Keypair.random().publicKey();
const pk = new Uint8Array(1952);
const pending = {
  nonce: 1n,
  commitment: hash(pk),
  sealed: null,
  bound: { ledger: 12, time: 13n },
};

test("registry pins match the public deployment receipt", () => {
  assert.equal(registry.contract, deployment.contract);
  assert.equal(registry.wasmHash, deployment.wasmHash);
  assert.equal(registry.deploymentLedger, deployment.deploy.ledger);
});
test("only a successful void read is missing", async () => {
  assert.equal(decodeBinding(nativeToScVal(null)), null);
  assert.throws(() => decodeBinding(nativeToScVal("invalid")), /Malformed/);
  const offline = new RegistryClient({
    simulateTransaction: async () => {
      throw Error("offline");
    },
  });
  await assert.rejects(offline.lookup(owner), /offline/);
  const unavailable = new RegistryClient({
    simulateTransaction: async () => ({ error: "unavailable", _parsed: true }),
  });
  await assert.rejects(unavailable.lookup(owner), /unavailable/);
});
test("reject unsupported owners, lengths and invalid proofs", () => {
  assert.throws(() => bindOperation(registry.contract, pk), /classic/);
  assert.throws(() => bindOperation(owner, pk.slice(1)), /public key/);
  assert.throws(
    () => activationOperation(owner, pending, pk, new Uint8Array(3309)),
    /proof/,
  );
});
test("never sign a remote challenge for a different key or record", async () => {
  const client = new RegistryClient({
    simulateTransaction: async () => ({
      result: { retval: nativeToScVal(new Uint8Array(188)) },
      _parsed: true,
    }),
  });
  const wrong = pk.slice();
  wrong[1] = 1;
  await assert.rejects(client.challenge(owner, pending, wrong), /another key/);
  await assert.rejects(
    client.challenge(owner, pending, pk),
    /Challenge changed/,
  );
  await assert.rejects(
    client.challenge(owner, { ...pending, sealed: pending.bound }, pk),
    /Already sealed/,
  );
});
test("deployment mismatches stop signing", async () => {
  await assert.rejects(
    new RegistryClient({
      getNetwork: async () => ({ passphrase: "wrong" }),
    }).checkDeployment(),
    /network/,
  );
  assert.equal(hex(new Uint8Array([0, 255])), "00ff");
});
