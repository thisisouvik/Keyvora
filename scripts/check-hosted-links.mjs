import { chromium } from "playwright";
import { randomBytes } from "node:crypto";
import { Keypair, Networks, WebAuth } from "@stellar/stellar-sdk";
import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";
const base = process.argv.includes("--local")
    ? "http://localhost:3117"
    : "https://keyvora-preview.souvikmandals10.workers.dev",
  url = base + "/api/profile",
  domain = new URL(base).host;
if (
  process.argv[2] !== "--hosted-one" ||
  !process.env.KEYVORA_TEST_EMAIL?.includes("@")
)
  throw Error("Requires authorized test inbox and --hosted-one");
const wallet = Keypair.random(),
  address = wallet.publicKey(),
  wrong = Keypair.random();
const browser = await chromium.launch({ channel: "chrome" });
let stage = "Friendbot";
const users = [];
async function call(ctx, body, status = 200) {
  const r = await ctx.request.post(url, {
    headers: { Origin: base },
    data: body,
  });
  console.log(body.operation ?? body.action, r.status());
  assert([status].flat().includes(r.status()));
  assert(r.headers()["cache-control"].includes("no-store"));
  return r.json();
}
const link = (ctx, operation, signed, status, account = address) =>
  call(ctx, { action: "wallet", operation, address: account, signed }, status);
try {
  if (!process.argv.includes("--diagnose")) {
    const fund = await fetch("https://friendbot.stellar.org/?addr=" + address, {
      signal: AbortSignal.timeout(45000),
    });
    if (!fund.ok) throw Error();
    await wait(5000);
  }
  stage = "registration";
  for (let i = 0; i < 1; i++) {
    const ctx = await browser.newContext({
      viewport: { width: i ? 320 : 1280, height: 850 },
    });
    const email = process.env.KEYVORA_TEST_EMAIL.replace(
      "@",
      "+keyvoralink" + randomBytes(6).toString("hex") + "@",
    );
    const password = randomBytes(32).toString("hex") + "!Aa";
    if (!process.argv.includes("--diagnose"))
      await link(ctx, "list", undefined, 401);
    const file = ".keyvora/hosted-check.xml";
    const { execFileSync } = await import("node:child_process");
    const run = (command, input) =>
      execFileSync(
        "powershell.exe",
        ["-NoProfile", "-NonInteractive", "-Command", command],
        { input, encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] },
      );
    const fs = await import("node:fs");
    if (fs.existsSync(file)) {
      const stored = JSON.parse(
        run(
          "$c=Import-Clixml .keyvora/hosted-check.xml; @{email=$c.UserName;password=$c.GetNetworkCredential().Password}|ConvertTo-Json -Compress",
        ),
      );
      await call(ctx, {
        action: "login",
        email: stored.email,
        password: stored.password,
      });
      users.push({ ctx, ...stored });
      continue;
    }
    await call(ctx, { action: "signup", name: "Link Test", email, password });
    run(
      "$v=[Console]::In.ReadToEnd()|ConvertFrom-Json; [PSCredential]::new($v.email,(ConvertTo-SecureString $v.password -AsPlainText -Force))|Export-Clixml .keyvora/hosted-check.xml -NoClobber",
      JSON.stringify({ email, password }),
    );
    users.push({ ctx, password, email });
  }
  const [{ ctx: a }] = users;
  if (process.argv.includes("--check-ui")) {
    const p = await a.newPage();
    await p.goto(base + "/profile");
    await p.getByText("Linked wallets", { exact: true }).waitFor();
    await p.getByRole("button", { name: "Send verification code" }).click();
    await p.getByLabel("Six-digit email code").waitFor();
    assert.equal(
      await p.getByText("Linked wallets", { exact: true }).count(),
      1,
    );
    console.log("Inline verification and wallet controls passed");
  }
  stage = "empty state";
  if (!process.argv.includes("--diagnose"))
    assert.equal((await link(a, "list")).links.length, 0);
  const proof = async () => {
    const { challenge, signer } = await link(a, "challenge");
    const { tx, clientAccountID } = WebAuth.readChallengeTx(
      challenge,
      signer,
      Networks.TESTNET,
      domain,
      domain,
    );
    assert(clientAccountID === address);
    tx.sign(wallet);
    return tx.toXDR();
  };
  stage = "email delivery";
  if (
    process.argv.includes("--diagnose") &&
    !process.argv.includes("--check-ui")
  )
    await call(a, { action: "send", email: users[0].email });
  if (process.argv.includes("--diagnose")) {
    console.log("Email request accepted");
  } else {
    stage = "link";
    const signed = await proof();
    await link(a, "verify", signed, 403, wrong.publicKey());
    await link(a, "verify", signed);
    await link(a, "verify", signed, 409);
    assert((await link(a, "list")).links[0].address === address);
    const page = await a.newPage();
    await page.setViewportSize({ width: 320, height: 830 });
    await page.goto(base + "/profile");
    await page.getByText(address, { exact: true }).waitFor();
    await page.reload();
    await page.getByText(address, { exact: true }).waitFor();
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await page.getByRole("button", { name: "Unlink", exact: true }).click();
    await page.getByRole("button", { name: "Confirm unlink" }).click();
    await page.getByText("Wallet unlinked.").waitFor();
    assert.equal((await link(a, "list")).links.length, 0);
    console.log("Hosted link, reload and unlink passed");
    stage = "deletion";
    await call(a, { action: "delete" }, 202);
    assert.equal((await a.request.get(url)).status(), 401);
    console.log("Deletion requested and session revoked");
  }
} catch (e) {
  console.log("Failed", stage, e.name);
  process.exitCode = 1;
} finally {
  await browser.close();
}
