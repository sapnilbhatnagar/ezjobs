import { verificationTarget, checkFixtures } from "./backend/verificationTarget.ts";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import puppeteer from "puppeteer";
const origin = verificationTarget(process.env.PREVIEW_URL ?? "http://localhost:5174", true),
  out = process.env.SCREENSHOT_DIR ?? "test-results/production/browser";
await fs.mkdir(out, { recursive: true });
const fixtures = JSON.parse(
    await fs.readFile("test-results/production/accounts.json", "utf8"),
  );
checkFixtures(fixtures);
const browser = await puppeteer.launch({ headless: true });
const errors = [],
  checks = [];
const page = await browser.newPage();
page.on("pageerror", (e) => errors.push(e.message));
await page.setViewport({ width: 1440, height: 1000 });
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
async function login(target, account) {
  await target.goto(origin + "/login", { waitUntil: "networkidle2" });
  await target.waitForSelector('input[aria-label="Email address"]');
  assert.equal(new URL(target.url()).origin, origin);
  await target.type('input[aria-label="Email address"]', account.email);
  await target.type('input[aria-label="Password"]', account.password);
  await target.click('button[type="submit"]');
  await target.waitForSelector(".map-canvas", { timeout: 20000 });
}
try {
  await login(page, fixtures.accounts[0]);
  checks.push("Real email/password sign-in opens the account workspace");
  await page.waitForSelector(".company-list [data-company]", {
    timeout: 20000,
  });
  await page.waitForSelector(".company-pin", { timeout: 20000 });
  await page.screenshot({ path: out + "/map.png" });
  await page.type(
    'input[aria-label="Search roles, companies or keywords"]',
    "Monzo",
  );
  await page.waitForSelector('.company-list [data-company="london-monzo"]', {
    timeout: 20000,
  });
  await page.click('.company-list [data-company="london-monzo"] button');
  await page.waitForSelector(".company-panel-job");
  await pause(1000);
  const title = await page.$eval(".company-panel-job .job-title", (el) =>
    el.textContent.trim(),
  );
  await page.click(".company-panel-job .company-role-priority");
  await pause(1500);
  checks.push("Top pick persists through the real private API");
  await page.click('.workspace-nav a[href="/tracker"]');
  await page.waitForSelector(".tracker-workbench");
  await pause(1000);
  assert.equal(await page.$(".tracker-intro"), null);
  assert.ok(
    await page.evaluate((t) => document.body.innerText.includes(t), title),
  );
  await page.screenshot({ path: out + "/tracker.png" });
  checks.push("Account roles appear in the compact tracker");
  const opened = await page.evaluate((t) => {
    const row = [
      ...document.querySelectorAll(".tracker-workbench tbody tr"),
    ].find((el) => el.textContent.includes(t));
    const button =
      row?.querySelector("button.open-tracked-role") ??
      [...(row?.querySelectorAll("button") ?? [])].find((b) =>
        b.textContent.includes("Open role"),
      );
    button?.click();
    return !!button;
  }, title);
  if (!opened) {
    const buttons = await page.$$eval(".tracker-workbench button", (els) =>
      els.map((el) => ({ text: el.textContent, class: el.className })),
    );
    console.log(JSON.stringify({ trackerButtons: buttons }));
    throw Error("Could not locate tracked role action");
  }
  await page.waitForSelector(".application-plan textarea");
  await page.screenshot({ path: out + "/application.png" });
  const note = "Browser sync verification " + Date.now();
  await page.$eval(".application-plan textarea", (el) => {
    el.focus();
    el.select();
  });
  await page.keyboard.press("Backspace");
  await page.type(".application-plan textarea", note);
  await pause(1800);
  await page.reload({ waitUntil: "networkidle2" });
  await page.waitForSelector(".application-plan textarea", { timeout: 20000 });
  assert.equal(
    await page.$eval(".application-plan textarea", (el) => el.value),
    note,
  );
  checks.push("Application notes survive a full browser reload");
  const second = await browser.createBrowserContext(),
    other = await second.newPage();
  await other.setViewport({ width: 1440, height: 1000 });
  await login(other, fixtures.accounts[0]);
  await other.goto(origin + "/tracker", { waitUntil: "networkidle2" });
  await other.waitForSelector(".tracker-workbench");
  assert.ok(
    await other.evaluate((t) => document.body.innerText.includes(t), title),
  );
  checks.push("A second browser session sees the same account roles");
  const privateContext = await browser.createBrowserContext(),
    privatePage = await privateContext.newPage();
  await login(privatePage, fixtures.accounts[1]);
  await privatePage.goto(origin + "/tracker", { waitUntil: "networkidle2" });
  await privatePage.waitForSelector(".tracker-empty");
  assert.equal(
    await privatePage.evaluate(
      (n) => document.body.innerText.includes(n),
      note,
    ),
    false,
  );
  checks.push("Another account cannot see private applications or notes");
  await page.goto(origin + "/login", { waitUntil: "networkidle2" });
  await page.waitForSelector(".account-summary");
  await page.screenshot({ path: out + "/account.png" });
  await page.$$eval(".account-summary button", (els) =>
    els.find((el) => el.textContent === "Sign out")?.click(),
  );
  await page.waitForSelector('input[aria-label="Email address"]');
  await page.goto(origin + "/tracker", { waitUntil: "networkidle2" });
  await page.waitForSelector(".tracker-empty");
  checks.push("Signing out restores separate guest state");
  for (const route of ["/login", "/map", "/tracker"]) {
    await page.setViewport({ width: 360, height: 800 });
    await page.goto(origin + route, { waitUntil: "networkidle2" });
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth + 1,
      ),
      false,
      route + " overflow",
    );
    await page.screenshot({ path: out + "/" + route.slice(1) + "-360.png" });
  }
  checks.push("Real account and catalogue screens fit 360px");
  assert.deepEqual(errors, []);
  await fs.writeFile(
    out + "/verification.json",
    JSON.stringify({ checks, errors }, null, 2),
  );
  console.log(JSON.stringify({ checks: checks.length, errors }));
} finally {
  await browser.close();
}
