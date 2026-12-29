import { StellarWalletsKit as kit } from "@creit.tech/stellar-wallets-kit/sdk";
import { Networks } from "@creit.tech/stellar-wallets-kit/types";
import { VarialModule } from "@creit.tech/stellar-wallets-kit/modules/varial";
import { ScopulyModule } from "@creit.tech/stellar-wallets-kit/modules/scopuly";
import { CactusLinkModule } from "@creit.tech/stellar-wallets-kit/modules/cactuslink";
import { disconnect as revokeVarial, isAllowed } from "@stellar/varial-sdk";
import { StrKey } from "@stellar/stellar-sdk";
import { network } from "@keyvora/sdk";

export class Notice extends Error {}

const modules = [
  new VarialModule(),
  new ScopulyModule(),
  new CactusLinkModule(),
];
kit.init({ modules, network: Networks.TESTNET });

function select(id: string) {
  const provider = modules.find((item) => item.productId === id);
  if (!provider) throw new Notice("Choose a wallet to reconnect.");
  kit.setWallet(id);
  return provider;
}

async function verify(id: string, address: string) {
  const provider = select(id);
  if (!StrKey.isValidEd25519PublicKey(address))
    throw new Notice("Reconnect to confirm your account.");
  if (provider instanceof VarialModule) {
    const permission = await isAllowed();
    if (permission.error || !permission.isAllowed)
      throw new Notice("Wallet access expired. Unlock Varial and reconnect.");
  }
  const { networkPassphrase } = await kit.getNetwork();
  if (networkPassphrase !== network.passphrase)
    throw new Notice("Switch your wallet to Stellar testnet and reconnect.");
  const active = await provider.getAddress({ skipRequestAccess: true });
  if (active.address !== address)
    throw new Notice("Your wallet account changed. Reconnect to continue.");
  return { id, address, name: provider.productName };
}

export async function restore(session: string) {
  const [id, address] = session.includes("/")
    ? session.split("/")
    : ["varial", session];
  return verify(id, address);
}

export async function request(id: string) {
  if (!window.isSecureContext)
    throw new Notice("Use HTTPS or localhost to connect your wallet.");
  const provider = select(id);
  if (!(await provider.isAvailable()))
    throw new Notice(
      `Open the ${provider.productName} wallet extension in this browser and try again.`,
    );
  const { address } = await provider
    .getAddress({ skipRequestAccess: false })
    .catch(() => {
      throw new Notice(
        "Access declined or unavailable. Open your wallet and try again.",
      );
    });
  return verify(id, address);
}

export async function disconnect(id: string) {
  const provider = select(id);
  if (provider instanceof VarialModule) {
    const result = await revokeVarial();
    if (result.error)
      throw new Notice("Disconnected here. Check site permissions in Varial.");
  } else if (provider instanceof ScopulyModule) {
    await provider.disconnect();
  } else {
    throw new Notice(
      "Disconnected here. Manage site permissions in Cactus Link.",
    );
  }
}
