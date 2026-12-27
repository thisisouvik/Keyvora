import { existsSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const app = process.cwd();
const workspace = resolve(app, "../..");
const output = join(app, ".open-next");
const dotenv = /^\.env(?:\.|$)/;
const isLocalEnv = (name) => dotenv.test(name) && name !== ".env.example";

if (process.argv.includes("--build")) {
  for (const directory of [workspace, app]) {
    if (readdirSync(directory).some(isLocalEnv)) {
      throw new Error(
        "Build the Worker in a clean checkout without dotenv files. See docs/operations/cloudflare.md.",
      );
    }
  }
} else {
  const manifest = join(output, "cloudflare", "next-env.mjs");
  if (!existsSync(manifest))
    throw new Error("Build the Worker before packaging.");
  const environment = await import(pathToFileURL(manifest).href);
  if (
    Object.values(environment).some(
      (variables) => Object.keys(variables).length > 0,
    )
  ) {
    throw new Error(
      "Generated Worker includes dotenv values. Rebuild in a clean checkout.",
    );
  }
  if (
    readdirSync(output, { recursive: true, withFileTypes: true }).some(
      (entry) => entry.isFile() && isLocalEnv(entry.name),
    )
  ) {
    throw new Error(
      "Generated Worker includes a dotenv file. Rebuild in a clean checkout.",
    );
  }
}
