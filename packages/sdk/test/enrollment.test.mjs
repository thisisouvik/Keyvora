import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createPublicKey, verify } from "node:crypto";
import { network } from "@keyvora/sdk";
import { enrollmentBytes, verifyEnrollment } from "@keyvora/sdk/enrollment";

const evidence = (name) =>
  JSON.parse(
    readFileSync(
      new URL(`../../../evidence/phase2/${name}.json`, import.meta.url),
      "utf8",
    ),
  );
const vector = evidence("vector");
const decode = (s) => Buffer.from(s, "hex");
const input = {
  owner: vector.owner,
  contract: vector.contract,
  passphrase: vector.passphrase,
  nonce: BigInt(vector.nonce),
  commitment: decode(vector.commitment),
};
const pk = decode(vector.publicKey);
const sig = decode(vector.signature);

test("rebuild the confirmed testnet challenge and match the deployment and receipt", () => {
  assert.equal(input.passphrase, network.passphrase);
  assert.equal(input.contract, evidence("deployment").contract);
  const receipt = evidence("run-1");
  assert.equal(vector.activationHash, receipt.activate.hash);
  assert.equal(input.owner, receipt.owner);
  assert.equal(vector.commitment, receipt.commitment);
  assert.equal(
    Buffer.from(enrollmentBytes(input)).toString("hex"),
    vector.message,
  );
  assert.ok(verifyEnrollment(input, pk, sig));
});

test("independent OpenSSL verification of the public ML-DSA-65 fixture", () => {
  // DER SubjectPublicKeyInfo header for a raw 1952-byte ML-DSA-65 key.
  const header = Buffer.from(
    "308207b2300b0609608648016503040312038207a100",
    "hex",
  );
  const key = createPublicKey({
    key: Buffer.concat([header, pk]),
    format: "der",
    type: "spki",
  });
  assert.equal(key.asymmetricKeyType, "ml-dsa-65");
  assert.ok(
    verify(
      null,
      decode(vector.message),
      { key, context: Buffer.from(vector.context) },
      sig,
    ),
  );
  assert.equal(verify(null, decode(vector.message), key, sig), false);
});

test("a different identity, network, revision, key or proof fails", () => {
  const changes = [
    { owner: evidence("deployment").source },
    { passphrase: "Other network" },
    { nonce: 2n },
    { commitment: Buffer.alloc(32) },
  ];
  for (const change of changes)
    assert.equal(verifyEnrollment({ ...input, ...change }, pk, sig), false);
  const changed = Buffer.from(sig);
  changed[0] ^= 1;
  assert.equal(verifyEnrollment(input, pk, changed), false);
  assert.equal(verifyEnrollment(input, pk.subarray(1), sig), false);
  assert.throws(() => enrollmentBytes({ ...input, nonce: 0n }), RangeError);
  assert.throws(
    () => enrollmentBytes({ ...input, nonce: 1n << 64n }),
    RangeError,
  );
});
