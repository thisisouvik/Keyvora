import { origin } from "./seo";
import { pages } from "./pages";
export default function sitemap() {
  return ["", ...Object.keys(pages)].map((path) => ({
    url: `${origin}/${path}`,
  }));
}
