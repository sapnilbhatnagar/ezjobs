// Reproduce a reader loading an old document after its JavaScript has expired.
// No cookies, app API requests, or third-party assets are needed for this check.
import assert from "node:assert/strict";
import puppeteer from "puppeteer";
import { guidePaths } from "../../shared/analytics.ts";
import { publicEdge } from "../../src/lib/publicRead.ts";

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
  let browseAvailable = false, pinsAvailable = false;
  const now = new Date().toISOString();
  const job = {
    id: "fixture-london", title: "Test engineer", locked: true, team: "Engineering",
    workplace: "Hybrid", published_at: now, fetched_at: now, source_url: "", excerpt: "",
    company: { id: "fixture", name: "Test employer", mark: "T", website: "", industry: "Software" },
    offices: [{ id: "test-office", city_id: "london", area: "London", lat: 51.5, lng: -0.1, location_precision: "city" }],
  };
  await map.setRequestInterception(true);
  map.on("request", async request => {
    if (["xhr", "fetch"].includes(request.resourceType())) {
      await pending.promise;
      if (map.isClosed()) return;
      // The shared browse list can be reachable even when /api and the wider
      // index are blocked. Only the exact anonymous request gets a response.
      if (browseAvailable && request.url() === publicEdge + "/tech-london" &&
          !request.headers().authorization && !request.headers().cookie) {
        return request.respond({ contentType: "application/json", headers: { "Access-Control-Allow-Origin": origin },
          body: JSON.stringify({ total: 1, companies: 1, next_cursor: null, items: [job] }) });
      }
      const url = new URL(request.url());
      if (pinsAvailable && url.origin === origin && url.pathname === "/api/catalogue" &&
          url.searchParams.get("city") === "london" && url.searchParams.get("map") === "1") {
        const mapped = { ...job, company: { ...job.company, name: "Mapped employer" } };
        return request.respond({ contentType: "application/json", body: JSON.stringify({
          companies: 1, truncated: false, items: [{ job: mapped, office_id: job.offices[0].id, role_count: 2 }],
        }) });
      }
      await request.abort();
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
    browseAvailable = true;
    await map.evaluate(() => [...document.querySelectorAll(".catalogue-status button")].find(b => b.textContent === "Retry jobs").click());
    await map.waitForFunction(() => document.querySelector(".company-list")?.innerText.includes("Test engineer"));
    assert.match(await map.$eval(".catalogue-status", el => el.innerText), /Showing 1 of 1/);
    console.log("Map job list passed delayed, failed and public-only catalogue reads");
    // A direct city link opens Companies. The public job read can succeed when the pin request fails.
    await map.goto(origin + "/map?city=london", { waitUntil: "domcontentloaded" });
    await map.waitForFunction(() => document.querySelector(".catalogue-status")?.textContent.includes("Retry map"));
    await map.waitForFunction(() => document.querySelector(".company-card-main")?.innerText.includes("Test employer"), { timeout: 5000 });
    assert.match(await map.$eval(".catalogue-status", el => el.innerText), /matching jobs/);
    await assertPendingOrFailed();
    pinsAvailable = true;
    await map.evaluate(() => [...document.querySelectorAll(".catalogue-status button")].find(b => b.textContent === "Retry map").click());
    await map.waitForFunction(() => document.querySelector(".company-card-main")?.innerText.includes("Mapped employer"), { timeout: 5000 });
    assert.doesNotMatch(await map.$eval(".catalogue-status", el => el.innerText), /matching jobs|Retry map/);
    console.log("London companies fell back to matching jobs and returned to map results on retry");
  } else {
    pending.resolve();
    console.log("Local sample build has no live catalogue requests");
  }
  await map.close();
  // The extra towns can arrive after the first atlas is interactive.
  // Keep the current search or jobs panel when the location has not changed.
  for (const action of ["search", "jobs"]) {
    const atlas = await browser.newPage();
    const places = Promise.withResolvers();
    await atlas.setViewport({ width: 1360, height: 850 });
    await atlas.setRequestInterception(true);
    atlas.on("request", async request => {
      const url = new URL(request.url());
      if (!["xhr", "fetch"].includes(request.resourceType())) {
        if (url.origin === origin) await request.continue();
        else await request.abort();
        return;
      }
      const json = body => request.respond({ contentType: "application/json",
        headers: { "Access-Control-Allow-Origin": "*" }, body: JSON.stringify(body) });
      if (url.pathname === "/places") {
        await places.promise;
        await json({ countries: [], cities: [] });
      } else if (url.pathname === "/map" || url.searchParams.has("atlas")) {
        await json({ cities: [], firms: [], groups: [], points: [] });
      } else await request.abort();
    });
    await atlas.goto(origin + "/", { waitUntil: "domcontentloaded" });
    await atlas.waitForSelector(".atlas-open-jobs", { visible: true });
    await atlas.evaluate(() => [...document.querySelectorAll("button")].find(b => b.textContent.includes("Reject optional"))?.click());
    if (action === "search") await atlas.type(".atlas-tools input", "London");
    else {
      await atlas.click(".atlas-open-jobs");
      await atlas.waitForSelector(".atlas-detail");
    }
    const loaded = atlas.waitForResponse(r => new URL(r.url()).pathname === "/places");
    places.resolve();
    await (await loaded).text();
    await atlas.waitForNetworkIdle({ idleTime: 250 });
    if (action === "search") assert.equal(await atlas.$eval(".atlas-tools input", e => e.value), "London");
    else assert.ok(await atlas.$('.atlas-open-jobs[aria-pressed="true"]') && await atlas.$(".atlas-detail"));
    await atlas.close();
  }
  console.log("Map search and jobs panel survived delayed places");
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
