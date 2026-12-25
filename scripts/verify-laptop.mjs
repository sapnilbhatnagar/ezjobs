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
    if (url.pathname === "/api/catalogue" ||
        (url.hostname.endsWith(".workers.dev") && ["/recent", "/map", "/pulse", "/cities"].includes(url.pathname)))
      reads.push(url.pathname + url.search);
  });
  await page.setViewport({ width: 1120, height: 768 });
  await page.evaluateOnNewDocument(() => {
    sessionStorage.setItem("ezjobs.last-visit", String(Date.now() - 48 * 3600000));
  });
  await page.goto(origin);
  await page.waitForSelector(".view-welcome[open] .welcome-count strong");
  assert.equal(await page.$eval(".welcome-count strong", el => el.textContent),
    await page.$eval(".jl-count strong", el => el.textContent));
  await page.click(".welcome-views button");
  await page.waitForFunction(() => document.activeElement.id === "jl-q");
  await page.evaluate(() => [...document.querySelectorAll("button")]
    .find(b => b.textContent.includes("Reject optional"))?.click());
  const card = ".jl-card-title h3 button";
  await page.waitForSelector(card);
  await page.waitForFunction(() => /\d/.test(document.querySelector(".jl-since")?.textContent ?? ""));
  assert.equal(reads.some(path => new URL(path, origin).searchParams.has("since")), false,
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
  await page.waitForSelector(".tracker-page .tracker-view-buttons");
  await page.click(".tracker-view-buttons button:nth-child(2)");
  await page.waitForSelector('.tracker-view-buttons button:nth-child(2)[aria-pressed="true"]');
  // Allow the map's debounced fetch to fire if it was accidentally enabled.
  const count = reads.length;
  await new Promise(resolve => setTimeout(resolve, 800));
  assert.equal(reads.length, count, "Tracker started hidden discovery requests");
  await page.click('.workspace-nav a[href="/"]');
  await page.waitForSelector(".jl-search");
  assert.equal(await page.$(".view-welcome"), null);
  // Pins can come from a prefetched Cloudflare response or the catalogue fallback.
  await page.click('.workspace-nav a[href="/map"]');
  const city = '.atlas-list a[href="/map?focus=london"]';
  await page.waitForSelector(city);
  await page.waitForSelector('.atlas-pins a[data-kind="label"]', { visible: true });
  assert.ok(await page.$eval(".atlas-host canvas", canvas => canvas.clientHeight > 300),
    "MapLibre canvas must fill the map pane in the production build");
  const canvas = await page.$(".atlas-host canvas");
  await page.hover(city);
  await page.waitForSelector('.atlas-pins a[href="/map?focus=london"][data-active=true]');
  await page.click(city);
  await page.waitForSelector(".atlas-list .atlas-row");
  assert.ok(await canvas.evaluate(el => el.isConnected), "City selection replaced the map");
  const group = '.atlas-pins button[data-cluster=true][data-kind="group"]';
  const mapZoom = () => page.$eval(".atlas-host", node => Number(node.dataset.zoom));
  await page.waitForFunction(() => Number(document.querySelector(".atlas-host").dataset.zoom) === 11);
  await page.waitForSelector(group, {visible:true});
  const beforeGroup = reads.length;
  await page.click(group);
  await page.waitForFunction(() => Number(document.querySelector(".atlas-host").dataset.zoom) >= 13);
  assert.equal(await page.$(".atlas-stack"), null, "A normal pin click should zoom into the group");
  assert.ok(await page.$eval(".atlas-grid path", n => n.getAttribute("d")?.length > 0));
  const zoomed = await mapZoom();
  await page.waitForSelector(group, {visible:true});
  await page.keyboard.down("Shift");
  try { await page.click(group); } finally { await page.keyboard.up("Shift"); }
  await page.waitForSelector(".atlas-stack .atlas-row");
  assert.equal(await mapZoom(), zoomed);
  assert.equal(reads.length, beforeGroup, "Exploring a group should only read local map data");
  await page.keyboard.press("Escape");
  await page.waitForSelector(".atlas-stack", {hidden:true});
  await page.click(".atlas-list .atlas-row");
  // The busiest employer can come from either the catalogue or the wider index.
  const role = '.atlas-detail a.atlas-role:is([href^="/job/"],[href^="/role/"])';
  await page.waitForSelector(role);
  await page.click(role);
  await page.waitForSelector('.atlas-read, [role="dialog"]', {visible:true});
  assert.equal(new URL(page.url()).searchParams.get("focus"), "london");
  assert.ok(await canvas.evaluate(el => el.isConnected), "Preview replaced the map");
  await page.keyboard.press("Escape");
  await page.waitForFunction(selector => document.activeElement.matches(selector), {}, role);
  await page.keyboard.press("Escape");
  await page.waitForSelector(".atlas-detail", {hidden:true});
  await page.click(".atlas-tools button:last-child");
  await page.waitForSelector(".atlas-filters");
  await page.select('.atlas-filters select:has(option[value="Engineering"])', "Engineering");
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
  const fresh = await browser.createBrowserContext();
  const guest = await fresh.newPage();
  await guest.setViewport({ width: 1280, height: 800 });
  await guest.goto(origin + "/?country=GB");
  await guest.waitForSelector(".jl-count strong");
  assert.equal(await guest.$(".view-welcome"), null);
  await guest.goto(origin + "/?utm_source=welcome_test");
  await guest.waitForSelector(".view-welcome[open]");
  await guest.click(".welcome-views a");
  await guest.waitForSelector(".atlas-numbers:not([hidden])");
  assert.equal(new URL(guest.url()).pathname, "/map");
  await guest.goBack();
  await guest.waitForSelector(".jl-search");
  assert.equal(await guest.$(".view-welcome"), null);
  await fresh.close();
  assert.deepEqual(errors, []);
  console.log("Guest detail, keyboard focus, filters, Tracker and Map passed");
} finally {
  await browser.close();
}
