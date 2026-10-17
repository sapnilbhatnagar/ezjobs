import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { createRequire } from "node:module";
import puppeteer from "puppeteer";
const require = createRequire(import.meta.url);
const url = process.env.PREVIEW_URL || "http://localhost:5173";
const out = process.env.SCREENSHOT_DIR || "test-results";
await fs.mkdir(out, { recursive: true });
const browser = await puppeteer.launch({ headless: true });
const errors = [],
  checks = [];
try {
  const page = await browser.newPage();
  const accessibility = [];
  const auditAccessibility = async (state) => {
    await page.evaluate(async () => {
      await Promise.all(
        document
          .getAnimations()
          .map((animation) => animation.finished.catch(() => {})),
      );
    });
    await page.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
    const violations = await page.evaluate(async () => {
      const report = await axe.run(document, {
        runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] },
      });
      return report.violations.map((violation) => ({
        id: violation.id,
        nodes: violation.nodes.map((node) => ({
          target: node.target,
          summary: node.failureSummary,
        })),
      }));
    });
    accessibility.push({ state, violations });
  };
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewport({ width: 1440, height: 1000 });
  await page.goto(url, { waitUntil: "networkidle2" });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: "networkidle2" });
  await page.waitForSelector(".company-card");
  assert.equal(await page.$$eval(".company-card", (cards) => cards.length), 12);
  await page.waitForFunction(
    () =>
      [...document.querySelectorAll(".map-tile")].every(
        (i) => i.complete && i.naturalWidth > 0,
      ),
    { timeout: 20000 },
  );
  assert.equal(
    await page.$eval(".map-panel", (element) => {
      const rect = element.getBoundingClientRect();
      return rect.width === innerWidth && rect.height === innerHeight;
    }),
    true,
    "The map occupies the full viewport",
  );
  assert.ok(
    await page.$eval(".search-toolbar", (element) =>
      getComputedStyle(element).backdropFilter.includes("blur"),
    ),
    "Floating search renders its glass material",
  );
  checks.push(
    "London sample catalogue, full-screen map and glass controls load",
  );
  await page.click('button[aria-label="Hide results"]');
  await page.waitForFunction(
    () =>
      getComputedStyle(document.querySelector(".results-panel")).visibility ===
      "hidden",
  );
  await page.click(".reopen-results");
  await page.waitForFunction(
    () =>
      getComputedStyle(document.querySelector(".results-panel")).visibility ===
      "visible",
  );
  checks.push("Results panel collapses and reopens without covering the map");
  const clickText = async (selector, text) => {
    const found = await page.$$(selector);
    for (const el of found)
      if ((await el.evaluate((e) => e.textContent)).trim().includes(text)) {
        await el.click();
        if (selector.includes("menuitem"))
          await page.waitForFunction(
            () => !document.querySelector('[role="menu"]'),
          );
        return;
      }
    throw new Error(`Missing ${selector}: ${text}`);
  };
  await page.keyboard.press("/");
  assert.equal(
    await page.$eval(
      'input[aria-label="Search roles, companies or keywords"]',
      (e) => document.activeElement === e,
    ),
    true,
  );
  await page.type(
    'input[aria-label="Search roles, companies or keywords"]',
    "monzo frontend",
  );
  await page.waitForFunction(
    () => document.querySelectorAll(".company-card").length === 1,
  );
  assert.equal(
    await page.$eval(".company-card h2", (e) => e.textContent),
    "Monzo",
  );
  await page.click('button[aria-label="Clear search"]');
  await page.waitForFunction(
    () => document.querySelectorAll(".company-card").length === 12,
  );
  checks.push("Keyboard shortcut and combined company / role search");
  await page.click(".company-card .MuiIconButton-root");
  await page.waitForFunction(
    () => JSON.parse(localStorage.getItem("ezjobs.saved") || "[]").length === 1,
  );
  await page.reload({ waitUntil: "networkidle2" });
  await page.click('button[aria-label="Saved jobs"]');
  await page.waitForFunction(
    () => document.querySelectorAll(".company-card").length === 1,
  );
  await page.click('button[aria-label="Explore map"]');
  await page.waitForFunction(
    () => document.querySelectorAll(".company-card").length === 12,
  );
  checks.push("Saved jobs survive reload and show only the saved role");
  await clickText(".filter-chip", "All roles");
  await clickText('[role="menuitem"]', "Engineering");
  assert.equal(
    await page.$$eval(
      ".featured-role>button:not(.MuiIconButton-root)",
      (buttons) => buttons.every((b) => /Engineer/.test(b.textContent)),
    ),
    true,
  );
  await page.click(".clear-filters");
  await clickText(".filter-chip", "Filters");
  await page.waitForSelector('[role="dialog"]');
  await auditAccessibility("advanced filters");
  assert.equal(
    await page.$eval(
      '[role="combobox"][id="filter-role"]',
      (element) =>
        document.getElementById(
          element.getAttribute("aria-labelledby").split(" ")[0],
        ).textContent,
    ),
    "Role category",
  );
  assert.equal(
    await page.$eval(
      '[role="combobox"][id="filter-workplace"]',
      (element) =>
        document.getElementById(
          element.getAttribute("aria-labelledby").split(" ")[0],
        ).textContent,
    ),
    "Workplace",
  );
  await page.screenshot({ path: `${out}/filters-1440.png` });
  await page.click('input[type="checkbox"]');
  await clickText('[role="dialog"] button', "Show opportunities");
  await page.waitForFunction(() => !document.querySelector('[role="dialog"]'));
  assert.ok(await page.$(".filter-number"));
  await page.click(".clear-filters");
  checks.push("Quick filters and advanced filter apply / clear");
  await page.click('button[aria-label="Explore Monzo"]');
  await page.waitForSelector(".company-detail");
  await new Promise((resolve) => setTimeout(resolve, 300));
  await auditAccessibility("company detail");
  await page.screenshot({ path: `${out}/company-detail-1440.png` });
  await page.click(".job-title");
  await page.waitForSelector('[role="dialog"]');
  assert.ok(
    (await page.$eval('[role="dialog"]', (el) => el.textContent)).includes(
      "fictional",
    ),
  );
  await auditAccessibility("job preview");
  await page.screenshot({ path: `${out}/job-preview-1440.png` });
  await page.click('button[aria-label="Close job preview"]');
  await page.waitForFunction(() => !document.querySelector('[role="dialog"]'));
  await page.click('button[aria-label="Close company details"]');
  checks.push("Company details, job preview and fictional-data disclosure");
  for (const city of [
    "San Francisco",
    "New York",
    "Berlin",
    "Bengaluru",
    "London",
  ]) {
    await page.click(".location-select");
    await clickText('[role="menuitem"]', city);
    await page.waitForFunction(
      (name) =>
        document
          .querySelector(".map-location-badge strong")
          .textContent.includes(name),
      {},
      city,
    );
    const count = await page.$$eval(".company-card", (cards) => cards.length);
    assert.equal(count, city === "London" ? 12 : 6);
  }
  checks.push("All five city catalogues and map locations switch correctly");
  const before = await page.$eval(".company-pin", (el) => el.style.left);
  await page.click('button[aria-label="Zoom in"]');
  await page.waitForFunction(
    (old) => document.querySelector(".company-pin").style.left !== old,
    {},
    before,
  );
  await page.click('button[aria-label="Reset to city"]');
  await page.click('button[aria-label="Map layers"]');
  await clickText('[role="menuitem"]', "Satellite");
  assert.ok(await page.$(".tile-layer.satellite"));
  await page.click('button[aria-label="Map layers"]');
  await clickText('[role="menuitem"]', "Light map");
  await page.focus(".map-canvas");
  await page.keyboard.press("ArrowRight");
  await page.waitForSelector(".search-area.visible");
  await page.click(".search-area.visible");
  await page.click('button[aria-label="Reset to city"]');
  checks.push("Zoom, keyboard pan, layers, search this area and reset");
  await auditAccessibility("discovery");
  await page.click('button[aria-label="About this prototype"]');
  await page.waitForSelector('[role="dialog"]');
  await auditAccessibility("about");
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => !document.querySelector('[role="dialog"]'));
  for (const width of [1024, 1280, 1440]) {
    await page.setViewport({ width, height: 900 });
    await new Promise((resolve) => setTimeout(resolve, 400));
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
      false,
      `No page overflow at ${width}px`,
    );
    await page.screenshot({ path: `${out}/explore-${width}.png` });
  }
  checks.push("Desktop layouts fit 1024, 1280 and 1440 widths");
  await page.setViewport({ width: 390, height: 844 });
  await page.reload({ waitUntil: "networkidle2" });
  await auditAccessibility("phone company list");
  await page.screenshot({ path: `${out}/explore-mobile.png` });
  await page.click('button[aria-label="Explore Monzo"]');
  await page.waitForSelector(".show-mobile-map .company-detail");
  await new Promise((resolve) => setTimeout(resolve, 300));
  await auditAccessibility("phone company detail");
  await page.screenshot({ path: `${out}/company-detail-mobile.png` });
  assert.equal(
    await page.$eval(".app-header", (e) => e.getBoundingClientRect().top),
    16,
  );
  await page.click('button[aria-label="Close company details"]');
  await auditAccessibility("phone map");
  await page.screenshot({ path: `${out}/map-mobile.png` });
  await page.click(".mobile-view-toggle");
  await page.waitForFunction(
    () =>
      getComputedStyle(document.querySelector(".results-panel")).opacity ===
      "1",
  );
  assert.equal(
    await page.$eval(
      ".results-panel",
      (e) =>
        getComputedStyle(e).opacity === "1" &&
        getComputedStyle(e).pointerEvents !== "none",
    ),
    true,
  );
  checks.push("Phone list / map toggle and company selection");
  await fs.writeFile(
    `${out}/accessibility.json`,
    JSON.stringify(accessibility, null, 2),
  );
  const violations = accessibility.flatMap(({ state, violations }) =>
    violations.map((violation) => ({ state, ...violation })),
  );
  const cdp = await page.createCDPSession();
  await cdp.send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-transparency", value: "reduce" }],
  });
  assert.equal(
    await page.$eval(
      ".search-toolbar",
      (element) => getComputedStyle(element).backdropFilter,
    ),
    "none",
    "Reduced transparency removes glass blur",
  );
  assert.equal(
    await page.$eval(
      ".mobile-view-toggle",
      (element) => getComputedStyle(element).color,
    ),
    "rgb(255, 255, 255)",
    "The reduced-transparency map toggle keeps readable text",
  );
  await cdp.send("Emulation.setEmulatedMedia", { features: [] });
  checks.push("Reduced-transparency preference uses solid controls");
  assert.deepEqual(errors, [], "No browser runtime errors");
  assert.deepEqual(
    violations,
    [],
    "No automated WCAG A/AA violations in discovery, company detail or dialogs",
  );
  console.log(
    JSON.stringify(
      {
        url,
        checks,
        accessibilityStates: accessibility.map((result) => result.state),
        accessibilityViolations: violations.length,
        browserErrors: errors,
      },
      null,
      2,
    ),
  );
} catch (error) {
  console.error({ checksCompleted: checks });
  const page = (await browser.pages()).at(-1);
  if (page) await page.screenshot({ path: `${out}/failure.png` });
  throw error;
} finally {
  await browser.close();
}
