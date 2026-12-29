import assert from "node:assert/strict";

const base = new URL(process.argv[2]).origin;
const origin = "https://keyvora-preview.souvikmandals10.workers.dev";
async function request(path) {
  const response = await fetch(base + path, {
    signal: AbortSignal.timeout(15000),
  });
  assert.equal(response.status, 200, path);
  return response;
}
const sitemap = await (await request("/sitemap.xml")).text();
assert(
  (await (await request("/robots.txt")).text()).includes(
    origin + "/sitemap.xml",
  ),
);
const titles = new Set();
for (const path of [
  "/",
  "/how-it-works",
  "/recovery-drill",
  "/developers",
  "/developers/agents",
  "/check-account",
  "/faq",
  "/enroll",
  "/dashboard",
  "/recovery",
]) {
  const response = await request(path);
  assert.match(
    response.headers.get("content-security-policy") ?? "",
    /frame-ancestors 'none'/,
  );
  const html = await response.text();
  const title = html.match(/<title>([^<]+)<\/title>/)?.[1];
  assert(title?.includes("Keyvora"), path);
  titles.add(title);
  const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
  assert(canonical, path);
  assert.equal(new URL(canonical).href, origin + path);
  for (const fragment of [
    'name="description"',
    'property="og:image" content="' + origin + '/share.png"',
    'name="twitter:card" content="summary_large_image"',
    'href="/keyvora.svg"',
  ]) {
    assert(html.includes(fragment), path + " missing " + fragment);
  }
  assert.equal(
    sitemap.includes("<loc>" + origin + path + "</loc>"),
    path !== "/enroll" && path !== "/dashboard" && path !== "/recovery",
    path,
  );
  assert.equal(
    html.includes('content="noindex,'),
    path === "/enroll" || path === "/dashboard" || path === "/recovery",
    path,
  );
}
assert.equal(titles.size, 10);
for (const path of [
  "/keyvora.svg",
  "/apple-touch-icon.png",
  "/share.png",
  "/dawn.webp",
  "/agents/codex.png",
  "/agents/claude.svg",
  "/agents/cursor.svg",
]) {
  assert.match(
    (await request(path)).headers.get("content-type") ?? "",
    /^image\//,
  );
}
console.log(
  "Verified titles, canonical links, index rules, headers and brand assets for all ten routes.",
);
