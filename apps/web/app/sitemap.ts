import { origin } from "./seo";
import { pages } from "./pages";
export default function sitemap() {
  return ["", ...Object.keys(pages), "developers/agents"].map((path) => ({
    url: `${origin}/${path}`,
  }));
}
