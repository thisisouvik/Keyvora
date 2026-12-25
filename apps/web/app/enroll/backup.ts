import { ml_dsa65 } from "@noble/post-quantum/ml-dsa.js";
import { network } from "@keyvora/sdk";
import { registry } from "@keyvora/sdk/registry";

const utf8 = new TextEncoder();
const version = "keyvora-backup-v1";
const header = utf8.encode(version);
const saltStart = header.length;
const ivStart = saltStart + 16;
const payload = ivStart + 12;
export const fileSize = payload + 32 + 16;

async function cipher(
  file: Uint8Array<ArrayBuffer>,
  owner: string,
  password: string,
) {
  const raw = utf8.encode(password);
  try {
    const base = await crypto.subtle.importKey("raw", raw, "PBKDF2", false, [
      "deriveKey",
    ]);
    const key = await crypto.subtle.deriveKey(
      {
        name: "PBKDF2",
        hash: "SHA-256",
        salt: file.slice(saltStart, ivStart),
        iterations: 600000,
      },
      base,
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"],
    );
    return {
      key,
      params: {
        name: "AES-GCM",
        iv: file.slice(ivStart, payload),
        additionalData: utf8.encode(
          [version, network.passphrase, registry.contract, owner].join("|"),
        ),
      },
    };
  } finally {
    raw.fill(0);
  }
}

export async function createBackup(owner: string, password: string) {
  if (password.trim().length < 12) throw Error("Use at least 12 characters");
  const file = crypto.getRandomValues(new Uint8Array(fileSize));
  file.set(header);
  const { key, params } = await cipher(file, owner, password);
  const seed = crypto.getRandomValues(new Uint8Array(32));
  try {
    file.set(
      new Uint8Array(await crypto.subtle.encrypt(params, key, seed)),
      payload,
    );
    const pair = ml_dsa65.keygen(seed);
    pair.secretKey.fill(0);
    return { file, publicKey: pair.publicKey };
  } finally {
    seed.fill(0);
  }
}

export async function withBackup<T>(
  owner: string,
  file: Uint8Array<ArrayBuffer>,
  password: string,
  use: (publicKey: Uint8Array, secretKey: Uint8Array) => T,
) {
  if (file.length !== fileSize || !header.every((b, i) => file[i] === b))
    throw Error("Invalid backup");
  const { key, params } = await cipher(file, owner, password);
  const seed = new Uint8Array(
    await crypto.subtle.decrypt(params, key, file.slice(payload)),
  );
  try {
    const pair = ml_dsa65.keygen(seed);
    try {
      return use(pair.publicKey, pair.secretKey);
    } finally {
      pair.secretKey.fill(0);
    }
  } finally {
    seed.fill(0);
  }
}
