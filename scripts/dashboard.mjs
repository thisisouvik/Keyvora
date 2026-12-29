import assert from "node:assert/strict";
import { chromium, firefox } from "playwright";
import AxeBuilder from "@axe-core/playwright";
import { RegistryClient, hex } from "@keyvora/sdk/registry";
import history from "../evidence/phase3/lifecycle.json" with { type: "json" };
import drill from "../evidence/phase4/drill.json" with { type: "json" };

const base = new URL(process.argv[2]).origin;
const client = new RegistryClient();
await client.checkDeployment();
const pending = "GDPNESJ55WVFDBSQ7IEDAFM7KK7KSHDD36VDWYLUEEDWCEYKE4CP4BDH";
const records = await Promise.all(
  [history.owner, pending, drill.accounts.missing].map(async (address) => {
    const { record } = await client.lookup(address);
    const account = await client.server.getAccountEntry(address);
    return { address, record, account };
  }),
);
assert(records[0].record?.sealed);
assert(records[1].record && !records[1].record.sealed);
assert(!records[2].record);

for (const engine of [chromium, firefox]) {
  const chrome = engine === chromium;
  const browser = await engine.launch(chrome ? { channel: "chrome" } : {});
  try {
    const context = await browser.newContext({
      viewport: { width: chrome ? 1280 : 320, height: 840 },
      reducedMotion: "reduce",
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.name));
    const button = (name) => page.getByRole("button", { name, exact: true });
    const status = page.locator("[aria-label='Current key'] h2");
    const check = async (address) => {
      await page.locator("#public-address").fill(address);
      await button("View public account →").click();
      await page.getByText("Public account · Wallet disconnected").waitFor();
    };
    await page.goto(base + "/dashboard");
    await page.locator(".network-status b").first().waitFor();
    const navigate = async (name) => {
      if (!chrome) await button("Menu").click();
      await button(name).click();
      assert.equal(await page.locator("main h1").innerText(), name);
      assert.equal(
        await page.locator("nav [aria-current=page]").innerText(),
        name,
      );
    };
    assert.equal(
      await page.locator("header .wallet-toggle, .enroll-link").count(),
      0,
    );
    assert.equal(
      await page
        .getByRole("button", { name: "Connect wallet", exact: true })
        .count(),
      0,
    );
    await navigate("Network status");
    await page.locator(".stream").first().waitFor();
    assert.equal(await page.locator(".stream").count(), 2);
    const response = await page.request.get(base + "/api/v1/health");
    const health = await response.json();
    for (const stream of health.streams) {
      await page
        .locator('.stream a[href$="' + stream.contract + '"]')
        .waitFor();
    }
    await button("Refresh status").click();
    await page.locator(".stream").first().waitFor();
    await navigate("Overview");
    await button("Choose a wallet").click();
    await button("Varial").waitFor();
    await page.keyboard.press("Escape");
    assert(
      await button("Choose a wallet").evaluate(
        (el) => document.activeElement === el,
      ),
    );
    await check("G" + "A".repeat(55));
    await page.getByText("Invalid Stellar address", { exact: false }).waitFor();
    for (const { address, record, account } of records) {
      await button("Change account").click();
      await check(address);
      await page.getByText("Live testnet · Ledger", { exact: false }).waitFor();
      assert.equal(
        await status.innerText(),
        record?.sealed ? "Sealed" : record ? "Pending" : "No enrollment found",
      );
      assert.equal(
        await page.locator(".dash-account code").innerText(),
        address,
      );
      await page.locator(".balance strong span").waitFor();
      const [whole, fraction = ""] = (
        await page.locator(".balance strong span").innerText()
      )
        .replaceAll(",", "")
        .split(".");
      assert.equal(
        BigInt(whole + fraction.padEnd(7, "0")),
        BigInt(account.balance.toString()),
      );
      if (record) {
        assert.equal(
          await page.locator(".proof code").innerText(),
          hex(record.commitment),
        );
        assert.equal(
          await page.locator(".dash-grid dd").first().innerText(),
          String(record.nonce),
        );
        await page.locator(".history summary").first().waitFor();
      }
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      if (record?.sealed) {
        await navigate("Key details");
        assert(await page.locator(".proof").isVisible());
        assert(!(await page.locator(".activity").isVisible()));
        await navigate("Activity");
        assert(!(await page.locator(".proof").isVisible()));
        await page.locator(".history summary").first().click();
        const link = page.locator(".history details[open] a");
        assert.match(
          await link.getAttribute("href"),
          /testnet\/tx\/[0-9a-f]{64}$/,
        );
        await button("Older →").click();
        await page.getByText(/Page 2/).waitFor();
        const report = await new AxeBuilder({ page }).analyze();
        assert.deepEqual(
          report.violations.map((v) => v.id),
          [],
        );
        await navigate("Overview");
        await context.setOffline(true);
        await button("Refresh").click();
        await page
          .getByText("Live registry unavailable", { exact: false })
          .waitFor();
        assert.equal(await status.innerText(), "Unavailable");
        await context.setOffline(false);
        await button("Retry").click();
        await page
          .getByText("Live testnet · Ledger", { exact: false })
          .waitFor();
        assert.equal(await status.innerText(), "Sealed");
      }
    }
    await page.reload();
    await button("Choose a wallet").waitFor();
    assert.deepEqual(errors, []);
    console.log(
      engine.name(),
      "dashboard, live states, history, accessibility, offline retry and public session reset passed",
    );
  } finally {
    await browser.close();
  }
}
