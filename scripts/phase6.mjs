import { chromium } from "playwright";
import assert from "node:assert/strict";
import { once } from "node:events";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { resolve } from "node:path";
import { mkdirSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import { payout, vaultContract } from "../apps/web/app/recovery/example.ts";
import drill from "../evidence/phase4/drill.json" with { type: "json" };
const probe = createServer().listen(0, "127.0.0.1");
await once(probe, "listening");
const { port } = probe.address();
await new Promise((done) => probe.close(done));
const base = "http://127.0.0.1:" + port;
const path = "evidence/phase6/";
mkdirSync(path, { recursive: true });
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || "chrome",
});
const server = spawn(
  process.execPath,
  [
    resolve("node_modules/next/dist/bin/next"),
    "start",
    "-H",
    "127.0.0.1",
    "-p",
    String(port),
  ],
  { cwd: resolve("apps/web"), stdio: "inherit" },
);
const closed = once(server, "exit");
try {
  for (let i = 0; i < 100; i++) {
    try {
      await fetch(base);
      break;
    } catch {
      await delay(200);
    }
  }
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    permissions: ["clipboard-write"],
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.url().includes("/api/"))
      console.log(r.status(), r.url().endsWith("/live") ? "live" : "history");
  });
  page.setDefaultTimeout(7000);
  const get = (s) => page.locator(s);
  const shot = async (name) => {
    await page.screenshot({ path: path + name + ".png" });
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
    );
  };
  const visible = async (text) =>
    page
      .getByText(text, { exact: false })
      .first()
      .waitFor({ timeout: 27000 })
      .catch(async (err) => {
        console.log(page.url(), await get("#message").allInnerTexts(), errors);
        throw err;
      });
  const close = async () => {
    await page.keyboard.press("Escape");
    await get("dialog").waitFor({ state: "hidden" });
  };
  const routes = [
    "how-it-works",
    "recovery-drill",
    "developers",
    "check-account",
  ];
  await page.goto(base);
  await get('header a[href="/dashboard"]').click();
  await page.waitForURL(base + "/dashboard");
  await get(".sidebar button[aria-current=page]").waitFor();
  await get(".sidebar a[href='/how-it-works']").click();
  await page.waitForURL(base + "/how-it-works");
  await page.goto(base);
  for (const slug of routes) {
    await get(`nav a[href="/${slug}"]`).click();
    await page.waitForURL(base + "/" + slug);
    await page.reload();
    await get("main h1").waitFor();
    assert.equal(await get("main h1").count(), 1);
    assert.equal(
      await get("nav [aria-current]").getAttribute("href"),
      "/" + slug,
    );
    assert.equal(await get("main .first").count(), 0);
    await delay(400);
    await shot("page-" + slug);
    if (slug === "recovery-drill") {
      await get(".row").first().click();
      await page.reload();
      await get("dialog[open] code").first().waitFor();
      await close();
    }
  }
  await get("footer a[href='/developers']").click();
  await page.waitForURL(base + "/developers");
  await page.waitForFunction(() => window.scrollY === 0);
  await page.goBack();
  await page.waitForURL(base + "/check-account");
  await get("header .brand").click();
  await page.waitForURL(base + "/");
  console.log(
    "Section navigation, direct loads, receipt refresh, footer and Back passed",
  );
  await page.waitForTimeout(1300);
  assert.equal(await page.evaluate(() => window.scrollY), 0);
  await shot("hero");
  const pixels = () =>
    get("canvas").evaluate((el) => el.toDataURL().slice(0, 90000));
  const a = await pixels();
  await delay(300);
  assert.notEqual(a === (await pixels()), true);
  await get(".pause").click();
  await get(".search input").fill("bad");
  await get(".search button").click();
  await visible("56-character");
  await get(".search input").fill("");
  await delay(350);
  const b = await pixels();
  await delay(200);
  assert.equal(b === (await pixels()), true);
  await get(".pause").click();
  await page.evaluate(() =>
    window.scrollTo({ top: innerHeight * 0.52, behavior: "instant" }),
  );
  await delay(500);
  await shot("formation");
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await delay(450);
  await get("#how").evaluate((el) => el.scrollIntoView());
  await delay(1200);
  await shot("drill");
  assert.equal(
    await get(".second").evaluate((el) => getComputedStyle(el).opacity),
    "1",
  );
  const visitGuide = async () => {
    assert.equal(
      await get(
        "main #compare, main #faq, main #developers, .footer-art, header a[href='/enroll']",
      ).count(),
      0,
    );
    assert.equal(await get(".second li").count(), 3);
    assert.equal(
      await get(".payment-summary a").getAttribute("href"),
      "https://stellar.expert/explorer/testnet/tx/" + payout.hash,
    );
    await get(".second a").press("Enter");
    await page.waitForURL(base + "/how-it-works");
    await get(".guide h1").waitFor();
    assert.equal(await get(".guide-chapters section").count(), 6);
    assert.equal(await get("main .second").count(), 0);
    const steps = get(".guide-milestones button");
    const ledgers = [payout.seal, payout.freeze, payout.ledger];
    for (const [index, ledger] of ledgers.entries()) {
      const button = steps.nth(index);
      assert(
        (await button.innerText()).includes(ledger.toLocaleString("en-US")),
      );
      await button.press("Enter");
      assert.equal(await button.getAttribute("aria-pressed"), "true");
      assert.equal(
        await get(".guide-milestones [aria-pressed=true]").count(),
        1,
      );
    }
    await visible("A separate account paid the fee");
    await get(".guide aside a[href='#claim']").click();
    await page.waitForURL(base + "/how-it-works#claim");
    await page.reload();
    await get("#claim summary").press("Enter");
    await get("#claim a[href$='" + vaultContract + "']").waitFor();
    assert.equal(await get("#claim a").count(), 5);
    await shot("proof-" + page.viewportSize().width);
    for (const answer of await get("#limits details").all()) {
      await answer.locator("summary").press("Enter");
      await answer.locator("p").waitFor();
    }
    await get("#start a[href='/recovery-drill']").click();
    await page.waitForURL(base + "/recovery-drill");
    await get("#compare").waitFor();
    await page.waitForFunction(() => window.scrollY === 0);
  };
  await visitGuide();
  await shot("comparison");
  const footerCheck = async (name) => {
    await page.goto(base);
    await get("footer").evaluate((el) =>
      el.scrollIntoView({ behavior: "instant" }),
    );
    await delay(350);
    await shot(name);
    assert(
      await get("header a[href='/dashboard']").evaluate((link) => {
        const box = link.getBoundingClientRect();
        return (
          box.left > innerWidth / 2 - box.width / 2 &&
          box.right <= innerWidth &&
          box.top >= 0 &&
          box.bottom <= 88 &&
          link.contains(
            document.elementFromPoint(
              box.x + box.width / 2,
              box.y + box.height / 2,
            ),
          )
        );
      }),
      "Dashboard stays visible and clickable above the footer",
    );
    assert.deepEqual(
      await get("footer .footer-links a").evaluateAll((links) =>
        links.map((a) => a.getAttribute("href")),
      ),
      [
        "/dashboard",
        "/check-account",
        "/developers",
        "/faq",
        "https://github.com/thisisouvik/Keyvora",
      ],
    );
    await get("footer a[href='/check-account']").click();
    await page.waitForURL(base + "/check-account");
    await get("main input").waitFor();
    await get("footer a[href='#top']").click();
    await page.waitForFunction(() => window.scrollY === 0);
    await page.goto(base);
  };
  await footerCheck("footer");
  await page.goto(base + "/recovery-drill");
  await get("#compare").evaluate((el) =>
    el.scrollIntoView({ behavior: "instant" }),
  );
  for (const role of ["early", "missing", "late"]) {
    const row = get('a[href="#receipt/' + role + '"]');
    await row.press("Enter");
    await delay(150);
    console.log(
      role,
      page.url(),
      await get("dialog").evaluate((el) => [
        el.open,
        el.innerText.slice(0, 50),
      ]),
    );
    await get("dialog[open] code").first().waitFor();
    await delay(450);
    assert.equal(
      await get("dialog code").first().innerText(),
      drill.accounts[role],
    );
    const links = await get("dialog a[target]").evaluateAll((els) =>
      els.map((e) => e.href),
    );
    assert(
      links.every((v) =>
        v.startsWith("https://stellar.expert/explorer/testnet/"),
      ),
    );
    assert.equal(
      links.some((v) => v.endsWith(drill.transactions.claim.hash)),
      role === "early",
    );
    if (role === "early") {
      await shot("receipt");
      await get("dialog .identifier button").first().click();
      await visible("Copied");
    }
    await close();
    assert.equal(
      await row.evaluate((el) => el === document.activeElement),
      true,
    );
  }
  console.log(
    "Desktop motion, pause, keyboard, copy, explorer and three receipts passed",
  );
  await page.goto(base + "/#receipt/late");
  await page.reload();
  await visible("Simulation rejected at ledger");
  await close();
  await get("nav a[href='/check-account']").click();
  await page.waitForURL(base + "/check-account");
  await get("main input").fill("bad");
  await page.keyboard.press("Enter");
  await visible("56-character");
  await get("main input").fill("G" + "A".repeat(55));
  await page.keyboard.press("Enter");
  await visible("checksum");
  const account = drill.accounts.early;
  if (process.argv.includes("--live")) {
    await get("main input").fill(account);
    await page.keyboard.press("Enter");
    await page.waitForURL(base + "/check-account#account/" + account);
    await visible("Live testnet · Sealed");
    await page.reload();
    await visible("Live testnet · Sealed");
  }
  await page.goto(base);
  const url = base + "/#account/" + account;
  if (process.argv.includes("--live")) {
    await get(".search input").fill(account);
    await get(".search button").click();
    await visible("Live testnet · Sealed");
    await shot("live");
    await page.goto(base + "/#account/" + drill.accounts.missing);
    await visible("Live testnet · No enrollment found");
    console.log("Direct Stellar live and missing reads passed");
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base + "/#top");
  await page.reload();
  await delay(1450);
  await shot("mobile");
  await footerCheck("mobile-footer");
  await get(".menu").click();
  await page.keyboard.press("Tab");
  assert.equal(
    await get("nav a")
      .first()
      .evaluate((el) => el === document.activeElement),
    true,
  );
  await page.keyboard.press("Escape");
  await get("nav").waitFor({ state: "hidden" });
  await page.goto(base + "/developers");
  await get("a[href='/developers/agents#claude-code']").click();
  await page.waitForURL(base + "/developers/agents#claude-code");
  await get("h1").getByText("guide.").waitFor();
  assert.equal(await get(".dev-agents img").count(), 3);
  for (const image of await get(".dev-agents img").all()) {
    await image.scrollIntoViewIfNeeded();
    await page.waitForFunction(
      (element) => element.complete && element.naturalWidth > 0,
      await image.elementHandle(),
    );
  }
  await shot("coding-agents");
  await get("footer a[href='/faq']").click();
  await page.waitForURL(base + "/faq");
  await get("summary").first().click();
  await get("details[open] p").waitFor();
  await shot("faq");
  await page.goto(base + "/#top");
  await delay(1250);
  await page.emulateMedia({ reducedMotion: "reduce" });
  assert.equal(await get(".pause").isVisible(), false);
  await visitGuide();
  await delay(200);
  await shot("mobile-comparison");
  await get(".row").first().click();
  await get("dialog code").first().waitFor();
  await shot("mobile-receipt");
  await close();
  for (const width of [320, 390, 768, 1366]) {
    await page.setViewportSize({ width, height: 840 });
    for (const [name, route] of [
      ["home", "/"],
      ["guide", "/how-it-works"],
    ]) {
      await page.goto(base + route);
      await get("main h1").waitFor();
      await page.evaluate(() => document.fonts.ready);
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await page.screenshot({
        path: path + "9ja-" + name + "-" + width + ".png",
        fullPage: true,
      });
      if (process.argv.includes("--compare-preview")) {
        const height = () =>
          page.evaluate(() => document.documentElement.scrollHeight);
        const after = await height();
        await page.goto(
          "https://keyvora-preview.souvikmandals10.workers.dev" + route,
          {
            timeout: 30000,
          },
        );
        await get("main h1").waitFor();
        await page.evaluate(() => document.fonts.ready);
        await page.screenshot({
          path: path + "9ja-before-" + name + "-" + width + ".png",
          fullPage: true,
        });
        console.log(name, { width, before: await height(), after });
      }
    }
  }
  console.log(
    "Home and guide layout, timeline, keyboard and direct proof links passed",
  );
  if (process.argv.includes("--real-only")) {
    await page.goto(url);
    await visible("Live testnet · Sealed");
  } else {
    let mode = "pending";
    const fixture = {
      network: "testnet",
      contract: drill.registry,
      address: account,
      record: {
        revision: "1",
        commitment: "a".repeat(64),
        details: { bound: { time: "1798112029", ledger: 100 }, sealed: null },
      },
    };
    await page.route("**/api/v1/accounts/**", (r) => {
      const live = r.request().url().endsWith("/live");
      if (mode === "offline" || (live && mode === "stale"))
        return r.fulfill({ status: 503, json: {} });
      return r.fulfill({
        json: live
          ? { ...fixture, ledger: 105 }
          : {
              ...fixture,
              gap: true,
              indexedThrough: 101,
              lastImport: "2026-12-24T11:00:00Z",
            },
      });
    });
    await page.goto(url);
    await visible("Live testnet · Pending");
    mode = "stale";
    await get("dialog form button").click();
    await visible("Coverage is incomplete");
    mode = "offline";
    await get("dialog form button").click();
    await visible("Verification unavailable");
  }
  await page.setViewportSize({ width: 320, height: 650 });
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  assert(
    await get("dialog").evaluate((el) => el.scrollWidth <= el.clientWidth),
  );
  assert.deepEqual(errors, []);
  console.log("Deep link, invalid address, mobile and reduced motion passed");
} finally {
  server.kill();
  await closed;
  await browser.close();
}
