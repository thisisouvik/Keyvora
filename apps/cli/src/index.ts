import { parseArgs } from "node:util";
import { writeFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { ml_dsa65 } from "@noble/post-quantum/ml-dsa.js";
import { hash, Address, type xdr } from "@stellar/stellar-sdk";
import { network } from "@keyvora/sdk";
import { enrollmentContext } from "@keyvora/sdk/enrollment";
import {
  RegistryClient,
  registry,
  hex,
  activationOperation,
  bindOperation,
  bumpOperation,
} from "@keyvora/sdk/registry";
import { createProfile, loadProfile } from "./profile.ts";

const client = new RegistryClient();
const json = (v: unknown) =>
  JSON.stringify(
    v,
    (_, value) =>
      typeof value === "bigint"
        ? String(value)
        : value instanceof Uint8Array
          ? hex(value)
          : value,
    2,
  );
const description = { network: network.name, contract: registry.contract };
async function run() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { key: { type: "string" }, replace: { type: "boolean" } },
  });
  const [command, name, target] = positionals;
  if (!command || command === "help")
    return {
      ...description,
      usage: [
        "keygen PROFILE",
        "fund PROFILE",
        "bind PROFILE [--key KEY_PROFILE] [--replace]",
        "activate PROFILE [--key KEY_PROFILE]",
        "status G_ADDRESS",
        "bump PAYER_PROFILE [G_ADDRESS]",
      ],
    };
  if (
    !name ||
    !["keygen", "fund", "bind", "activate", "status", "bump"].includes(
      command,
    ) ||
    positionals.length > (command === "bump" ? 3 : 2) ||
    (values.replace && command !== "bind") ||
    (values.key && !["bind", "activate"].includes(command))
  )
    throw Error("Invalid arguments. Run npm run cli -- help");
  if (command === "status") {
    const { record, ledger } = await client.lookup(name);
    return {
      ...description,
      owner: name,
      ledger,
      status: record ? (record.sealed ? "sealed" : "pending") : "missing",
      record,
    };
  }
  const profile =
    command === "keygen" ? createProfile(name) : loadProfile(name);
  const key = values.key ? loadProfile(values.key) : profile;
  const payer = profile.signer.publicKey();
  const owner = target ?? payer;
  try {
    if (command === "keygen")
      return { ...description, owner, commitment: hex(hash(key.publicKey)) };
    await client.checkDeployment();
    if (command === "fund") {
      const response = await fetch(
        `https://friendbot.stellar.org/?addr=${payer}`,
      );
      if (!response.ok) throw Error(`Friendbot HTTP ${response.status}`);
      await response.arrayBuffer();
      for (let i = 0; i < 12; i++) {
        try {
          await client.server.getAccount(payer);
          return { ...description, owner, funded: true };
        } catch {
          await new Promise((resolve) => setTimeout(resolve, 1000));
        }
      }
      throw Error("Account funding unconfirmed");
    }
    const { record } = await client.lookup(owner);
    let op: xdr.Operation;
    if (command === "bind") {
      if (record?.sealed) throw Error("Already sealed");
      if (record && !values.replace)
        throw Error(
          "Already pending. Resume with activate or explicitly use --replace",
        );
      if (!record && values.replace) throw Error("Nothing to replace");
      op = bindOperation(owner, key.publicKey);
    } else if (command === "activate") {
      if (!record) throw Error("Missing binding");
      const bytes = await client.challenge(owner, record, key.publicKey);
      const sig = ml_dsa65.sign(bytes, key.secretKey, {
        context: enrollmentContext,
      });
      op = activationOperation(owner, record, key.publicKey, sig);
    } else {
      if (!record) throw Error("Missing binding");
      op = bumpOperation(owner);
    }
    const tx = await client.prepare(payer, op);
    tx.sign(profile.signer);
    const id = hex(tx.hash());
    console.error("Transaction", id);
    const receipt = await client.submit(tx);
    const base = { ...description, owner, payer, command, receipt };
    const path = `.keyvora/${id}.json`;
    writeFileSync(path, json(base));
    const confirmed = await client.lookup(owner);
    if (!confirmed.record)
      throw Error(`Confirmed record unavailable. Inspect ${id}`);
    const event =
      command === "bump"
        ? null
        : await client.event(
            receipt,
            owner,
            command === "bind" ? "bound" : "sealed",
          );
    if (event && !isDeepStrictEqual(event.record, confirmed.record))
      throw Error(`Record changed since transaction. Inspect ${id}`);
    const storage = await client.server.getContractData(
      registry.contract,
      new Address(owner).toScVal(),
    );
    const output = {
      ...base,
      ...confirmed,
      event,
      liveUntilLedger: storage.liveUntilLedgerSeq,
    };
    writeFileSync(path, json(output));
    return output;
  } finally {
    profile.secretKey.fill(0);
    key.secretKey.fill(0);
  }
}
try {
  console.log(json(await run()));
} catch (error) {
  console.error(error instanceof Error ? error.message : "CLI request failed");
  process.exitCode = 1;
}
