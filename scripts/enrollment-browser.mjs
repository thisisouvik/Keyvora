import { chromium, firefox } from "playwright";
import assert from "node:assert/strict";
import AxeBuilder from "@axe-core/playwright";
import { RegistryClient, hex } from "@keyvora/sdk/registry";

const base = new URL(process.argv[2]).origin;
const address = process.argv[3];
const client = new RegistryClient();
await client.checkDeployment();
const { record } = await client.lookup(address);
assert(record?.sealed);
const expected = hex(record.commitment);
const local = ["127.0.0.1", "localhost", "[::1]"].includes(
  new URL(base).hostname,
);

for (const engine of [chromium, firefox]) {
  const browser = await engine.launch(
    engine === chromium ? { channel: "chrome" } : {},
  );
  try {
    const context = await browser.newContext({
      viewport: { width: engine === chromium ? 1360 : 320, height: 780 },
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.name));
    await page.goto(base + "/enroll#account/" + address);
    if (!local) {
      await page
        .getByText("Signing is restricted to local review", { exact: false })
        .waitFor();
      assert.equal(await page.locator("main button, main input").count(), 0);
    } else {
      await page.locator(".enroll-card code").waitFor();
      assert.equal(
        await page.locator(".enroll-card code").innerText(),
        address,
      );
      await page
        .getByRole("button", { name: /Confirm Varial account/ })
        .click();
      await page
        .getByText("Open the Varial wallet extension", { exact: false })
        .waitFor();
      assert.equal(await page.locator("input").count(), 0);
      assert.equal(
        await page.evaluate(() =>
          sessionStorage.getItem("keyvora:wallet:testnet"),
        ),
        null,
      );
      const report = await new AxeBuilder({ page }).analyze();
      assert.deepEqual(
        report.violations.map((v) => v.id),
        [],
      );
      await page.locator("header a[href='/dashboard']").click();
      await page.locator("#public-address").fill(address);
      await page.getByText("View public account", { exact: false }).click();
      await page.locator(".proof code").waitFor();
      assert.equal(await page.locator(".proof code").innerText(), expected);
      assert.equal(
        await page.locator(".dash-grid dd").first().innerText(),
        String(record.nonce),
      );
      assert.equal(await page.locator('main a[href^="/enroll"]').count(), 0);
      await page.locator(".history summary").first().waitFor();
      const rows = await page.locator(".history summary").allTextContents();
      assert.equal(rows.length, 3);
      assert.match(rows[0], /Proof sealed/);
      assert.match(rows[1], /Key bound/);
      assert.match(rows[2], /Key bound/);
    }
    assert.deepEqual(errors, []);
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    console.log(
      engine.name(),
      local
        ? "No extension, dashboard receipt and public lookup checks passed"
        : "Hosted signing restricted",
    );
  } finally {
    await browser.close();
  }
}
