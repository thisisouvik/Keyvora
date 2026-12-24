import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import {
  mkdtempSync,
  readFileSync,
  writeFileSync,
  unlinkSync,
  rmdirSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createProfile, loadProfile } from "../../../apps/cli/src/profile.ts";

test("CLI profiles resume both keys and reject replacement, bad passwords and tampering", () => {
  const cwd = process.cwd();
  const temp = mkdtempSync(join(tmpdir(), "keyvora-"));
  process.chdir(temp);
  const file = ".keyvora/alice.key";
  try {
    const password = randomBytes(32).toString("hex");
    process.env.KEYVORA_PASSWORD = password;
    const original = createProfile("alice");
    assert.throws(() => createProfile("alice"), /EEXIST/);
    assert.throws(() => loadProfile("../alice"), /Invalid/);
    const restored = loadProfile("alice");
    assert.equal(original.signer.publicKey(), restored.signer.publicKey());
    assert.deepEqual(original.publicKey, restored.publicKey);
    process.env.KEYVORA_PASSWORD = randomBytes(32).toString("hex");
    assert.throws(() => loadProfile("alice"), /authenticate/);
    process.env.KEYVORA_PASSWORD = password;
    const bytes = readFileSync(file);
    bytes[45] ^= 1;
    writeFileSync(file, bytes);
    assert.throws(() => loadProfile("alice"), /authenticate/);
  } finally {
    process.chdir(cwd);
    unlinkSync(join(temp, file));
    rmdirSync(join(temp, ".keyvora"));
    rmdirSync(temp);
  }
});
