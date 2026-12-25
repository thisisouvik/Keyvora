import * as wallet from "@stellar/varial-sdk";
import {
  Keypair,
  StrKey,
  Transaction,
  TransactionBuilder,
} from "@stellar/stellar-sdk";
import { network } from "@keyvora/sdk";
import { hex } from "@keyvora/sdk/registry";

export class Notice extends Error {}

export async function checkWallet(owner: string) {
  const current = await wallet.getNetwork();
  if (current.error || current.networkPassphrase !== network.passphrase)
    throw new Notice("Switch your wallet to Stellar testnet and reconnect.");
  const active = await wallet.getAddress();
  if (active.error || active.address !== owner)
    throw new Notice(
      "Your wallet account changed. Reconnect before continuing.",
    );
}
export async function connect() {
  if (!(await wallet.isConnected()).isConnected)
    throw new Notice(
      "Open the Varial wallet extension in this browser and try again.",
    );
  const result = await wallet.requestAccess();
  if (result.error || !StrKey.isValidEd25519PublicKey(result.address))
    throw new Notice("Wallet access was declined or unavailable.");
  await checkWallet(result.address);
  return result.address;
}

export async function authorize(owner: string, tx: Transaction) {
  await checkWallet(owner);
  if (tx.source !== owner || tx.networkPassphrase !== network.passphrase)
    throw new Notice("Unexpected transaction source or network.");
  const response = await wallet.signTransaction(tx.toXDR(), {
    networkPassphrase: network.passphrase,
    address: owner,
  });
  if (response.error || !response.signedTxXdr)
    throw new Notice(
      "Approval declined or unavailable. Nothing was submitted.",
    );
  await checkWallet(owner);
  const signed = TransactionBuilder.fromXDR(
    response.signedTxXdr,
    network.passphrase,
  );
  if (
    response.signerAddress !== owner ||
    !(signed instanceof Transaction) ||
    hex(signed.hash()) !== hex(tx.hash()) ||
    signed.signatures.length !== 1 ||
    !Keypair.fromPublicKey(owner).verify(
      tx.hash(),
      signed.signatures[0].signature,
    )
  )
    throw new Notice(
      "Wallet response did not match the requested transaction.",
    );
  return signed;
}
