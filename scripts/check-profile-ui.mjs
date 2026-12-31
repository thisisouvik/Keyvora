import { chromium, firefox } from "playwright";
import AxeBuilder from "@axe-core/playwright";
import assert from "node:assert/strict";
for (const engine of [chromium, firefox]) {
  const b = await engine.launch(
    engine === chromium ? { channel: "chrome" } : {},
  );
  try {
    const c = await b.newContext({ viewport: { width: 320, height: 800 } });
    const page = await c.newPage();
    await page.goto("http://localhost:3117/profile", {
      waitUntil: "domcontentloaded",
    });
    await page.getByRole("heading", { name: "Create account" }).waitFor();
    const report = await new AxeBuilder({ page })
      .include("main")
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    assert.deepEqual(
      report.violations.map((v) => v.id),
      [],
    );
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    assert(!/neon|better auth/i.test(await page.locator("main").innerText()));
    let submissions = 0;
    page.on("request", (req) => {
      if (req.method() === "POST") submissions++;
    });
    const input = (p) => page.getByLabel(p, { exact: true });
    await input("Name").fill("  ");
    await input("Email address").fill("invalid@example.com");
    await input("Password").fill("rejected-input");
    await input("Confirm password").fill("different-input");
    await page.getByRole("button", { name: "Create account" }).click();
    await page.getByText(/Enter your name/).waitFor();
    await input("Name").fill("Name");
    await page.getByRole("button", { name: "Create account" }).click();
    await page.getByText(/Passwords don/).waitFor();
    await page.getByText("Show passwords").click();
    assert.equal(await input("Password").getAttribute("type"), "text");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    assert.equal(await input("Password").getAttribute("type"), "password");
    assert.equal(await input("Name").count(), 0);
    assert.equal(await input("Confirm password").count(), 0);
    await page.getByRole("heading", { name: "Sign in" }).waitFor();
    assert.equal(submissions, 0);
    console.log(
      engine.name(),
      "Anonymous signup, login switch and mobile layout passed",
    );
  } finally {
    await b.close();
  }
}
