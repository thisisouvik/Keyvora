import assert from "node:assert/strict";
import { chromium } from "playwright";
const origin = new URL(process.argv[2]).origin;
const browser = await chromium.launch({ channel: "chrome" });
try {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  page.on("response", (r) => {
    if (r.status() >= 400)
      console.log(new URL(r.url()).pathname.split("/").pop(), r.status());
  });
  page.setDefaultTimeout(45000);
  await page.goto(origin + "/dashboard");
  const button = (name) => page.getByRole("button", { name, exact: true });
  for (const [owner, amounts, description, operations] of [
    [
      "GDG3UQMIIASLIMQCV2NZFJQZCE4UGXLELWEQEXANIICVNGZ3DDMQMYGC",
      [1, 1, 0],
      "Open.",
      3,
    ],
    [
      "GBKZAZQWEB54DITE2RXXCELIB2F3BV6FFFTJUKTVM3UCJGUOFVSFLJ7U",
      [0, 0, 1],
      "Settled.",
      3,
    ],
    [
      "GDULOEOBK44BJC6QDN7AVZMGKVE6PZMUUYC3YAESKLNWV6GEBAO36BKO",
      [1, 0, 0],
      "Not eligible.",
      2,
    ],
  ]) {
    await page.locator("#public-address").fill(owner);
    await button("View public account →").click();
    await button("Vaults").click();
    const totals = page.locator(".position-totals strong");
    await totals
      .first()
      .or(button("Retry"))
      .or(button("Retry discovery"))
      .waitFor();
    if (!(await totals.first().isVisible()))
      throw Error(await page.locator("main").innerText());
    assert.deepEqual(
      await totals.allTextContents(),
      amounts.map((n) => n + " test XLM"),
    );
    assert.match(
      await page.locator(".vault-list").innerText(),
      new RegExp(description),
    );
    assert.equal(await page.getByText("Review claim →").count(), 0);
    await button("Activity").click();
    const links = page.locator(".vault-events a");
    await links.first().waitFor();
    assert.equal(await links.count(), operations);
    const ledgers = (await links.allTextContents()).map((s) =>
      Number(s.match(/ledger (\d+)/)[1]),
    );
    assert.deepEqual(
      ledgers,
      ledgers.toSorted((a, b) => b - a),
    );
    for (const a of await links.all())
      assert.match(
        await a.getAttribute("href"),
        /^https:\/\/stellar\.expert\/explorer\/testnet\/tx\/[0-9a-f]{64}$/,
      );
    console.log(
      description,
      ledgers,
      await page.locator(".vault-events span").allTextContents(),
    );
    await button("Settings").click();
    await button("Clear saved addresses").click();
    await page.getByText("Saved addresses cleared.").waitFor();
    const check = page.getByText(/Last successful registry check/);
    const at = await check.innerText();
    await ctx.setOffline(true);
    await button("Refresh").click();
    await button("Retry").waitFor();
    assert((await check.innerText()).includes(at));
    await ctx.setOffline(false);
    await page.waitForFunction(() => navigator.onLine);
    await button("Change account").click();
    assert(!(await page.locator("main").innerText()).includes(owner));
  }
} finally {
  await browser.close();
}
