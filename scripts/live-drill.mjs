import { chromium } from "playwright";
import assert from "node:assert/strict";
const url = new URL(process.argv[2]);
if (process.argv[3] !== "--live")
  throw Error("Use --live to submit disposable Stellar testnet transactions");
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const mode of process.argv.slice(4).length
    ? process.argv.slice(4)
    : ["early", "late", "missing"]) {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
    });
    page.on("pageerror", (e) => console.error(e.name));
    page.on("requestfailed", (r) =>
      console.error(new URL(r.url()).hostname, r.failure()?.errorText),
    );
    await page.goto(new URL("/recovery-drill#live", url).href);
    const box = page.locator("#live");
    await box
      .getByRole("radio")
      .nth(["early", "late", "missing"].indexOf(mode))
      .check();
    const button = box.locator("button.primary");
    const addresses = box.locator(".drill-address code");
    const verifyAddresses = async (expected) => {
      assert.equal(await addresses.count(), expected);
      for (const row of await box.locator(".drill-address:has(code)").all()) {
        const id = await row.locator("code").innerText();
        assert.match(id, /^[CG][A-Z2-7]{55}$/);
        const kind = id.startsWith("C") ? "contract" : "account";
        assert.equal(
          await row.getByRole("link", { name: /Verify/ }).getAttribute("href"),
          "https://stellar.expert/explorer/testnet/" + kind + "/" + id,
        );
      }
    };
    await verifyAddresses(1);
    for (let i = 0; i < 6; i++) {
      const label = await button.innerText();
      if (label === "Reset drill") break;
      console.log(mode, label);
      await button.click();
      await page.waitForFunction(
        (old) => {
          const b = document.querySelector("#live button.primary");
          return b && !b.disabled && b.innerText !== old;
        },
        label,
        { timeout: 180000 },
      );
    }
    const log = await box.locator("ol").innerText();
    console.log(log);
    await verifyAddresses(4);
    assert.equal(await box.locator('a[href*="/contract/"]').count(), 2);
    assert.equal(await box.locator('a[href*="/account/"]').count(), 2);
    const cutoff = Number(log.match(/Cutoff ledger (\d+)/)?.[1]);
    const seal = Number(log.match(/Sealed at ledger (\d+)/)?.[1]);
    assert(cutoff > 0);
    assert(
      mode === "missing"
        ? Number.isNaN(seal)
        : mode === "early"
          ? seal < cutoff
          : seal > cutoff,
    );
    assert.equal(
      await box.getByRole("link", { name: /Claim/ }).count(),
      mode === "early" ? 1 : 0,
    );
    if (mode !== "early") {
      assert.match(log, /Simulation rejected at ledger \d+/);
      assert.match(log, /No claim submitted.*recipient balance is unchanged/);
    }
    if (mode === "early")
      console.log(
        await box
          .getByRole("link", { name: /Claim/ })
          .getAttribute("href", { timeout: 3000 }),
      );
    assert.match(
      await box.locator("ol").innerText(),
      mode === "early"
        ? /Verified .*1 test XLM/
        : mode === "late"
          ? /seal too late/
          : /no seal/,
    );
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    for (const width of [390, 1366, 320]) {
      await page.setViewportSize({ width, height: 900 });
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await box.screenshot({
        path: `evidence/phase6/drill-${mode}-${width}.png`,
        animations: "disabled",
        style: "header, .skip { visibility: hidden; }",
      });
    }
    await button.click();
    assert.equal(await box.locator("li").count(), 0);
    await verifyAddresses(1);
    await page.close();
  }
} finally {
  await browser.close();
}
