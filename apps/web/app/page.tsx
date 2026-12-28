import Experience from "./experience";
import { metadataFor } from "./seo";
export const metadata = metadataFor("home");
import { registry } from "@keyvora/sdk/registry";
export default function Home() {
  return <Experience contract={registry.contract} />;
}
