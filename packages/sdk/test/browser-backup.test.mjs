import test from "node:test";
import assert from "node:assert/strict";
import {
  createBackup,
  withBackup,
} from "../../../apps/web/app/enroll/backup.ts";
import { Keypair } from "@stellar/stellar-sdk";

test("browser backup authenticates account, password and bytes and clears signing material", async () => {
  const owner = Keypair.random().publicKey(),
    password = crypto.randomUUID();
  await assert.rejects(createBackup(owner, "short"));
  const { file, publicKey } = await createBackup(owner, password);
  let cleared;
  await withBackup(owner, file, password, (pk, sk) => {
    assert.deepEqual(pk, publicKey);
    cleared = sk;
  });
  assert.ok(cleared.every((b) => b === 0));
  const fail = () => assert.fail("unexpected restore");
  for (const [address, data, pass] of [
    [owner, file, "wrong"],
    [Keypair.random().publicKey(), file, password],
    [owner, file.slice(1), password],
    [owner, file.with(-1, file.at(-1) ^ 1), password],
  ]) {
    let unlocked = false;
    await assert.rejects(
      withBackup(address, data, pass, () => {
        unlocked = true;
      }),
    );
    if (unlocked) fail();
  }
});
