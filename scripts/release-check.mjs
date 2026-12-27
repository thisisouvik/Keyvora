import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { posix } from "node:path";
import assert from "node:assert/strict";
import { registry } from "@keyvora/sdk/registry";
import deployment from "../evidence/phase3/deployment.json" with {
  type: "json",
};
import drill from "../evidence/phase4/drill.json" with { type: "json" };

const files = new Set(
  execFileSync(
    "git",
    ["ls-files", "-z", "--cached", "--others", "--exclude-standard"],
    { encoding: "utf8" },
  )
    .split("\0")
    .filter(Boolean),
);
const issues = [];
let links = 0;
const text = (file) => readFileSync(file, "utf8");
function inspect(path, client = false) {
  const contents =
    path === ".env.example"
      ? text(path).replace(
          /:(?:READER|IMPORTER|OWNER)_PASSWORD@ep-EXAMPLE/g,
          ":placeholder",
        )
      : text(path);
  if (
    /-----BEGIN [A-Z ]*PRIVATE KEY-----|\bS[A-Z2-7]{55}\b|postgres(?:ql)?:\/\/[^:\s/]+:[^@\s]+@[^/\s]+\.neon\.tech/i.test(
      contents,
    )
  )
    issues.push("Inspect potential secret in " + path);
  if (
    client &&
    /MIGRATION_DATABASE_URL|IMPORT_DATABASE_URL|KEYVORA_PASSWORD|DATABASE_URL/.test(
      contents,
    )
  )
    issues.push("Database or CLI configuration referenced in " + path);
  if (!path.endsWith(".md")) return;
  for (const [, target] of contents.matchAll(
    /\]\((?!https?:|mailto:)([^)]+)\)/g,
  )) {
    const [url, anchor] = target.split("#");
    const dest = url
      ? posix.join(posix.dirname(path), decodeURIComponent(url))
      : path;
    links++;
    if (!files.has(dest) && ![...files].some((f) => f.startsWith(dest + "/")))
      issues.push(path + " missing release target " + dest);
    else if (
      anchor &&
      dest.endsWith(".md") &&
      !text(dest)
        .split("\n")
        .some(
          (line) =>
            line.startsWith("#") &&
            line
              .replace(/^#+\s+/, "")
              .toLowerCase()
              .replace(/[^\p{Letter}\p{Number} _-]/gu, "")
              .replaceAll(" ", "-") === anchor,
        )
    )
      issues.push(path + " missing heading " + target);
  }
}
for (const file of files) {
  if (
    /(^|\/)(\.env(?!\.example$)|\.keyvora\/|\.vercel\/)|\.(key|pem|kvbackup)$/i.test(
      file,
    )
  )
    issues.push("Private path " + file);
  if (!/\.(png|woff2|webp|ttf)$/i.test(file)) inspect(file);
}
const root = "apps/web/.next/static";
const chunks = readdirSync(root, { recursive: true }).filter((f) =>
  f.endsWith(".js"),
);
assert(chunks.length, "Build the web app first");
for (const chunk of chunks) inspect(root + "/" + chunk, true);
assert.equal(deployment.contract, registry.contract);
assert.equal(deployment.wasmHash, registry.wasmHash);
assert.equal(deployment.deploy.ledger, registry.deploymentLedger);
for (const pin of [
  registry.contract,
  drill.drill,
  drill.asset,
  drill.transactions.claim.hash,
  drill.transactions.freeze.hash,
])
  assert(text("README.md").includes(pin), "README missing public pin " + pin);
console.log({ files: files.size, links, clientChunks: chunks.length });
for (const issue of issues) console.error(issue);
if (issues.length) process.exitCode = 1;
