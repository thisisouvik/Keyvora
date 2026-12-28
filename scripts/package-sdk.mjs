import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync, copyFileSync } from "node:fs";
import meta from "../packages/sdk/package.json" with { type: "json" };

const out = "packages/sdk/dist";
mkdirSync(out, { recursive: true });
execFileSync(
  process.execPath,
  [
    "node_modules/typescript/bin/tsc",
    "--ignoreConfig",
    "--types",
    "node",
    "--module",
    "NodeNext",
    "--target",
    "ES2022",
    "--strict",
    "--declaration",
    "--rootDir",
    "packages/sdk/src",
    "--outDir",
    out,
    ...Object.values(meta.exports).map((p) => "packages/sdk/" + p),
  ],
  { stdio: "inherit" },
);
const exports = Object.fromEntries(
  Object.entries(meta.exports).map(([key, p]) => [
    key,
    p.replace("./src/", "./").replace(".ts", ".js"),
  ]),
);
const files = Object.values(exports).flatMap((p) => [
  p,
  p.replace(".js", ".d.ts"),
]);
for (const file of ["LICENSE", "NOTICE"]) {
  copyFileSync(file, out + "/" + file);
  files.push(file);
}
writeFileSync(
  out + "/package.json",
  JSON.stringify(
    {
      ...meta,
      private: false,
      exports,
      files,
      engines: { node: ">=22" },
      publishConfig: { access: "public" },
    },
    null,
    2,
  ),
);
copyFileSync("packages/sdk/README.md", out + "/README.md");
mkdirSync(".keyvora", { recursive: true });
execFileSync(
  process.execPath,
  [
    process.env.npm_execpath,
    "pack",
    "./" + out,
    "--pack-destination",
    ".keyvora",
    "--ignore-scripts",
  ],
  { stdio: "inherit" },
);
