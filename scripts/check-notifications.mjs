import assert from "node:assert/strict";
import { Keypair, WebAuth, Networks } from "@stellar/stellar-sdk";
import { RegistryClient } from "@keyvora/sdk/registry";
import { createBackup } from "../apps/web/app/enroll/backup.ts";
import {
  prepareEnrollment,
  confirmEnrollment,
} from "../apps/web/app/enroll/operations.ts";
import {
  inspectVault,
  prepareVault,
  verifyReceipt,
} from "../apps/web/app/recovery/vault.ts";

if (!process.argv.includes("--live"))
  throw Error("Use --live to run the disposable Stellar testnet vault test.");

import { execFileSync } from "node:child_process";
import { collect } from "../apps/notifications/collect.mjs";
import { chromium } from "playwright";
import { setTimeout as wait } from "node:timers/promises";
const base = "http://localhost:3117";

const account = process.argv.includes("--fresh") ? {
  email: process.env.KEYVORA_TEST_EMAIL.replace("@", "+keyvoralink"+crypto.randomUUID().slice(-12)+"@"),
  password: crypto.randomUUID()+"Aa9!"
} : JSON.parse(
  execFileSync(
    "powershell.exe",
    [
      "-NoProfile",
      "-NonInteractive",
      "-Command",
      "$c=Import-Clixml .keyvora/hosted-check.xml; @{email=$c.UserName;password=$c.GetNetworkCredential().Password}|ConvertTo-Json -Compress",
    ],
    { encoding: "utf8" },
  ),
);
if (!account.email.includes("+keyvoralink")) throw Error();
const browser = await chromium.launch({ channel: "chrome" });
try {
  const ctx = await browser.newContext();
  async function call(body, status = 200) {
    const r = await ctx.request.post(base + "/api/profile", {
      headers: { origin: base },
      data: body,
    });
    if (r.status() !== status) throw Error(body.operation + " " + r.status());
    return r.json();
  }
  if(process.argv.includes("--fresh")) await call({action:"signup",name:"Link Test",...account});
  else await call({ action: "login", ...account });
  const client = new RegistryClient();
  await client.checkDeployment();
  const signer = Keypair.random();
  const owner = signer.publicKey();

  const password = crypto.randomUUID();
  const backup = await createBackup(owner, password);
  const fund = await fetch("https://friendbot.stellar.org/?addr=" + owner, {
    signal: AbortSignal.timeout(45000),
  });
  assert(fund.ok);
  await fund.arrayBuffer();
  console.log("Disposable account", owner);

  async function send(tx, source = signer) {
    assert.equal(tx.source, source.publicKey());
    tx.sign(source);
    const receipt = await client.submit(tx);
    console.log(receipt.hash, receipt.ledger);
    return receipt;
  }
  const link = (operation, signed) =>
    call({ action: "wallet", operation, address: owner, signed });

  const proof = await link("challenge");
  const { tx } = WebAuth.readChallengeTx(
    proof.challenge,
    proof.signer,
    Networks.TESTNET,
    "localhost:3117",
    "localhost:3117",
  );
  tx.sign(signer);
  await link("verify", tx.toXDR());
  await link("subscribe");
  assert.equal((await link("inbox")).messages.length, 0);
  console.log("Subscribed before enrollment. Empty baseline confirmed.");
  let binding = null;
  for (const sealing of [false, true]) {
    const tx = await prepareEnrollment(
      client,
      owner,
      binding,
      backup.publicKey,
      backup.file,
      password,
      false,
    );
    binding = await confirmEnrollment(
      client,
      owner,
      await send(tx),
      backup.publicKey,
      binding,
      sealing,
    );
  }
  let state = null;

  async function action(name) {
    const tx = await prepareVault(client, owner, name, state, undefined);
    const receipt = await send(tx, signer);
    state = await verifyReceipt(
      client,
      owner,
      name,
      receipt,
      state?.id ?? "",
      undefined,
    );
    console.log(name, state.id, state.cutoff, state.paidTo);
    assert.deepEqual(await inspectVault(client, owner, state.id), state);
  }
  await action("deploy");
  await action("deposit");
  await action("withdraw");
  assert.equal(state.paidTo, owner);
  const expected = ["withdrawn", "deposited", "sealed"];
  let messages = [];
  for (let attempt = 0; attempt < 20; attempt++) {
    await collect(process.env.DELIVERY_DATABASE_URL);
    messages = (await link("inbox")).messages;
    if (messages.length === 3) break;
    console.log("Waiting for index", messages.length);
    await wait(15000);
  }
  assert.deepEqual(
    messages.map((m) => m.kind),
    expected,
  );
  await collect(process.env.DELIVERY_DATABASE_URL);
  assert.equal((await link("inbox")).messages.length, 3);
  const page = await ctx.newPage();
  await page.goto(base + "/profile");
  await page.getByText("Inbox (3 unread)").waitFor();
  await page.getByText("Inbox (3 unread)").click();
  await page.getByText("Mark all read").click();
  await page.getByText("Inbox (0 unread)").waitFor();
  await page.reload();
  await page.getByText("Inbox (0 unread)").waitFor();
  console.log("Three events, deduplication and read persistence passed");
  await link("unsubscribe");
  await collect(process.env.DELIVERY_DATABASE_URL);
  assert.equal((await link("inbox")).messages.length, 0);
  console.log("Opt-out passed");
  await call({ action: "delete" }, 202);
  assert.equal((await ctx.request.get(base + "/api/profile")).status(), 401);
  console.log("Deletion queued and session revoked");
} finally {
  await browser.close();
}
