import { hash } from "@stellar/stellar-sdk";
import { ml_dsa65 } from "@noble/post-quantum/ml-dsa.js";
import { enrollmentContext } from "@keyvora/sdk/enrollment";
import {
  activationOperation,
  bindOperation,
  hex,
  type Binding,
  type RegistryClient,
} from "@keyvora/sdk/registry";
import { withBackup } from "./backup.ts";

export const fingerprint = (key: Uint8Array) => hex(hash(key));

export class EnrollmentNotice extends Error {}

export async function verifyBackup(
  owner: string,
  file: Uint8Array<ArrayBuffer>,
  password: string,
  expected: string,
) {
  const key = await withBackup(owner, file, password, (pk) => pk).catch(() => {
    throw new EnrollmentNotice(
      "Check the password, backup file and wallet account.",
    );
  });
  if (expected && fingerprint(key) !== expected)
    throw new EnrollmentNotice(
      "This key does not match the expected fingerprint.",
    );
  return key;
}

export async function prepareEnrollment(
  client: RegistryClient,
  owner: string,
  reviewed: Binding | null,
  key: Uint8Array,
  backup: Uint8Array<ArrayBuffer>,
  password: string,
  replace: boolean,
) {
  await client.checkDeployment();
  const { record: live } = await client.lookup(owner);
  if (
    live?.sealed ||
    live?.nonce !== reviewed?.nonce ||
    (live && reviewed && hex(live.commitment) !== hex(reviewed.commitment))
  )
    throw new EnrollmentNotice("The registry changed. Refresh status.");

  const account = await client.server.getAccountEntry(owner);
  if (!account.thresholds.value[0] || account.signers.length)
    throw new EnrollmentNotice(
      "Use a disposable testnet account with one active signer.",
    );

  if (replace && (!live || hex(live.commitment) === fingerprint(key)))
    throw new EnrollmentNotice(
      "Replacement requires a different key and a pending binding.",
    );
  if (!live || replace) return client.prepare(owner, bindOperation(owner, key));

  if (hex(live.commitment) !== fingerprint(key))
    throw new EnrollmentNotice("This key does not match the pending binding.");
  const bytes = await client.challenge(owner, live, key);
  const proof = await withBackup(owner, backup, password, (_, sk) =>
    ml_dsa65.sign(bytes, sk, { context: enrollmentContext }),
  ).catch(() => {
    throw new EnrollmentNotice("Check your backup password.");
  });
  return client.prepare(owner, activationOperation(owner, live, key, proof));
}

export async function confirmEnrollment(
  client: RegistryClient,
  owner: string,
  receipt: { hash: string; ledger: number },
  key: Uint8Array,
  reviewed: Binding | null,
  sealing: boolean,
) {
  const event = await client.event(
    receipt,
    owner,
    sealing ? "sealed" : "bound",
  );
  const revision = sealing ? reviewed?.nonce : (reviewed?.nonce ?? 0n) + 1n;
  if (
    event.record.nonce !== revision ||
    hex(event.record.commitment) !== fingerprint(key)
  )
    throw new EnrollmentNotice(
      "The receipt differs from your reviewed key. Refresh status.",
    );
  return event.record;
}
