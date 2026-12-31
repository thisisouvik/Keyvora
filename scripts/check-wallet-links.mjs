import { chromium } from "playwright";
import { randomBytes } from "node:crypto";
import { Keypair, Networks, WebAuth } from "@stellar/stellar-sdk";
import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";
const base = "http://localhost:3117",
  url = base + "/api/profile",
  domain = new URL(base).host;
if (
  process.argv[2] !== "--create-two" ||
  !process.env.KEYVORA_TEST_EMAIL?.includes("@")
)
  throw Error("Requires authorized test inbox and --create-two");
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
  const fund = await fetch("https://friendbot.stellar.org/?addr=" + address, {
    signal: AbortSignal.timeout(45000),
  });
  if (!fund.ok) throw Error();
  await wait(5000);
  stage = "registration";
  for (let i = 0; i < 2; i++) {
    const ctx = await browser.newContext({
      viewport: { width: i ? 320 : 1280, height: 850 },
    });
    const email = process.env.KEYVORA_TEST_EMAIL.replace(
      "@",
      "+keyvoralink" + randomBytes(6).toString("hex") + "@",
    );
    const password = randomBytes(32).toString("hex") + "!Aa";
    await call(ctx, { action: "signup", name: "Link Test", email, password });
    users.push({ ctx });
  }
  const [{ ctx: a }, { ctx: b }] = users;
  stage = "empty state";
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
  stage = "rejection";
  let signed = await proof();
  await link(a, "verify", signed, 403, wrong.publicKey());
  await link(a, "cancel");
  await link(a, "verify", signed, 409);
  stage = "expiry";
  signed = await proof();
  await wait(15500);
  await link(a, "verify", signed, [403, 409]);
  stage = "link";
  signed = await proof();
  await link(b, "verify", signed, 409);
  signed = await proof();
  await link(a, "verify", signed);
  await link(a, "verify", signed, 409);
  stage = "isolation";
  assert.equal((await link(b, "list")).links.length, 0);
  await link(b, "unlink", undefined, 404);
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
  console.log(
    "Live link, reload, isolation, replay, cancellation, expiry and unlink passed",
  );
} catch (e) {
  console.log("Failed", stage, e.name);
  process.exitCode = 1;
} finally {
  for (const { ctx } of users) {
    try {
      await call(ctx, { action: "logout" });
      assert.equal((await ctx.request.get(url)).status(), 401);
      console.log("Signed out. Admin cleanup required.");
    } catch {
      console.log("Logout unconfirmed");
      process.exitCode = 1;
    }
  }
  await browser.close();
}
