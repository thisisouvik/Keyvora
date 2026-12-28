import { registry } from "@keyvora/sdk/registry";
import Experience from "../experience";
import { metadataFor } from "../seo";

export const metadata = metadataFor("developers");

export default function DeveloperPage() {
  return <Experience contract={registry.contract} section="developers" />;
}
