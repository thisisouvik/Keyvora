import { chromium } from "playwright";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
const origin = "http://localhost:3117";
const { KEYVORA_TEST_EMAIL: inbox } = parseEnv(
  readFileSync(".env.local", "utf8"),
);
const email = process.argv.includes("--alias")
  ? inbox?.replace("@", `+keyvora${randomBytes(5).toString("hex")}@`)
  : inbox;
if (
  !email ||
  !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ||
  process.argv[2] !== "--create"
)
  throw Error(
    "Provide KEYVORA_TEST_EMAIL locally and --create to create a real Neon account.",
  );
const password = randomBytes(28).toString("base64url") + "Aa9!";
const browser = await chromium.launch({ channel: "chrome", headless: false });
let stage = "load";
try {
  const context = await browser.newContext();
  const page = await context.newPage();
  const button = (name) => page.getByRole("button", { name, exact: true });
  const read = async (status) => {
    const r = await context.request.get(origin + "/api/profile");
    if (
      r.status() !== status ||
      !r.headers()["cache-control"].includes("no-store")
    )
      throw Error();
    if (status === 200) {
      const data = await r.json();
      if (
        data.email.toLowerCase() !== email.toLowerCase() ||
        data.name !== "Keyvora Test" ||
        Object.keys(data).sort().join() !== "email,name,verified"
      )
        throw Error();
      return data.verified;
    }
  };
  const enter = async (name) => {
    await page.getByLabel("Email address").fill(email);
    if (name === "Create account") {
      await page.getByLabel("Name", { exact: true }).fill("Keyvora Test");
      await page.getByLabel("Confirm password", { exact: true }).fill(password);
    }
    await page.getByLabel("Password", { exact: true }).fill(password);
    const response = page.waitForResponse(
      (r) =>
        r.url() === origin + "/api/profile" && r.request().method() === "POST",
    );
    await button(name).click();
    const r = await response;
    console.log(stage, "HTTP", r.status());
    if (!r.ok()) throw Error();
  };
  await page.goto(origin + "/profile");
  await read(401);
  stage = "signup";
  await enter("Create account");
  await page.locator("section[aria-busy=false]").waitFor();
  if (await page.getByText("Email unverified", { exact: true }).isVisible()) {
    console.log(
      "Current user matches test name and inbox. Verified:",
      await read(200),
    );
  }
  if (
    (await page.getByRole("heading", { name: "Verify email" }).isVisible()) ||
    (await page.getByText("Email unverified", { exact: true }).isVisible())
  ) {
    stage = "verification";
    if (
      (await button("Verify email").isVisible()) &&
      !(await page.getByLabel("Verification code").isVisible())
    )
      await button("Verify email").click();
    console.log(
      "Verification required. Complete the email code step in the open Chrome window.",
    );
    const mandatory = !(await button("Sign out").isVisible());
    await page
      .getByText("Email verified", { exact: true })
      .or(page.getByRole("heading", { name: "Sign in" }))
      .waitFor({ timeout: mandatory ? 300000 : 120000 })
      .catch(async (error) => {
        if (mandatory || error.name !== "TimeoutError") throw error;
        console.log("Email remains unverified. Testing the active session.");
        await page.reload();
      });
    if (await page.getByRole("heading", { name: "Sign in" }).isVisible())
      await enter("Sign in");
  }
  stage = "current user";
  await button("Sign out").waitFor();
  console.log("Current user matches signup inbox. Verified:", await read(200));
  await page.reload();
  await button("Sign out").waitFor();
  await read(200);
  stage = "isolation";
  const separate = await browser.newContext();
  if ((await separate.request.get(origin + "/api/profile")).status() !== 401)
    throw Error();
  await separate.close();
  stage = "logout";
  async function logout() {
    await button("Sign out").click();
    await page.getByText("Signed out.", { exact: true }).waitFor();
    await read(401);
  }
  await logout();
  stage = "login";
  await enter("Sign in");
  await button("Sign out").waitFor();
  await read(200);
  await logout();
  console.log(
    "Reload, anonymous isolation, logout, password sign-in and final logout passed.",
  );
} catch {
  console.error("Signup verification stopped at", stage);
  process.exitCode = 1;
} finally {
  await browser.close();
}
