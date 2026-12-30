import assert from "node:assert/strict";
import { chromium, firefox } from "playwright";
import AxeBuilder from "@axe-core/playwright";
import { RegistryClient } from "@keyvora/sdk/registry";
import { verifyReceipt } from "../apps/web/app/recovery/vault.ts";
import {
  payout,
  vaultContract,
  vaultOwner,
} from "../apps/web/app/recovery/example.ts";

const base = new URL(process.argv[2]).origin;
const local = ["127.0.0.1", "localhost"].includes(new URL(base).hostname);
const state = await verifyReceipt(
  new RegistryClient(),
  vaultOwner,
  "claim",
  payout,
  vaultContract,
  payout.recipient,
);
assert.equal(state.seal, payout.seal);
assert.equal(state.cutoff, payout.freeze);
assert.equal(state.paidTo, payout.recipient);
for (const engine of [chromium, firefox]) {
  const desktop = engine === chromium;
  const browser = await engine.launch(desktop ? { channel: "chrome" } : {});
  try {
    const context = await browser.newContext({
      viewport: desktop
        ? { width: 1366, height: 850 }
        : { width: 320, height: 760 },
      reducedMotion: "reduce",
    });
    const page = await context.newPage();
    const audit = async (name) => {
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      const report = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze();
      assert.deepEqual(
        report.violations.map((item) => item.id),
        [],
      );
      await page.screenshot({
        path: `evidence/phase6/9h-${engine.name()}-${name}.png`,
        fullPage: true,
      });
    };
    await page.goto(base + "/how-it-works");
    await page.locator(".guide-milestones button").last().press("Enter");
    await page
      .getByText("A separate account paid the fee", { exact: false })
      .waitFor();
    await page.locator("#claim summary").press("Enter");
    await page.locator("#claim a").first().waitFor();
    await audit("guide");
    await page.goto(base);
    await page.locator(".hero-actions .primary").waitFor();
    await audit("home");
    await page.locator(".hero-actions .primary").press("Enter");
    await page.waitForURL(base + "/recovery-drill");
    await page.locator(".drill-actions a[href='#live']").waitFor();
    await page
      .locator(".drill-actions a[href='/recovery#example']")
      .press("Enter");
    await page.getByText("Live vault state · Paid").waitFor();
    assert.deepEqual(await page.locator(".enroll-card dd").allTextContents(), [
      "6,502,810",
      "6,502,817",
      "6,502,823",
      "1 test XLM",
    ]);
    assert.equal(
      await page.locator("a[href$='/tx/" + payout.hash + "']").count(),
      1,
    );
    assert.equal(await page.locator(".enroll-card input").count(), 0);
    await audit("payout");
    await page.locator("a[href='/dashboard#example']").click();
    await page.getByText("Public account · Wallet disconnected").waitFor();
    assert.equal(
      await page.locator(".dash-account code").innerText(),
      vaultOwner,
    );
    await page.getByText("Live testnet · Ledger", { exact: false }).waitFor();
    if (!local) {
      await page.goto(base + "/enroll");
      await page
        .getByText("Signing is restricted to local review", { exact: false })
        .waitFor();
      assert.equal(await page.locator("form, input[type=file]").count(), 0);
      await page.goto(base + "/recovery");
      await page
        .getByText("Signing is restricted to local review", { exact: false })
        .waitFor();
      assert.equal(await page.locator(".enroll-card input").count(), 2);
    }
    console.log(
      engine.name(),
      "payout, transaction, account, keyboard, accessibility and layout passed",
    );
  } finally {
    await browser.close();
  }
}
