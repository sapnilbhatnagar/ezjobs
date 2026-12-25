import { verificationTarget, checkFixtures } from "./backend/verificationTarget.ts";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";
import puppeteer from "puppeteer";
import { assertProductPalette } from "./product-palette.mjs";
const require = createRequire(import.meta.url),
  origin = verificationTarget(process.env.PREVIEW_URL ?? "http://localhost:5174", true),
  out =
    process.env.SCREENSHOT_DIR ??
    "test-results/production/account-controls-browser",
  downloads = path.resolve(out + "/downloads-" + Date.now());
await fs.mkdir(downloads, { recursive: true });
const fixture = JSON.parse(
    await fs.readFile("test-results/production/accounts.json", "utf8"),
  ),
  account = fixture.accounts[0];
checkFixtures(fixture);
const browser = await puppeteer.launch({ headless: true }),
  page = await browser.newPage(),
  errors = [],
  checks = [];
page.on("pageerror", (e) => errors.push(e.message));
if (process.env.LOCAL_PACKAGED_API === "1") {
  const { default: handler } =
    await import("../.vercel/output/functions/api/account.func/api/account.js");
  await page.setRequestInterception(true);
  page.on("request", async (request) => {
    if (new URL(request.url()).pathname !== "/api/account") {
      await request.continue();
      return;
    }
    const headers = {},
      response = {
        statusCode: 200,
        setHeader(key, value) {
          headers[key] = value;
        },
        body: "",
        end(body) {
          this.body = body;
        },
      };
    await handler(
      {
        method: request.method(),
        headers: { ...request.headers(), host: new URL(origin).host },
        body: JSON.parse(request.postData()),
      },
      response,
    );
    await request.respond({
      status: response.statusCode,
      headers,
      body: response.body,
    });
  });
}
const cdp = await page.createCDPSession();
await cdp.send("Page.setDownloadBehavior", {
  behavior: "allow",
  downloadPath: downloads,
});
async function audit(name) {
  await page.$$eval(".scene-motion-control", (els) =>
    els
      .filter((e) => e.textContent === "Pause motion")
      .forEach((e) => e.click()),
  );
  await page.evaluate(
    async () =>
      await Promise.all(
        document
          .getAnimations()
          .filter((a) => a.effect?.getTiming().iterations !== Infinity)
          .map((a) => a.finished.catch(() => {})),
      ),
  );
  await assertProductPalette(page);
  await page.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
  const violations = await page.evaluate(async () => {
    const r = await axe.run(document, {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] },
    });
    return r.violations.map((v) => ({
      id: v.id,
      targets: v.nodes.map((n) => n.target),
    }));
  });
  assert.deepEqual(violations, [], name);
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth + 1,
    ),
    false,
    name + " overflow",
  );
  assert.equal(
    await page.evaluate(() =>
      /[\u2014\u2705\u2713\u2714\u2611\u2190-\u21ff]/u.test(
        document.body.innerText,
      ),
    ),
    false,
  );
  await page.screenshot({ path: out + "/" + name + ".png", fullPage: true });
}
try {
  await page.setViewport({ width: 1440, height: 1000 });
  await page.goto(origin + "/login", { waitUntil: "networkidle2" });
  assert.equal(new URL(page.url()).origin, origin);
  await page.type('input[aria-label="Email address"]', account.email);
  await page.type('input[aria-label="Password"]', account.password);
  await page.click('button[type="submit"]');
  await page.waitForSelector(".map-canvas", { timeout: 20000 });
  await page.goto(origin + "/login", { waitUntil: "networkidle2" });
  await page.waitForSelector(".account-data-controls summary");
  await page.click(".account-data-controls > summary");
  await audit("account-data-desktop");
  await page.$$eval(".account-data-controls button", (els) =>
    els.find((e) => e.textContent === "Download account data")?.click(),
  );
  const start = Date.now();
  let files = [];
  while (Date.now() - start < 15000) {
    files = (await fs.readdir(downloads)).filter((f) => f.endsWith(".json"));
    if (files.length) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  assert.ok(files.length);
  const raw = await fs.readFile(path.join(downloads, files[0]), "utf8"),
    data = JSON.parse(raw);
  assert.equal(data.account.id, account.id);
  assert.ok(data.applications.length > 0);
  assert.ok(data.activity.length > 0);
  assert.ok(data.applications[0].role.source_url.startsWith("https://"));
  assert.equal(raw.includes(account.password), false);
  assert.equal(raw.includes(account.token), false);
  checks.push(
    "Account export downloads readable owner data without credentials",
  );
  await page.click(".account-delete > summary");
  await page.setViewport({ width: 360, height: 800 });
  await audit("account-data-360");
  checks.push(
    "Expanded account controls meet desktop/360px accessibility and palette rules",
  );
  await page.type('input[aria-label="Type DELETE to confirm"]', "DELETE");
  await page.type(
    'input[aria-label="Current password"]',
    "wrong-synthetic-password",
  );
  await page.click('.account-delete button[type="submit"]');
  await page.waitForFunction(() =>
    document.body.textContent.includes("password did not match"),
  );
  await page.waitForSelector(".account-summary");
  checks.push(
    "A wrong password keeps the account and explains the failed confirmation",
  );
  await page.$eval('input[aria-label="Current password"]', (el) => {
    el.focus();
    el.select();
  });
  await page.keyboard.press("Backspace");
  assert.equal(new URL(page.url()).origin, origin);
  await page.type('input[aria-label="Current password"]', account.password);
  await page.click('.account-delete button[type="submit"]');
  await page.waitForFunction(
    () =>
      document.querySelector("h1")?.textContent === "Your account is deleted.",
    { timeout: 20000 },
  );
  assert.equal(
    await page.evaluate(() => localStorage.getItem("ezjobs.auth")),
    null,
  );
  await audit("account-deleted-360");
  checks.push(
    "Password-confirmed deletion signs out and presents a clear deleted state",
  );
  assert.deepEqual(errors, []);
  await fs.writeFile(
    out + "/verification.json",
    JSON.stringify({ checks, errors }, null, 2),
  );
  console.log(JSON.stringify({ checks: checks.length, errors }));
} finally {
  await browser.close();
}
