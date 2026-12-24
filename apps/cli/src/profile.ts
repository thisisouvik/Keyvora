import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
  scryptSync,
} from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Keypair } from "@stellar/stellar-sdk";
import { ml_dsa65 } from "@noble/post-quantum/ml-dsa.js";

function pathFor(name: string) {
  if (!/^[a-zA-Z0-9_-]{1,48}$/.test(name)) throw Error("Invalid profile name");
  return join(".keyvora", `${name}.key`);
}

function passwordKey(salt: Buffer) {
  const password = process.env.KEYVORA_PASSWORD;
  if (!password || password.length < 16)
    throw Error(
      "Set KEYVORA_PASSWORD to a strong local passphrase of at least 16 characters",
    );
  return scryptSync(password, salt, 32, {
    N: 65536,
    r: 8,
    p: 1,
    maxmem: 128 * 1024 * 1024,
  });
}

function unpack(bytes: Buffer) {
  try {
    const signer = Keypair.fromRawEd25519Seed(
      Buffer.from(bytes.subarray(0, 32)),
    );
    const pq = ml_dsa65.keygen(bytes.slice(32));
    return { signer, ...pq };
  } finally {
    bytes.fill(0);
  }
}

export function createProfile(name: string) {
  const path = pathFor(name);
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", passwordKey(salt), iv);
  cipher.setAAD(Buffer.from(`Keyvora testnet v1/${name}`));
  const seeds = randomBytes(64);
  const encrypted = Buffer.concat([
    salt,
    iv,
    cipher.update(seeds),
    cipher.final(),
    cipher.getAuthTag(),
  ]);
  mkdirSync(".keyvora", { recursive: true, mode: 0o700 });
  writeFileSync(path, encrypted, { mode: 0o600, flag: "wx" });
  return unpack(seeds);
}

export function loadProfile(name: string) {
  const bytes = readFileSync(pathFor(name));
  if (bytes.length !== 108) throw Error("Invalid encrypted profile");
  const decipher = createDecipheriv(
    "aes-256-gcm",
    passwordKey(bytes.subarray(0, 16)),
    bytes.subarray(16, 28),
  );
  decipher.setAAD(Buffer.from(`Keyvora testnet v1/${name}`));
  decipher.setAuthTag(bytes.subarray(-16));
  return unpack(
    Buffer.concat([decipher.update(bytes.subarray(28, -16)), decipher.final()]),
  );
}
