import { registry } from "@keyvora/sdk/registry";
import Experience from "../experience";
import { metadataFor } from "../seo";
import { pages, type Section } from "../pages";

export const dynamicParams = false;
export function generateStaticParams() {
  return Object.keys(pages)
    .filter((section) => section !== "developers")
    .map((section) => ({ section }));
}
type Props = { params: Promise<{ section: Section }> };
export async function generateMetadata({ params }: Props) {
  const { section } = await params;
  return metadataFor(section);
}
export default async function SectionPage({ params }: Props) {
  const { section } = await params;
  return (
    <Experience key={section} contract={registry.contract} section={section} />
  );
}
