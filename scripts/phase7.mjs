import { chromium } from "playwright";
import assert from "node:assert/strict";
import { once } from "node:events";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { resolve } from "node:path";
import { mkdirSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";

const probe = createServer().listen(0, "127.0.0.1");
await once(probe, "listening");
const { port } = probe.address();
await new Promise((done) => probe.close(done));
const base = "http://127.0.0.1:" + port;

import { Keypair, TransactionBuilder } from "@stellar/stellar-sdk";
import { network } from "@keyvora/sdk";
import { registry, hex } from "@keyvora/sdk/registry";
import { createBackup, withBackup } from "../apps/web/app/enroll/backup.ts";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
const live = process.argv.includes("--live");
const signer = Keypair.random(),
  owner = signer.publicKey();
const password = crypto.randomUUID();
const path = "evidence/phase7/";
mkdirSync(path, { recursive: true });
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || "chrome",
});
const server = spawn(
  process.execPath,
  [
    resolve("node_modules/next/dist/bin/next"),
    "start",
    "-H",
    "127.0.0.1",
    "-p",
    String(port),
  ],
  { cwd: resolve("apps/web"), stdio: "inherit" },
);
const closed = once(server, "exit");
try {
  for (let i = 0; i < 100; i++) {
    try {
      await fetch(base);
      break;
    } catch {
      await delay(200);
    }
  }

  let mode = "wrong",
    signed = 0;
  const destinations = new Set(),
    traffic = [],
    logs = [],
    states = [];
  const inspect = async (page) => {
    states.push(
      JSON.stringify(await page.context().storageState({ indexedDB: true })),
      await page.evaluate(() => JSON.stringify(sessionStorage)),
    );
  };
  async function open() {
    const page = await browser.newPage({
      viewport: { width: 1100, height: 850 },
    });
    page.setDefaultTimeout(18000);
    page.on("request", (r) => {
      const origin = new URL(r.url()).origin;
      if (origin === base && r.method() !== "GET")
        destinations.add("unexpected write");
      destinations.add(origin);
    });
    page.on("request", (r) =>
      traffic.push(
        r.url() +
          " " +
          JSON.stringify(r.headers()) +
          " " +
          (r.postData() || ""),
      ),
    );
    page.on("console", (msg) => logs.push(msg.text()));
    page.on("pageerror", (err) => {
      console.log("Page error", err.name);
      logs.push(err.message);
    });
    page.on("requestfailed", (r) =>
      console.log(
        "Request failed",
        new URL(r.url()).hostname,
        r.failure()?.errorText,
      ),
    );
    await page.exposeFunction("respond", async (m) => {
      const result = {
        publicKey:
          mode === "changed" && m.type === "REQUEST_PUBLIC_KEY"
            ? Keypair.random().publicKey()
            : owner,
        isConnected: true,
        networkDetails: {
          network: "TESTNET",
          networkPassphrase: mode === "wrong" ? "wrong" : network.passphrase,
        },
      };
      if (m.type === "SUBMIT_TRANSACTION") {
        if (mode === "reject")
          return { apiError: { code: 1, message: "declined" } };
        assert(
          live &&
            signed < 2 &&
            m.networkPassphrase === network.passphrase &&
            m.accountToSign === owner,
        );
        const tx = TransactionBuilder.fromXDR(
          m.transactionXdr,
          network.passphrase,
        );
        assert.equal(tx.source, owner);
        assert.equal(tx.operations.length, 1);
        assert.equal(tx.operations[0].type, "invokeHostFunction");
        assert(tx.toXDR().length < 30000);
        tx.sign(signer);
        signed++;
        return { signedTransaction: tx.toXDR(), signerAddress: owner };
      }
      return result;
    });
    await page.addInitScript(() =>
      window.addEventListener("message", async ({ data }) => {
        if (data?.source === "FREIGHTER_EXTERNAL_MSG_REQUEST")
          window.postMessage(
            {
              source: "FREIGHTER_EXTERNAL_MSG_RESPONSE",
              messagedId: data.messageId,
              ...(await window.respond(data)),
            },
            location.origin,
          );
      }),
    );
    await page.goto(base + "/enroll");
    return page;
  }
  let page = await open();
  const click = (name) => page.getByRole("button", { name }).click();
  const visible = async (text) => {
    try {
      await page
        .getByText(text, { exact: false })
        .first()
        .waitFor({ timeout: 30000 });
    } catch {
      console.log("Step", text, await page.locator("output").allTextContents());
      throw Error("Screen check failed");
    }
  };
  await click("Connect Varial");
  await visible("Switch your wallet");
  mode = "ok";
  await click("Connect Varial");
  await visible("No binding yet");
  await page.getByLabel("New backup password").fill(password);
  const download = page.waitForEvent("download");
  await click("Create encrypted backup");
  const buffer = readFileSync(await (await download).path());
  const fingerprint = await page
    .locator(".enroll-card code")
    .last()
    .textContent();
  await inspect(page);
  await page.close();
  page = await open();
  await click("Connect Varial");
  await visible("No binding yet");
  const restore = async (bytes, pw) => {
    await page.locator("input[type=file]").setInputFiles({
      name: "test.kvbackup",
      mimeType: "application/octet-stream",
      buffer: bytes,
    });
    await page.getByLabel("Backup password", { exact: true }).fill(pw);
    await click("Restore locally");
  };
  await restore(buffer, "wrong");
  await visible("Check the password");
  await restore(buffer, password);
  await visible("Backup verified");
  assert.equal(
    await page.locator(".enroll-card code").last().textContent(),
    fingerprint,
  );
  mode = "changed";
  await click("Bind key");
  await visible("account changed");
  console.log(
    "Network, fresh restore, password, fingerprint and account checks passed",
  );
  if (live) {
    const fund = await fetch("https://friendbot.stellar.org/?addr=" + owner);
    assert(fund.ok, "Friendbot unavailable");
    await fund.arrayBuffer();
    await delay(4000);
    mode = "reject";
    await click("Bind key");
    await visible("Approval declined");
    mode = "ok";
    await page.route("**/soroban-testnet.stellar.org/**", async (route) => {
      if (route.request().postData()?.includes('"getTransaction"'))
        return route.abort();
      await route.continue();
    });
    await page.getByRole("button", { name: "Bind key" }).dblclick();
    await visible("Could not confirm");
    assert.equal(signed, 1);
    await inspect(page);
    await page.unrouteAll();
    await delay(6500);
    await page.reload();
    await click("Connect Varial");
    await visible("Pending binding found");
    const other = await createBackup(owner, password);
    await restore(Buffer.from(other.file), password);
    await visible("does not match");
    await restore(buffer, password);
    await visible("Backup verified");
    await page.getByLabel("Backup password").fill(password);
    await page.getByRole("checkbox").check();
    await click("Seal proof");
    await visible("Sealed on Stellar testnet");
    assert.equal(signed, 2);
    const cli = JSON.parse(
      execFileSync(
        process.execPath,
        ["apps/cli/src/index.ts", "status", owner],
        { encoding: "utf8" },
      ),
    );
    assert.equal(cli.status, "sealed");
    assert.equal(cli.contract, registry.contract);
    assert.equal(cli.record.commitment, fingerprint);
    assert.equal(
      await page.locator("a.primary").getAttribute("href"),
      "/#account/" + owner,
    );
    await page.screenshot({ path: path + "receipt.png", fullPage: true });
    writeFileSync(
      path + "public.json",
      JSON.stringify(
        {
          wallet: "Varial SDK 7.0.0 with simulated extension",
          owner,
          fingerprint,
          contract: cli.contract,
          ledger: cli.record.sealed.ledger,
        },
        null,
        2,
      ),
    );
    console.log(
      "CLI confirmed sealed testnet account",
      owner,
      cli.record.sealed.ledger,
    );
  }
  await page.setViewportSize({ width: 360, height: 800 });
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await inspect(page);
  const secrets = [
    password,
    signer.secret(),
    buffer.toString("base64"),
    hex(buffer),
  ];
  await withBackup(owner, new Uint8Array(buffer), password, (_, sk) =>
    secrets.push(hex(sk), Buffer.from(sk).toString("base64")),
  );
  for (const value of [...traffic, ...logs, ...states])
    assert(
      !secrets.some((secret) => value.includes(secret)),
      "Sensitive value detected",
    );
  assert(!traffic.some((v) => v.includes("/api/") || v.includes("neon.tech")));
  assert.deepEqual(
    destinations,
    new Set([base, new URL(registry.rpcUrl).origin]),
  );
  console.log("Mobile width and storage, log and network checks passed");
} finally {
  server.kill();
  await closed;
  await browser.close();
}
