import { network } from "@keyvora/sdk";
export default function Home() {
  return <main><h1>Keyvora</h1><p>Post-quantum key registry for Stellar accounts</p><p>Network · {network.name}</p></main>;
}
