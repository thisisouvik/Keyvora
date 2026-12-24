import { Address, hash, nativeToScVal, xdr } from "@stellar/stellar-sdk";
import { ml_dsa65 } from "@noble/post-quantum/ml-dsa.js";

export const enrollmentContext = new TextEncoder().encode("keyvora:v1");

export interface Enrollment {
  passphrase: string;
  contract: string;
  owner: string;
  commitment: Uint8Array;
  nonce: bigint;
}

export function enrollmentBytes(input: Enrollment): Uint8Array {
  if (
    input.commitment.length !== 32 ||
    input.nonce < 1n ||
    input.nonce > 0xffffffffffffffffn
  ) {
    throw new RangeError("Invalid commitment or revision");
  }
  if (!input.contract.startsWith("C") || !input.owner.startsWith("G")) {
    throw new TypeError("Expected contract and classic owner addresses");
  }
  return xdr.ScVal.scvVec([
    nativeToScVal(hash(new TextEncoder().encode(input.passphrase))),
    new Address(input.contract).toScVal(),
    new Address(input.owner).toScVal(),
    nativeToScVal(input.commitment),
    nativeToScVal(input.nonce, { type: "u64" }),
  ]).toXDR();
}

export function verifyEnrollment(
  input: Enrollment,
  publicKey: Uint8Array,
  signature: Uint8Array,
) {
  if (publicKey.length !== 1952 || signature.length !== 3309) return false;
  if (!hash(publicKey).every((byte, i) => byte === input.commitment[i]))
    return false;
  return ml_dsa65.verify(signature, enrollmentBytes(input), publicKey, {
    context: enrollmentContext,
  });
}
