import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { appendFileSync, readFileSync } from "node:fs";

const {
  GITHUB_SHA: sha,
  GITHUB_REPOSITORY: repo,
  GITHUB_OUTPUT: output,
} = process.env;
const config = JSON.parse(readFileSync("wrangler.jsonc", "utf8"));
assert.equal(config.name, "keyvora-preview");
assert.equal(process.env.GITHUB_REF, "refs/heads/main");
assert.match(sha, /^[a-f0-9]{40}$/);
assert.equal(
  execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
  sha,
);
const wrangler = "../../node_modules/wrangler/bin/wrangler.js";
function current() {
  const status = JSON.parse(
    execFileSync(
      process.execPath,
      [wrangler, "deployments", "status", "--json"],
      { encoding: "utf8" },
    ),
  );
  assert.equal(status.versions.length, 1);
  assert.equal(status.versions[0].percentage, 100);
  const version = status.versions[0].version_id;
  assert.match(version, /^[a-f0-9-]{36}$/);
  return version;
}
const previous = current();
const head = execFileSync(
  "gh",
  ["api", `repos/${repo}/branches/main`, "--jq", ".commit.sha"],
  { encoding: "utf8" },
).trim();
if (head !== sha) {
  console.log("Skipping superseded revision", sha);
  appendFileSync(output, "published=false\n");
} else {
  console.log("Rollback target", previous);
  execFileSync(
    process.execPath,
    [wrangler, "deploy", "--config", "wrangler.jsonc", "--message", `Keyvora ${sha}`],
    // The checked OpenNext build is already complete. Upload it directly.
    { stdio: "inherit", env: { ...process.env, OPEN_NEXT_DEPLOY: "true" } },
  );
  const version = current();
  assert.notEqual(version, previous);
  appendFileSync(
    output,
    `published=true\nprevious=${previous}\nversion=${version}\n`,
  );
  appendFileSync(
    process.env.GITHUB_STEP_SUMMARY,
    `Revision \`${sha}\`\n\nWorker version \`${version}\`\n\nRollback target \`${previous}\`\n`,
  );
}
