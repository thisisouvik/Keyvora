import Experience from "./experience";
import { registry } from "@keyvora/sdk/registry";
export default function Home() {
  return <Experience contract={registry.contract} />;
}
