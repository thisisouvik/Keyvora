import { registry } from "@keyvora/sdk/registry";
import { metadataFor } from "../seo";
import Dashboard from "./dashboard";
import "./style.css";

export const metadata = metadataFor("dashboard");

export default function Page() {
  return <Dashboard contract={registry.contract} />;
}
