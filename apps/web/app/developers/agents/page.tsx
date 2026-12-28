import { registry } from "@keyvora/sdk/registry";
import Experience from "../../experience";
import { metadataFor } from "../../seo";

export const metadata = metadataFor("developers/agents");

export default function CodingAgentPage() {
  return (
    <Experience contract={registry.contract} section="developers" agentGuide />
  );
}
