// Read-only guest journey. Exercise live filters without saving or visiting an employer.
import assert from "node:assert/strict";
import puppeteer from "puppeteer";
const origin = process.env.PREVIEW_URL || "http://127.0.0.1:5197";
const browser = await puppeteer.launch();
try {
  const page = await browser.newPage();
  const errors = [], reads = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("request", request => {
    const url = new URL(request.url());
    if (url.pathname === "/api/catalogue") reads.push(url.search);
  });
  await page.setViewport({ width: 1120, height: 768 });
  await page.evaluateOnNewDocument(() => {
    sessionStorage.setItem("ezjobs.last-visit", String(Date.now() - 48 * 3600000));
  });
  await page.goto(origin);
  await page.evaluate(() => [...document.querySelectorAll("button")]
    .find(b => b.textContent.includes("Reject optional"))?.click());
  const card = ".jl-card-title h3 button";
  await page.waitForSelector(card);
  await page.waitForFunction(() => /\d/.test(document.querySelector(".jl-since")?.textContent ?? ""));
  assert.equal(reads.some(query => new URLSearchParams(query).has("since")), false,
    "Returning visitor started a separate count search");
  await page.click(card);
  await page.waitForSelector('[role="dialog"]', { visible: true });
  await page.keyboard.press("Escape");
  await page.waitForSelector('[role="dialog"]', { hidden: true });
  await page.waitForFunction(selector => document.activeElement.matches(selector), {}, card);

  for (const section of await page.$$(".jl-section")) {
    await (await section.$("button")).click();
    await (await section.$("input:not(:checked):not(:disabled)")).click();
  }
  await page.click(".jl-posted button");
  await page.type(".jl-search input", "design");
  await page.waitForFunction(() => location.search.includes("design"));
  await page.click(".jl-clear");
  await page.waitForSelector(card);
  await page.click('.workspace-nav a[href="/tracker"]');
  await page.waitForSelector(".product-page-header");
  // Allow the map's debounced fetch to fire if it was accidentally enabled.
  const count = reads.length;
  await new Promise(resolve => setTimeout(resolve, 800));
  assert.equal(reads.length, count, "Tracker started hidden discovery requests");
  const pins = page.waitForResponse(r => r.url().includes("map=1") && r.ok());
  await page.click('.workspace-nav a[href="/map"]');
  const city = '.atlas-list a[href="/map?focus=london"]';
  await page.waitForSelector(city);
  await page.waitForSelector('.atlas-pins a[data-kind="label"]', { visible: true });
  assert.ok(await page.$eval(".atlas-host canvas", canvas => canvas.clientHeight > 300),
    "MapLibre canvas must fill the map pane in the production build");
  const canvas = await page.$(".atlas-host canvas");
  await page.click(city);
  await page.waitForSelector(".atlas-list .atlas-row");
  assert.ok(await canvas.evaluate(el => el.isConnected), "City selection replaced the map");
  await page.click(".atlas-list .atlas-row");
  await page.waitForSelector('.atlas-detail a[href^="/job/"]');
  await page.keyboard.press("Escape");
  await page.waitForSelector(".atlas-detail", {hidden:true});
  await page.click(".atlas-tools button:last-child");
  await page.waitForSelector(".atlas-filters");
  await page.select(".atlas-filters select:nth-of-type(1)", "Engineering");
  await page.waitForFunction(() => document.querySelector(".atlas-tools button:last-child").textContent.includes("1"));
  await page.click(".atlas-filters button:nth-last-child(2)");
  assert.equal(new URL(page.url()).searchParams.get("focus"), "london");
  await page.click(".atlas-filters button:last-child");
  await page.click(".atlas-tools button:first-child");
  await page.waitForSelector(".atlas-list",{hidden:true});
  await page.click(".atlas-tools button:first-child");
  await page.waitForSelector('.atlas-local[href="/map?city=london"]');
  await page.click('.atlas-local');
  await page.waitForSelector(".app-header");
  await pins;
  assert.deepEqual(errors, []);
  console.log("Guest detail, keyboard focus, filters, Tracker and Map passed");
} finally {
  await browser.close();
}
