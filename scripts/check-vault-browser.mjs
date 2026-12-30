import assert from "node:assert/strict";
import { chromium, firefox } from "playwright";
import AxeBuilder from "@axe-core/playwright";
const [origin, owner, funded, withdrawn, other] = process.argv.slice(2);
assert([owner, funded, withdrawn, other].every(Boolean));
for (const engine of [chromium, firefox]) {
  const desktop = engine === chromium;
  const browser = await engine.launch(desktop ? { channel: "chrome" } : {});
  try {
    const context = await browser.newContext({
      viewport: { width: desktop ? 1366 : 320, height: 900 },
      reducedMotion: "reduce",
    });
    const page = await context.newPage();
    page.setDefaultTimeout(50000);
    await page.goto(origin + "/dashboard");
    async function show(id) {
      await page.locator("#public-address").fill(id);
      await page.getByRole("button", { name: /View public account/ }).click();
    }
    await show(owner);
    const list = page.locator(".vault-list");
    await list.locator("article").nth(1).waitFor();
    for (const [id, label] of [
      [funded, "Deposited"],
      [withdrawn, "Withdrawn"],
    ]) {
      const row = list.locator("article").filter({ hasText: id });
      assert.match(await row.innerText(), new RegExp(label));
      assert.equal(
        await row.locator("a").first().getAttribute("href"),
        "https://stellar.expert/explorer/testnet/contract/" + id,
      );
    }
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    const report = await new AxeBuilder({ page })
      .include(".vault-list")
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    assert.deepEqual(
      report.violations.map((v) => v.id),
      [],
    );
    await list.screenshot({
      path: "evidence/phase6/discovery-" + engine.name() + ".png",
    });
    await context.setOffline(true);
    await list.getByText("Refresh vaults").click();
    await list.getByText("Retry discovery").waitFor();
    assert.equal(await list.locator("article").count(), 0);
    await context.setOffline(false);
    await list.getByText("Retry discovery").click();
    await list.locator("article").nth(1).waitFor();
    await page.getByRole("button", { name: "Change account" }).click();
    await show(other);
    await list.getByText(/Deposits checked/).waitFor();
    assert(!(await list.innerText()).includes(funded));
    assert(!(await list.innerText()).includes(withdrawn));
    console.log(
      engine.name(),
      "two vaults, status, accessibility, layout, offline retry and owner isolation passed",
    );
  } finally {
    await browser.close();
  }
}
