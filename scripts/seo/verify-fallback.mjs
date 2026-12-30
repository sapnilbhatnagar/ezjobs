// Reproduce a reader loading an old document after its JavaScript has expired.
// No cookies, app API requests, or third-party assets are needed for this check.
import assert from "node:assert/strict";
import puppeteer from "puppeteer";
import { guidePaths } from "../../shared/analytics.ts";

const origin = process.env.SEO_ORIGIN || "http://127.0.0.1:4176";
const browser = await puppeteer.launch();
try {
  for (const mode of ["no-js", "missing-script", "night"]) {
    const page = await browser.newPage();
    await page.setViewport({ width: 1120, height: 768 });
    await page.setRequestInterception(true);
    page.on("request", r => {
      if (r.isNavigationRequest() && r.url().startsWith(origin + "/")) void r.continue();
      else if (r.resourceType() === "script") void r.respond({ status: 404, body: "" });
      else void r.abort();
    });
    if (mode === "no-js") await page.setJavaScriptEnabled(false);
    if (mode === "night") await page.evaluateOnNewDocument(() => localStorage.setItem("ezjobs.theme", "night"));
    for (const path of ["/", "/pricing", "/map", "/map?view=jobs", "/auto-apply"]) {
      await page.goto(origin + path, { waitUntil: "load" });
      await page.waitForSelector(".product-brief h1", { visible: true, timeout: 6500 });
      const result = await page.evaluate(() => ({
        night: document.documentElement.dataset.theme === "night",
        boot: document.querySelector(".boot").getBoundingClientRect().height,
        links: [...document.querySelectorAll(".product-brief a")].map(a => a.getAttribute("href")),
      }));
      assert.equal(result.night, mode === "night");
      assert.equal(result.boot, 0);
      assert.ok(result.links.includes("/jobs"));
      if (path === "/map?view=jobs") {
        assert.equal(await page.$eval('link[rel="canonical"]', el => el.href), "https://www.ezjobs.company/map");
      }
      if (path === "/") assert.deepEqual(guidePaths.filter(p => !result.links.includes(p)), []);
    }
    await page.goto(origin + "/guides/remote-job-checklist", { waitUntil: "load" });
    assert.equal(await page.$$eval(".remote-row", rows => rows.length), 4);
    assert.equal(await page.$$eval(".remote-check input", inputs => inputs.length), 0);
    assert.ok(await page.$("a[download][type='application/pdf']"));
    await page.close();
    console.log(mode, "passed for home, pricing, map and Auto Apply");
  }
  // The map must not announce zero results while the catalogue is pending
  // or unavailable. Hold the reads locally, then fail them without using the API.
  const map = await browser.newPage();
  const pending = Promise.withResolvers();
  await map.setRequestInterception(true);
  map.on("request", async request => {
    if (["xhr", "fetch"].includes(request.resourceType())) {
      await pending.promise;
      if (!map.isClosed()) await request.abort();
    } else if (request.url().startsWith(origin + "/")) await request.continue();
    else await request.abort();
  });
  await map.goto(origin + "/map?view=jobs", { waitUntil: "domcontentloaded" });
  await map.waitForSelector(".company-list");
  const assertPendingOrFailed = async () => {
    assert.equal(await map.$(".results-end"), null);
    assert.doesNotMatch(await map.$eval(".company-list", el => el.innerText), /Nothing here|Reset search/i);
  };
  if (await map.$(".catalogue-status")) {
    await map.waitForSelector('.company-list[aria-busy="true"]');
    await assertPendingOrFailed();
    pending.resolve();
    await map.waitForFunction(() => document.querySelector(".catalogue-status")?.textContent.includes("Retry jobs"));
    await assertPendingOrFailed();
    assert.ok(await map.$('.company-list a[href="/jobs"]'));
    console.log("Map job list passed delayed and failed catalogue reads");
  } else {
    pending.resolve();
    console.log("Local sample build has no live catalogue requests");
  }
  await map.close();
  // Load just the local enhancement. Test the decision and the keyboard path
  // without contacting the app or handing any choices to another service.
  const page = await browser.newPage();
  const url = origin + "/guides/remote-job-checklist";
  await page.setRequestInterception(true);
  page.on("request", r => {
    if ([url, origin + "/guide-assets/remote-checklist.js"].includes(r.url())) void r.continue();
    else void r.abort();
  });
  await page.goto(url, { waitUntil: "load" });
  await page.focus(".remote-row input");
  for (const key of ["Space", "Tab", "ArrowRight", "Tab", "Space", "Tab", "ArrowRight", "ArrowRight"])
    await page.keyboard.press(key);
  const result = () => page.$eval(".remote-result", node => node.innerText);
  assert.match(await result(), /4 of 4 reviewed/);
  assert.match(await result(), /conflict/);
  assert.match(await page.$eval(".remote-result li", li => li.textContent), /^Which hours/);
  await page.click('[name="hours"][value="Fits"]');
  assert.match(await result(), /missing details/);
  await page.click('[name="training"][value="Fits"]');
  assert.match(await result(), /All four fit/);
  await page.click(".remote-result button");
  assert.match(await result(), /0 of 4 reviewed/);
  assert.equal(await page.evaluate(() => document.activeElement.name), "base");
  console.log("Remote job checklist passed fallback, keyboard, question priority and reset checks");
} finally { await browser.close(); }
