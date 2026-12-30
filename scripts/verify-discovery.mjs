// Guest discovery smoke test against a running app with a live catalogue.
import assert from "node:assert/strict";
import puppeteer from "puppeteer";
const origin = process.env.PREVIEW_URL || "http://127.0.0.1:5173";
const browser = await puppeteer.launch();
const errors = [];
try {
  const page = await browser.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewport({ width: 1400, height: 950 });
  const scopes = new Set();
  page.on("request", request => {
    const url = new URL(request.url());
    if (url.pathname === "/roles") scopes.add(url.searchParams.get("city"));
  });
  await page.goto(origin);
  await page.waitForSelector('.atlas .workspace-nav a[href="/map"][aria-current="page"]');
  await page.click('.workspace-nav a[href="/?list=1"]');
  await page.waitForSelector(".jl-card");
  await page.waitForSelector(".jl-locations [aria-pressed]");
  await page.evaluate(() =>
    [...document.querySelectorAll("button")]
      .find((b) => b.textContent.includes("Reject optional"))
      ?.click(),
  );
  await page.waitForSelector(".jl-posted button[aria-pressed=true] small");
  assert.equal(
    await page.$eval(".jl-posted button[aria-pressed=true] small", (e) => e.textContent),
    await page.$eval(".jl-count strong", (e) => e.textContent),
  );
  const title = await page.$eval(
    "article.jl-card:not(.is-half) h3 button",
    (e) => e.textContent,
  );
  await page.click("article.jl-card:not(.is-half) h3 button");
  await page.waitForSelector(".job-detail-dialog .preview-title");
  const job = new URL(page.url()).searchParams.get("job");
  assert.ok(job);
  await page.goto(origin + "/?job=" + job);
  await page.waitForSelector(".job-detail-dialog .preview-title");
  assert.equal(
    await page.$eval(".job-detail-dialog .preview-title", (e) => e.textContent),
    title,
  );
  await page.keyboard.press("Escape");
  await page.waitForSelector(".job-detail-dialog", { hidden: true });
  assert.ok(!new URL(page.url()).searchParams.has("job"));
  await page.click(".jl-place");
  await page.waitForSelector(".jl-find-place");
  await page.type(".jl-find-place", "Japan");
  await page.waitForFunction(() =>
    document
      .querySelector(".jl-picker-body section .jl-pick")
      ?.textContent.includes("Japan"),
  );
  await page.click(".jl-picker-body section .jl-pick");
  await page.waitForFunction(
    () =>
      location.search.includes("country=JP") &&
      document.querySelector(".jl-count strong"),
  );
  await page.waitForSelector(".jl-where");
  // Regional labels can abbreviate a list of locations before Japan appears.
  assert.ok(scopes.has("country:JP"));
  const places = await page.$$eval(".jl-where span", nodes => nodes.map(n => n.firstChild.textContent));
  assert.ok(places.some(place => /Japan|\bJP\b/.test(place)));
  assert.deepEqual(places.filter(place => !/Japan|\bJP\b|and \d+ more/.test(place)), []);
  await page.waitForSelector(".jl-picker-body", { hidden: true });
  await page.click(".jl-posted button:last-child");
  await page.waitForFunction(
    () =>
      document.querySelector(".jl-posted button:last-child small")
        ?.textContent ===
      document.querySelector(".jl-count strong")?.textContent,
  );
  await page.click(".jl-section button");
  await page.waitForSelector(".jl-option small", { visible: true });
  // Narrow devices use the declared 1280px viewport, as in verify-directory-navigation.
  for (const width of [1440, 1120, 1024, 768, 390, 320]) {
    await page.setViewport({ width, height: 840, isMobile: width < 1024 });
    await page.waitForSelector(".jl-top .workspace-nav", { visible: true });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "Page overflows at " + width,
    );
  }
  assert.deepEqual(errors, []);
  console.log(
    "Discovery counts, role deep link, location search, filters and responsive layouts passed.",
  );
} finally {
  await browser.close();
}
