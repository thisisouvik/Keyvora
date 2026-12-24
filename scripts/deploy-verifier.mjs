import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { Address, Operation, hash } from "@stellar/stellar-sdk";
import { evidenceDir, hex, setup, invoke } from "./testnet.mjs";

const output = `${evidenceDir}/deployment.json`;
assert.ok(
  !existsSync(output),
  "Deployment already recorded. Choose a new directory for a fresh run.",
);
mkdirSync(evidenceDir, { recursive: true });
const wasm = readFileSync("target/wasm32v1-none/release/keyvora_registry.wasm");
const wasmHash = hash(wasm);
assert.equal(
  hex(wasmHash),
  process.argv[3] ?? "638fe9c4cc517982c33ab77fdf2d8d158d7eadc8fbb56344f06ab4fd0f921ff8",
);
const source = await setup();
const upload = await invoke(source, Operation.uploadContractWasm({ wasm }));
assert.equal(hex(upload.value), hex(wasmHash));
console.log("Upload", upload.receipt);
const deployed = await invoke(
  source,
  Operation.createCustomContract({
    address: new Address(source.publicKey()),
    wasmHash,
  }),
);
const deployment = {
  network: "Stellar testnet",
  protocol: 30,
  wasmHash: hex(wasmHash),
  source: source.publicKey(),
  upload: upload.receipt,
  deploy: deployed.receipt,
  contract: deployed.value,
};
console.log(deployment);
writeFileSync(output, `${JSON.stringify(deployment, null, 2)}\n`, {
  flag: "wx",
});
