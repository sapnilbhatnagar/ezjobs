import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { createRequire } from "node:module";
import puppeteer from "puppeteer";
import { assertProductPalette } from "./product-palette.mjs";
const require = createRequire(import.meta.url);
const origin = process.env.PREVIEW_URL ?? "http://localhost:5174";
const out =
  process.env.SCREENSHOT_DIR ?? "test-results/production/discovery-coverage";
await fs.mkdir(out, { recursive: true });
const browser = await puppeteer.launch({ headless: true });
const page = await browser.newPage();
const errors = [],
  checks = [],
  mapRequests = [],
  audits = [];
page.on("pageerror", (e) => errors.push(e.message));
function mapOptions(request) {
  const url = new URL(request.url());
  if (url.pathname === "/rest/v1/rpc/ezjobs_map" && request.method() === "POST")
    return JSON.parse(request.postData()).p_options;
  if (url.pathname === "/api/catalogue" && url.searchParams.get("map") === "1")
    return Object.fromEntries(url.searchParams);
  return null;
}
page.on("request", (r) => {
  const options = mapOptions(r);
  if (options) mapRequests.push(options);
});
async function clickLabel(label) {
  const button = await page.waitForSelector(
    `button[aria-label=${JSON.stringify(label)}]`,
  );
  await button.click();
}
async function clickText(text, scope = "body") {
  const found = await page.evaluateHandle(
    (scope, text) =>
      [...document.querySelectorAll(`${scope} button`)].find(
        (b) => b.textContent.trim() === text,
      ),
    scope,
    text,
  );
  assert.ok(found.asElement(), text);
  await found.asElement().click();
  await found.dispose();
}
async function settled() {
  await page.waitForFunction(
    () =>
      !/Updating the map|Loading opportunities/.test(document.body.textContent),
    { timeout: 25000 },
  );
}
async function audit(name) {
  await page.evaluate(async () =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getTiming().iterations !== Infinity)
        .map((a) => a.finished.catch(() => {})),
    ),
  );
  await assertProductPalette(page);
  await page.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
  const violations = await page.evaluate(async () =>
    (
      await axe.run(document, {
        runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] },
      })
    ).violations.map((v) => ({
      id: v.id,
      nodes: v.nodes.map((n) => n.target),
    })),
  );
  assert.deepEqual(violations, [], name);
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth + 1,
    ),
    false,
    name + " overflow",
  );
  await page.screenshot({ path: `${out}/${name}.png` });
  audits.push(name);
}
try {
  await page.setViewport({ width: 1440, height: 1000 });
  const firstMap = page.waitForResponse(
    (response) => mapOptions(response.request()) && response.ok(),
  );
  await page.goto(origin + "/map?city=london", { waitUntil: "networkidle2" });
  await page.waitForSelector(".company-card");
  await settled();
  const map = await (await firstMap).json();
  const employers = new Set(map.items.map((item) => item.job.company.id)).size;
  assert.ok(employers > 200, "Real London has more than200 active employers");
  const intro = await page.$eval(".results-intro", (e) => e.textContent);
  assert.ok(intro.includes(`${employers} companies`));
  assert.ok(intro.includes(Number(map.roles).toLocaleString("en-GB")));
  assert.equal(await page.$$eval(".company-card", (nodes) => nodes.length), 40);
  await clickText("Load more companies");
  assert.equal(await page.$$eval(".company-card", (nodes) => nodes.length), 80);
  checks.push(
    "Full London employer directory and totals, independent40-company paging",
  );
  await clickLabel("Explore Wise");
  await page.waitForFunction(
    () => document.querySelectorAll(".company-panel-job").length === 40,
  );
  await clickText("Load more company roles", ".company-role-panel");
  await page.waitForFunction(
    () => document.querySelectorAll(".company-panel-job").length === 80,
  );
  await clickLabel("Close company details");
  checks.push(
    "Company inspector loads the full employer catalogue independently of job results",
  );
  const initialRequests = mapRequests.length;
  const beforeTiles = await page.$$eval(".map-tile", (nodes) =>
    nodes.map((n) => [n.getAttribute("src"), n.style.left, n.style.top]),
  );
  await page.focus(".map-canvas");
  await page.keyboard.press("ArrowRight");
  await clickLabel("Zoom in");
  await new Promise((r) => setTimeout(r, 700));
  const afterTiles = await page.$$eval(".map-tile", (nodes) =>
    nodes.map((n) => [n.getAttribute("src"), n.style.left, n.style.top]),
  );
  assert.notDeepEqual(afterTiles, beforeTiles, "Actual viewport moved");
  assert.equal(
    mapRequests.length,
    initialRequests,
    "Complete city summary reused for pan/zoom",
  );
  checks.push("Real London pan and zoom do not refetch complete city data");
  await clickLabel("Reset to city");
  // Default view must expose the geographical breadth, rather than one centroid pile.
  const pinCount = await page.$$eval(".company-pin", (ns) => ns.length);
  assert.ok(
    pinCount >= 70,
    `Expected a geographically populated map, saw ${pinCount} markers`,
  );
  const uniqueLocations = new Set(
    map.items.map((item) => {
      const o = item.job.offices.find((o) => o.id === item.office_id);
      return `${o.lat},${o.lng}`;
    }),
  ).size;
  assert.ok(
    uniqueLocations > 300,
    "The catalogue contains distinct geographic display positions",
  );
  checks.push(
    "London has over300 distinct plotted positions and at least70 overview markers",
  );
  await audit("geographic-overview");
  // Very broad views still need a bounded, searchable cluster picker.
  for (let i = 0; i < 7; i++) await clickLabel("Zoom out");
  // A cluster expands in place (19 October 2026); See all opens the searchable list.
  await page.waitForSelector(".company-pin.cluster");
  const biggest = await page.$$eval(".company-pin.cluster", (ns) => {
    let best = 0;
    ns.forEach((n, i) => {
      if (Number(n.querySelector(".cluster-total")?.textContent) > Number(ns[best].querySelector(".cluster-total")?.textContent)) best = i;
    });
    return best;
  });
  await (await page.$$(".company-pin.cluster"))[biggest].click();
  await page.waitForSelector(".cluster-bloom .bloom-pin");
  await page.waitForSelector(".cluster-card li button");
  const seeAll = await page.waitForSelector("xpath/.//button[starts-with(normalize-space(.), 'See all')]");
  await seeAll.click();
  await page.waitForSelector(".cluster-search input");
  assert.equal(
    await page.$$eval(".cluster-company-list button", (ns) => ns.length),
    40,
  );
  await page.type(".cluster-search input", "Wise");
  const wiseCount = map.items.find(
    (item) => item.job.company.name === "Wise",
  ).role_count;
  assert.ok(
    await page.$eval(
      ".cluster-company-list",
      (e, n) => e.textContent.includes(`${n} roles`),
      wiseCount,
    ),
  );
  await audit("overlapping-locations");
  await clickLabel("Close companies");
  await page.waitForSelector(".MuiDialog-root", { hidden: true });
  checks.push(
    "Dense group expands in place with its companies and roles; See all searches beyond first40 with real role counts",
  );
  await page.click(".results-mode button:nth-child(2)");
  await page.waitForSelector(".job-result");
  await clickText("Load more roles");
  await page.waitForFunction(() =>
    document
      .querySelector(".catalogue-status")
      .textContent.includes("Showing 80 of"),
  );
  checks.push("Independent job pagination advances40 to80");
  console.log("Coverage, paging and city-cache checks passed");
  for (const width of [1440, 360]) {
    await page.setViewport({ width, height: width === 360 ? 800 : 1000 });
    await page.goto(origin + "/map?city=london", { waitUntil: "networkidle2" });
    await settled();
    if (width === 360) {
      await clickLabel("Explore map on phone");
      await audit("geographic-phone-map");
    }
    await clickLabel("Choose workspace colour");
    for (const name of [
      "Teal",
      "Iris",
      "Violet",
      "Onyx",
      "Ruby",
      "Rose",
      "Jade",
    ]) {
      await clickLabel(`${name} workspace`);
      assert.equal(
        await page.$eval(".app-shell", (e) => e.dataset.palette),
        name.toLowerCase(),
      );
      await audit(`colour-${name.toLowerCase()}-${width}`);
    }
    await clickLabel("Close workspace colours");
    await page.reload({ waitUntil: "networkidle2" });
    assert.equal(
      await page.$eval(".app-shell", (e) => e.dataset.palette),
      "jade",
    );
    await page.goto(origin + "/tracker", { waitUntil: "networkidle2" });
    assert.equal(
      await page.$eval(".tracker-page", (e) => e.dataset.palette),
      "jade",
    );
    await clickLabel("Choose workspace colour");
    await clickLabel("Rose workspace");
    await audit(`tracker-colour-${width}`);
    await clickLabel("Close workspace colours");
    await page.goto(origin + "/map?city=london", { waitUntil: "networkidle2" });
    assert.equal(
      await page.$eval(".app-shell", (e) => e.dataset.palette),
      "rose",
    );
  }
  checks.push(
    "Six palettes desktop/360 contrast, visible selection, reload and map/tracker continuity",
  );
  const otherTab = await browser.newPage();
  await otherTab.goto(origin + "/tracker", { waitUntil: "networkidle2" });
  await otherTab.click('button[aria-label="Choose workspace colour"]');
  await otherTab.click('button[aria-label="Violet workspace"]');
  await page.waitForFunction(
    () => document.querySelector(".app-shell").dataset.palette === "violet",
  );
  await otherTab.close();
  checks.push("Colour preference updates other open workspace tabs");
  await page.setViewport({ width: 1440, height: 1000 });
  await page.goto(origin + "/map?city=london", { waitUntil: "networkidle2" });
  await page.focus(".map-canvas");
  await page.keyboard.press("ArrowRight");
  const areaResponse = page.waitForResponse((response) => {
    const options = mapOptions(response.request());
    return options && String(options.located_only) === "true" && response.ok();
  });
  await page.waitForSelector(".search-area.visible");
  await clickText("Search this area");
  const locatedMap = await (await areaResponse).json();
  assert.ok(locatedMap.items.length > 0);
  assert.ok(
    locatedMap.items.every(
      (item) =>
        item.job.offices.find((o) => o.id === item.office_id)
          .location_precision !== "city",
    ),
  );
  checks.push(
    "Real area searches exclude city-wide display positions from proximity results",
  );
  // Oversized cities must fall back to bounded viewport queries and retain explicit areas.
  await page.setViewport({ width: 1440, height: 1000 });
  const mockedRequests = [];
  await page.setRequestInterception(true);
  page.on("request", async (request) => {
    if (request.isInterceptResolutionHandled()) return;
    const options = mapOptions(request);
    if (!options) return request.continue();
    mockedRequests.push(options);
    const bounded = options.west !== undefined;
    await request.respond({
      status: 200,
      contentType: "application/json",
      headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify({
        ...map,
        items: map.items.slice(0, 3),
        companies: bounded ? 3 : 501,
        truncated: !bounded,
      }),
    });
  });
  await page.goto(origin + "/map?city=london", { waitUntil: "networkidle2" });
  await settled();
  assert.ok(mockedRequests.length >= 2);
  assert.equal(mockedRequests[0].west, undefined);
  assert.notEqual(mockedRequests.at(-1).west, undefined);
  const previous = mockedRequests.length;
  await page.focus(".map-canvas");
  await page.keyboard.press("ArrowRight");
  await page.waitForFunction(
    (n) => document.querySelector(".search-area").classList.contains("visible"),
    {},
    previous,
  );
  await new Promise((r) => setTimeout(r, 700));
  assert.ok(mockedRequests.length > previous);
  assert.notEqual(mockedRequests.at(-1).west, mockedRequests.at(-2).west);
  await clickText("Search this area");
  await settled();
  await new Promise((r) => setTimeout(r, 500));
  const lockedCount = mockedRequests.length;
  const locked = mockedRequests.at(-1);
  await page.focus(".map-canvas");
  await page.keyboard.press("ArrowLeft");
  await new Promise((r) => setTimeout(r, 700));
  assert.equal(
    mockedRequests.length,
    lockedCount,
    "Explicit Search this area remains fixed during pan",
  );
  await page.type(
    'input[aria-label="Search roles, companies or keywords"]',
    "design",
  );
  await new Promise((r) => setTimeout(r, 900));
  assert.equal(String(mockedRequests.at(-1).west), String(locked.west));
  assert.equal(mockedRequests.at(-1).query, "design");
  checks.push(
    "Oversized city probes once then uses viewport; explicit area remains authoritative across pan and search",
  );
  assert.deepEqual(errors, []);
  await fs.writeFile(
    `${out}/verification.json`,
    JSON.stringify(
      {
        checks,
        audits,
        errors,
        employers,
        roles: map.roles,
        locations: map.companies,
        cityMapRequests: initialRequests,
        overviewMarkerCount: pinCount,
        distinctPositions: uniqueLocations,
      },
      null,
      2,
    ),
  );
  console.log(
    JSON.stringify({
      checks,
      errors,
      employers,
      roles: map.roles,
      locations: map.companies,
    }),
  );
} finally {
  await browser.close();
}
