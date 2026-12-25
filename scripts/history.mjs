import { chromium, firefox } from "playwright";
import AxeBuilder from "@axe-core/playwright";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import lifecycle from "../evidence/phase3/lifecycle.json" with { type: "json" };

const server = spawn(
  process.execPath,
  [
    resolve("node_modules/next/dist/bin/next"),
    "start",
    "-H",
    "127.0.0.1",
    "-p",
    "0",
  ],
  { cwd: resolve("apps/web"), stdio: ["ignore", "pipe", "inherit"] },
);
const closed = once(server, "exit");
const failures = [];
try {
  let base;
  for await (const chunk of server.stdout.iterator({
    destroyOnReturn: false,
  })) {
    base = chunk.toString().match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
    if (base) break;
  }
  assert(base);
  server.stdout.resume();
  mkdirSync("evidence/phase6", { recursive: true });
  for (const engine of [chromium, firefox]) {
    const browser = await engine.launch(
      engine === chromium ? { channel: "chrome" } : {},
    );
    try {
      const context = await browser.newContext({
        reducedMotion: "reduce",
        viewport: { width: engine === chromium ? 1280 : 390, height: 850 },
      });
      const page = await context.newPage();
      const get = (s) => page.locator(s);
      const audit = async (name) => {
        const report = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
          .analyze();
        for (const v of report.violations)
          failures.push([
            engine.name(),
            name,
            v.id,
            v.nodes.map((n) => n.target).slice(0, 3),
          ]);
        console.log(
          engine.name(),
          name,
          report.passes.length,
          "rules passed",
          report.violations.length,
          "violations",
        );
      };
      await page.goto(base);
      await get(".example summary").click();
      const range = get("#seal");
      await range.focus();
      await range.press("ArrowLeft");
      assert.match(
        await get(".example output").innerText(),
        /Timing qualifies/,
      );
      await range.press("ArrowRight");
      assert.match(await get(".example output").innerText(), /Equality/);
      await range.press("ArrowRight");
      assert.match(
        await get(".example output").innerText(),
        /after the cutoff/,
      );
      await audit("example");
      if (await get(".menu").isVisible()) await get(".menu").click();
      await get("nav a[href='#account']").click();
      await get('dialog a[href$="' + lifecycle.owner + '"]').click();
      await page.getByText("Live testnet · Sealed").waitFor();
      await get(".history details").first().waitFor();
      const rows = get(".history summary");
      assert.equal(await rows.count(), 3);
      const newest = await rows.first().innerText();
      await rows.first().click();
      const link = get(".history details[open] a");
      assert.match(
        await link.getAttribute("href"),
        /^https:\/\/stellar\.expert\/explorer\/testnet\/tx\/[a-f0-9]{64}$/,
      );
      await link.scrollIntoViewIfNeeded();
      await delay(300);
      await page.screenshot({
        path: "evidence/phase6/history-" + engine.name() + ".png",
      });
      await audit("receipt");
      await get(".pager button").last().click();
      await page.getByText(/Page 2/).waitFor();
      assert.match(await rows.first().innerText(), /Revision 1/);
      await get(".pager button").first().click();
      await page.getByText(/Page 1/).waitFor();
      assert.equal(await rows.first().innerText(), newest);
      await page.route("**/events?*", (r) =>
        r.fulfill({ status: 503, json: {} }),
      );
      await get(".pager button").last().click();
      await page.getByText("Indexed events unavailable.").waitFor();
      assert.match(await get("#message").innerText(), /Live testnet/);
      await page.unroute("**/events?*");
      await page.getByText("Retry history").click();
      await page.getByText(/Page 2/).waitFor();
      assert(
        await get("dialog").evaluate((el) => el.scrollWidth <= el.clientWidth),
      );
      console.log(
        engine.name(),
        "history pagination, outage, retry and cutoff checks passed",
      );
    } finally {
      await browser.close();
    }
  }
  assert.deepEqual(failures, []);
} finally {
  server.kill();
  await closed;
}
