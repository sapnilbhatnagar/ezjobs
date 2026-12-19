import assert from "node:assert/strict";
import fs from "node:fs/promises";
import puppeteer from "puppeteer";
const origin = process.env.PREVIEW_URL || "http://localhost:5173",
  out = process.env.SCREENSHOT_DIR || "test-results/feedback";
await fs.mkdir(out, { recursive: true });
const browser = await puppeteer.launch({ headless: true });
const page = await browser.newPage();
const errors = [],
  checks = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.evaluateOnNewDocument(() => {
  window.__soundEvents = [];
  window.__audioContexts = 0;
  const Base = window.AudioContext;
  window.AudioContext = class extends Base {
    constructor(...args) {
      super(...args);
      window.__audioContexts++;
    }
    createOscillator() {
      const node = super.createOscillator();
      let from = 0;
      const set = node.frequency.setValueAtTime.bind(node.frequency),
        start = node.start.bind(node);
      node.frequency.setValueAtTime = (value, ...args) => {
        from = value;
        return set(value, ...args);
      };
      node.start = (at) => {
        window.__soundEvents.push({ from, at });
        return start(at);
      };
      return node;
    }
  };
});
const go = (route) =>
  page.goto(new URL(route, origin).href, { waitUntil: "networkidle2" });
const count = () => page.evaluate(() => window.__soundEvents.length);
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
try {
  await page.setViewport({ width: 1440, height: 1000 });
  await go("/");
  assert.equal(await count(), 0);
  assert.equal(await page.evaluate(() => window.__audioContexts), 0);
  checks.push("No startup audio graph or playback");
  await page.click('.landing-nav a[href="/map"]');
  await page.waitForSelector('.atlas-list a[href="/map?focus=london"]');
  await page.click('.atlas-list a[href="/map?focus=london"]');
  await page.waitForSelector('.atlas-local[href="/map?city=london"]');
  await page.click('.atlas-local');
  await page.waitForSelector(".company-pin");
  await pause(160);
  assert.ok((await count()) > 0);
  assert.equal(await page.evaluate(() => window.__audioContexts), 1);
  checks.push("Navigation has click feedback");
  let before = await count();
  await pause(100);
  await page.click('.company-pin[aria-label^="Explore Monzo,"]');
  await page.waitForSelector(".company-role-panel");
  await pause(140);
  assert.equal((await count()) - before, 1);
  checks.push("Company pop and bubbling click deduplicate");
  before = await count();
  await page.click(".company-role-topline button");
  await pause(180);
  assert.equal((await count()) - before, 2);
  checks.push("Save has a distinct two-note effect");
  before = await count();
  await page.click(".company-role-priority");
  await pause(180);
  assert.equal((await count()) - before, 2);
  checks.push("Priority has its own confirmation");
  await page.mouse.move(5, 5);
  await pause(180);
  const normal = await page.$eval(
    ".filter-chip",
    (el) => getComputedStyle(el).backgroundColor,
  );
  before = await count();
  await page.hover(".filter-chip");
  await pause(200);
  const hovered = await page.$eval(
    ".filter-chip",
    (el) => getComputedStyle(el).backgroundColor,
  );
  assert.notEqual(normal, hovered);
  assert.equal(await count(), before);
  await page.screenshot({ path: `out/hover.png`.replace("out/", out + "/") });
  checks.push("Hover is visibly different and silent");
  await page.click('.workspace-nav a[href="/tracker"]');
  await page.waitForSelector(".tracker-stage-overview");
  await pause(150);
  assert.equal(await page.$(".tracker-intro"), null);
  assert.equal(
    await page.$eval("h1", (el) => el.textContent),
    "Application tracker",
  );
  const gap = await page.$eval(
    ".tracker-stage-overview",
    (el) =>
      el.getBoundingClientRect().top -
      document.querySelector(".product-page-header").getBoundingClientRect()
        .bottom,
  );
  assert.ok(gap >= 0 && gap < 40);
  await page.screenshot({ path: out + "/tracker-compact.png" });
  checks.push("Tracker work starts directly under navigation");
  assert.equal(await page.evaluate(() => window.__audioContexts), 1);
  checks.push("One shared audio context survives route navigation");
  before = await count();
  await page.click(".tracker-table .stage-select .MuiSelect-select");
  await page.waitForSelector('[role="listbox"]');
  await page.click('[role="option"][data-value="Applied"]');
  await pause(180);
  assert.equal((await count()) - before, 2);
  checks.push("Application-stage action has a distinct effect");
  await page.waitForFunction(() => !document.querySelector('[role="listbox"]'));
  await page.click(".sound-toggle");
  await page.waitForFunction(
    () =>
      document.querySelector(".sound-toggle")?.getAttribute("aria-pressed") ===
      "false",
  );
  await pause(120);
  before = await count();
  await page.click(".tracker-stage-overview button");
  await pause(180);
  assert.equal(await count(), before);
  checks.push("Mute silences actions");
  for (const route of ["/", "/login", "/map", "/tracker"]) {
    await page.setViewport({ width: 360, height: 800 });
    await go(route);
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
      false,
      route + " 360px overflow",
    );
    assert.equal(
      await page.$$eval(
        ".sound-toggle",
        (els) => els.filter((el) => el.getClientRects().length).length,
      ),
      1,
    );
    assert.equal(
      await page.$eval(".sound-toggle", (el) =>
        el.getAttribute("aria-pressed"),
      ),
      "false",
    );
    await page.screenshot({
      path:
        out + "/" + (route === "/" ? "landing" : route.slice(1)) + "-360.png",
    });
  }
  checks.push("360px routes fit and expose a persistent shared mute");
  assert.deepEqual(errors, []);
  await fs.writeFile(
    out + "/feedback-verification.json",
    JSON.stringify({ checks, errors }, null, 2),
  );
  console.log(JSON.stringify({ checks: checks.length, errors, output: out }));
} finally {
  await browser.close();
}
