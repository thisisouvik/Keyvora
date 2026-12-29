import assert from "node:assert/strict";
import { chromium, firefox } from "playwright";
import AxeBuilder from "@axe-core/playwright";
import { RegistryClient } from "@keyvora/sdk/registry";
import { inspectVault } from "../apps/web/app/recovery/vault.ts";

const base = new URL(process.argv[2]).origin;
const owner = process.argv[3];
const id = process.argv[4];
const state = await inspectVault(new RegistryClient(), owner, id);
assert(state.paidTo && state.cutoff > state.seal);

for (const engine of [chromium, firefox]) {
  const chrome = engine === chromium;
  const browser = await engine.launch(chrome ? { channel: "chrome" } : {});
  try {
    const context = await browser.newContext({
      viewport: { width: chrome ? 1320 : 320, height: 800 },
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.name));
    const button = (name) => page.getByRole("button", { name, exact: true });
    await page.goto(base + "/dashboard");
    if (!chrome) await button("Menu").click();
    await page.locator("nav a[href='/recovery']").click();
    await page.waitForURL(base + "/recovery");
    await page.getByLabel("Original owner").fill(owner);
    await page
      .getByLabel("Vault contract address")
      .fill(id.slice(0, -1) + (id.endsWith("A") ? "B" : "A"));
    await button("Inspect vault").click();
    await page
      .getByText("Enter a valid Stellar contract address", { exact: false })
      .waitFor();
    await page.getByLabel("Vault contract address").fill(id);
    await button("Inspect vault").click();
    await page.getByRole("heading", { name: "Paid" }).waitFor();
    const codes = await page.locator(".enroll-card code").allTextContents();
    assert.deepEqual(codes, [id, owner, state.paidTo]);
    assert.equal(
      await page.locator(".enroll-card dd").nth(2).innerText(),
      state.cutoff.toLocaleString("en-US"),
    );
    assert.equal(
      await page.locator(".enroll-card input, .enroll-card .primary").count(),
      0,
    );
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    const result = await new AxeBuilder({ page }).analyze();
    assert.deepEqual(
      result.violations.map((v) => v.id),
      [],
    );
    await button("Refresh vault").click();
    await page.getByText("Vault verified directly", { exact: false }).waitFor();
    await button("Change vault").click();
    await page.getByLabel("Original owner").waitFor();
    assert.deepEqual(errors, []);
    console.log(
      engine.name(),
      "vault navigation, invalid address, paid receipt, refresh, accessibility and layout passed",
    );
  } finally {
    await browser.close();
  }
}
