import { chromium, firefox } from "playwright";
import assert from "node:assert/strict";
import drill from "../evidence/phase4/drill.json" with { type: "json" };
import history from "../evidence/phase3/lifecycle.json" with { type: "json" };
import { inspectRecoveryVault } from "@keyvora/sdk/vault";
import { RegistryClient, hex } from "@keyvora/sdk/registry";
const base = new URL(process.argv[2]).origin;
const local = ["localhost", "127.0.0.1"].includes(new URL(base).hostname);
const account = process.argv[3] || history.owner;
const client = new RegistryClient();
await client.checkDeployment();
const { record } = await client.lookup(account);
assert(record?.sealed);
const path = "/api/v1/accounts/" + drill.accounts.early;
async function check(url, status) {
  const response = await fetch(base + url, {
    signal: AbortSignal.timeout(30000),
  });
  assert.equal(response.status, status, url + " got " + response.status);
  return response;
}
for (const url of [
  "/api/v1/accounts/bad/live",
  "/api/v1/accounts/" + drill.registry + "/live",
  path + "/live?limit=1",
  ...[
    "limit=0",
    "limit=51",
    "limit=-1",
    "limit=01",
    "limit=1&limit=2",
    "cursor=bad",
    "extra=1",
  ].map((q) => path + "/events?" + q),
])
  await check(url, 400);
await check("/unknown-section", 404);
if (local || process.env.KEYVORA_VAULT_API === "enabled") {
  const owner = "GB32T66PMLNQJOLQMSXRC2OKC3ESH4IY5S6SZY2IEIRW73HANMVEI6JO";
  const contract = "CBXSZWFRXJSGSW5OCVWU6ABHZGZTDOROKDRAUJHLIYG2VBBGK4TOMFZO";
  const route = "/api/v1/accounts/" + owner + "/vaults/";
  const result = await check(route + contract, 200);
  assert.equal(result.headers.get("cache-control"), "no-store");
  assert.deepEqual(
    await result.json(),
    await inspectRecoveryVault(owner, contract),
  );
  await check(route + "invalid", 400);
  await check(route + contract + "?network=mainnet", 400);
  await check(route + drill.registry, 422);
  await check(path + "/vaults/" + contract, 422);
  console.log(
    "Vault API matched SDK and rejected invalid contract, query, code and owner.",
  );
}
const historyExpected = process.env.KEYVORA_HISTORY !== "unavailable";
await check("/api/v1/health", historyExpected ? 200 : 503);
for (const limit of [1, 50])
  await check(path + "/events?limit=" + limit, historyExpected ? 200 : 503);
console.log(
  "API validation, boundaries, unknown route and actual history availability passed",
  base,
);
for (const engine of [chromium, firefox]) {
  const chrome = engine === chromium;
  const browser = await engine.launch(chrome ? { channel: "chrome" } : {});
  const page = await browser.newPage({
    viewport: chrome
      ? { width: 1366, height: 830 }
      : { width: 320, height: 700 },
    reducedMotion: chrome ? "no-preference" : "reduce",
    permissions: chrome ? ["clipboard-read", "clipboard-write"] : [],
  });
  page.setDefaultTimeout(30000);
  const get = (s) => page.locator(s);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.name));
  const close = async () => {
    await page.keyboard.press("Escape");
    await get("dialog").waitFor({ state: "hidden" });
  };
  const see = async (t) =>
    page.getByText(t, { exact: false }).first().waitFor();
  const layout = async () =>
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  const nav = async (slug) => {
    if (!chrome) await get(".menu").click();
    await get('nav a[href="/' + slug + '"]').click();
    await page.waitForURL(base + "/" + slug);
    await get('nav a[aria-current="page"][href="/' + slug + '"]').waitFor({
      state: "attached",
    });
    await layout();
  };
  try {
    await page.goto(base);
    await layout();
    const gold = "rgb(255, 218, 50)";
    for (const selector of [".dashboard-link", ".search button"]) {
      const button = get(selector);
      await button.waitFor();
      assert.equal(
        await button.evaluate((el) => getComputedStyle(el).backgroundColor),
        gold,
        selector,
      );
    }
    assert.equal(
      await get("h1 em")
        .first()
        .evaluate((el) => getComputedStyle(el).color),
      gold,
    );
    if (chrome) {
      await page.getByRole("button", { name: "Pause animation" }).click();
      await page.getByRole("button", { name: "Play animation" }).waitFor();
      assert.equal(
        await page.evaluate(() => sessionStorage.getItem("motion")),
        "off",
      );
      await page.reload();
      await page.getByRole("button", { name: "Play animation" }).click();
      await page.getByRole("button", { name: "Pause animation" }).waitFor();
    } else assert.equal(await get(".pause").isVisible(), false);
    const search = get(".search input");
    await search.fill("bad");
    await search.press("Enter");
    await see("56-character");
    await search.fill("G" + "A".repeat(55));
    await search.press("Enter");
    await see("checksum");
    await close();
    if (process.argv[4]) {
      await page.goto(base + "/#account/" + process.argv[4]);
      await see(/Live testnet .*Pending/);
      await close();
    }
    if (chrome) await page.context().setOffline(true);
    await search.fill(" " + account + " ");
    await search.press("Enter");
    if (chrome) {
      await see("Verification unavailable");
      await page.context().setOffline(false);
      await page.locator("dialog form button").click();
    }
    await see("Live testnet · Sealed");
    await see(hex(record.commitment));
    await page.reload();
    await see(hex(record.commitment));
    if (chrome) {
      await page.getByRole("button", { name: "Copy receipt link" }).click();
      assert.equal(
        await page.evaluate(() => navigator.clipboard.readText()),
        page.url(),
      );
    }
    await close();
    await page.goto(base + "/#account/" + drill.accounts.missing);
    await see("Live testnet · No enrollment found");
    await close();
    await page.goto(base + "/#account/" + history.owner);
    await see("Live testnet · Sealed");
    if (historyExpected) {
      await get(".history summary").first().click();
      await get(".pager button").last().click();
      await see("Page 2");
      await see("Revision 1");
      await get(".pager button").first().click();
      await see("Page 1");
    } else {
      await see("Indexed events unavailable");
      await page.getByText("Retry history").click();
      await see("Indexed events unavailable");
    }
    await close();
    console.log(
      engine.name(),
      "live lookup matches RPC, reload, missing record and history passed",
    );
    await nav("how-it-works");
    await get(".guide-milestones button").last().press("Enter");
    await see("A separate account paid the fee");
    await get("#claim summary").click();
    await get("#claim a").first().waitFor();
    await layout();
    await get("#start a[href='/recovery-drill']").click();
    await page.waitForURL(base + "/recovery-drill");
    for (const role of ["early", "missing", "late"]) {
      const row = get('a[href="#receipt/' + role + '"]');
      await row.press("Enter");
      await get("dialog[open] code").first().waitFor();
      assert.equal(
        await get("dialog code").first().innerText(),
        drill.accounts[role],
      );
      assert(
        await get("dialog").evaluate((el) => el.scrollWidth <= el.clientWidth),
      );
      await close();
    }
    await nav("developers");
    const url = await get("#developers a").first().getAttribute("href");
    assert.equal(
      (await (await check(url, 200)).json()).record.details.sealed.ledger,
      drill.seals.early,
    );
    if (chrome) {
      await get(".sample button").click();
      assert.equal(
        await page.evaluate(() => navigator.clipboard.readText()),
        base + url,
      );
    }
    await get("footer a[href='/faq']").click();
    await page.waitForURL(base + "/faq");
    const answers = get("main details");
    assert((await answers.count()) > 0);
    for (const answer of await answers.all()) {
      await answer.locator("summary").click();
      await answer.locator("p").waitFor();
      await answer.locator("summary").click();
    }
    await get("footer a[href='/check-account']").click();
    await page.waitForURL(base + "/check-account");
    await get("main input").waitFor();
    await nav("how-it-works");
    await get("#start a[href='/enroll']").click();
    if (local) {
      await page.getByRole("button", { name: /Connect Varial/ }).click();
      await see("Open the Varial wallet extension");
    } else await see("Signing is restricted to local review");
    await layout();
    assert.deepEqual(errors, []);
    console.log(
      engine.name(),
      "drill receipts, developers, FAQ, footer and wallet boundary passed",
    );
  } catch (error) {
    console.error(engine.name(), page.url(), errors);
    throw error;
  } finally {
    await browser.close();
  }
}
