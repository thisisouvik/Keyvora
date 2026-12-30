import assert from "node:assert/strict";
import { chromium, firefox } from "playwright";

const base = new URL(process.argv[2]).origin;
for (const engine of [chromium, firefox]) {
  // A clean browser has no extension. Never inject a wallet or intercept RPC.
  const browser = await engine.launch(
    engine === chromium ? { channel: "chrome" } : {},
  );
  try {
    const page = await browser.newPage({ reducedMotion: "reduce" });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.name));
    await page.goto(base);
    const trigger = page.getByRole("button", {
      name: "Connect wallet",
      exact: true,
    });
    const panel = page.locator("#wallet-panel");
    for (const width of [320, 375, 768, 961, 1024, 1440]) {
      await page.setViewportSize({ width, height: 780 });
      await trigger.click();
      await panel.waitFor();
      assert(
        await page.locator("header").evaluate((header) =>
          [
            ...header.querySelectorAll(
              ".brand, .dashboard-link, .wallet-toggle, .menu, nav a, #wallet-panel",
            ),
          ].every((el) => {
            const r = el.getBoundingClientRect();
            return (
              !r.width ||
              (r.left >= 0 &&
                r.right <= innerWidth &&
                el.contains(
                  document.elementFromPoint(
                    r.left + r.width / 2,
                    r.top + r.height / 2,
                  ),
                ))
            );
          }),
        ),
        "Header visibility at " + width,
      );
      await page.keyboard.press("Escape");
      await panel.waitFor({ state: "hidden" });
      assert(await trigger.evaluate((el) => document.activeElement === el));
    }
    await trigger.click();
    for (const name of ["Varial", "Scopuly", "Cactus Link"]) {
      await panel.getByRole("button", { name, exact: true }).click();
      await panel
        .getByText(`Open the ${name} wallet extension`, { exact: false })
        .waitFor();
    }
    assert.equal(
      await page.evaluate(() =>
        sessionStorage.getItem("keyvora:wallet:testnet"),
      ),
      null,
    );
    assert.equal(
      await panel.getByText("View dashboard", { exact: false }).count(),
      0,
    );
    await page.reload();
    await trigger.waitFor();
    await panel.waitFor({ state: "hidden" });
    assert.deepEqual(errors, []);
    console.log(
      engine.name(),
      "responsive controls, Escape, absent extension and reload passed",
    );
  } finally {
    await browser.close();
  }
}
