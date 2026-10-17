import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { createRequire } from "node:module";
import puppeteer from "puppeteer";
const require = createRequire(import.meta.url),
  url = process.env.PREVIEW_URL || "http://localhost:5173",
  out = process.env.SCREENSHOT_DIR || "test-results";
await fs.mkdir(out, { recursive: true });
const browser = await puppeteer.launch({ headless: true });
const errors = [],
  checks = [],
  accessibility = [];
try {
  const page = await browser.newPage();
  page.on("pageerror", (error) => errors.push(error.message));
  const designRules = async () => {
    const bad = await page.evaluate(() => {
      const pattern = new RegExp(
        `[${String.fromCodePoint(0x2014, 0x2705, 0x2713, 0x2714, 0x2611)}${String.fromCodePoint(0x2190)}-${String.fromCodePoint(0x21ff)}]`,
        "u",
      );
      return {
        glyph: document.body.innerText.match(pattern)?.[0] || null,
        icons: [...document.querySelectorAll("svg")]
          .map(
            (icon) =>
              `${icon.getAttribute("class")} ${icon.getAttribute("data-testid")}`,
          )
          .filter((name) =>
            /arrow|chevron|check|navigation|rotate|undo|redo|external-link/i.test(
              name,
            ),
          ),
      };
    });
    assert.deepEqual(
      bad,
      { glyph: null, icons: [] },
      "Product contains no forbidden symbols or directional icons",
    );
  };
  const settle = async () =>
    page.evaluate(
      async () =>
        await Promise.all(
          document
            .getAnimations()
            .map((animation) => animation.finished.catch(() => {})),
        ),
    );
  const audit = async (state) => {
    await settle();
    await designRules();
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
  const clickText = async (selector, text) => {
    await page.waitForSelector(selector);
    await designRules();
    for (const item of await page.$$(selector)) {
      if (
        (await item.evaluate((node) => node.textContent)).trim().includes(text)
      ) {
        await item.click();
        if (selector.includes("menuitem") || selector.includes("option"))
          await page.waitForFunction(
            () => !document.querySelector('[role="menu"],[role="listbox"]'),
          );
        return;
      }
    }
    throw Error(`Missing ${selector}: ${text}`);
  };
  const count = (selector) => page.$$eval(selector, (items) => items.length);
  const waitCount = async (selector, total) =>
    page.waitForFunction(
      (selector, total) => document.querySelectorAll(selector).length === total,
      {},
      selector,
      total,
    );
  const savedCount = (total) =>
    page.waitForFunction(
      (total) =>
        JSON.parse(localStorage.getItem("ezjobs.saved") || "[]").length ===
        total,
      {},
      total,
    );
  await page.setViewport({ width: 1440, height: 1000 });
  await page.goto(url, { waitUntil: "networkidle2" });
  await page.evaluate(() => localStorage.clear());
  await page.goto(url, { waitUntil: "networkidle2" });
  await waitCount(".company-card", 12);
  await page.waitForFunction(
    () =>
      [...document.querySelectorAll(".map-tile")].every(
        (tile) => tile.complete && tile.naturalWidth > 0,
      ),
    { timeout: 20000 },
  );
  assert.equal(
    await page.$eval(".map-panel", (node) => {
      const r = node.getBoundingClientRect();
      return r.width === innerWidth && r.height === innerHeight;
    }),
    true,
  );
  assert.ok(
    await page.$eval(".search-toolbar", (node) =>
      getComputedStyle(node).backdropFilter.includes("blur"),
    ),
  );
  await designRules();
  checks.push("Full-screen map, actual glass material and symbol rules");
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
  checks.push("Collapsible results preserve the map");
  await page.keyboard.press("/");
  assert.equal(
    await page.$eval(
      'input[aria-label="Search roles, companies or keywords"]',
      (node) => document.activeElement === node,
    ),
    true,
  );
  await page.type(
    'input[aria-label="Search roles, companies or keywords"]',
    "monzo frontend",
  );
  await waitCount(".company-card", 1);
  await page.waitForFunction(
    () => new URLSearchParams(location.search).get("q") === "monzo frontend",
  );
  await page.reload({ waitUntil: "networkidle2" });
  await waitCount(".company-card", 1);
  assert.equal(
    await page.$eval(".company-card h2", (node) => node.textContent),
    "Monzo",
  );
  await page.click('button[aria-label="Clear search"]');
  await waitCount(".company-card", 12);
  checks.push("Keyboard search and query context survive refresh");
  await page.click(".results-mode button:nth-child(2)");
  await waitCount(".job-result", 54);
  const employers = await page.$$eval(".job-company-link strong", (nodes) =>
    nodes.slice(0, 3).map((node) => node.textContent),
  );
  assert.equal(new Set(employers).size, 3);
  await audit("individual jobs");
  await page.screenshot({ path: `${out}/jobs-1440.png` });
  await page.click('[role="combobox"][aria-label="Sort results"]');
  await clickText('[role="option"]', "Highest salary");
  assert.match(
    await page.$eval(".job-result-meta strong", (node) => node.textContent),
    /140/,
  );
  await page.reload({ waitUntil: "networkidle2" });
  await waitCount(".job-result", 54);
  assert.match(
    await page.$eval(".job-result-meta strong", (node) => node.textContent),
    /140/,
  );
  await page.click('[role="combobox"][aria-label="Sort results"]');
  await clickText('[role="option"]', "Discovery order");
  await page.click(".job-result-main");
  await page.waitForSelector('[role="dialog"]');
  await audit("direct role preview");
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => !document.querySelector('[role="dialog"]'));
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => !document.querySelector(".company-detail"));
  assert.equal(
    await page.evaluate(() =>
      document.activeElement.classList.contains("job-result-main"),
    ),
    true,
  );
  await page.click(".results-mode button:first-child");
  await waitCount(".company-card", 12);
  checks.push(
    "Direct roles, varied employers, salary sorting, URL view persistence and focus return",
  );
  await page.click(".company-card .MuiIconButton-root");
  await savedCount(1);
  await clickText(".MuiSnackbarContent-root button", "Undo");
  await savedCount(0);
  await page.click(".company-card .MuiIconButton-root");
  await savedCount(1);
  await page.reload({ waitUntil: "networkidle2" });
  await page.click('button[aria-label="Saved jobs"]');
  await waitCount(".job-result", 1);
  assert.equal(await count(".company-card"), 0);
  await page.reload({ waitUntil: "networkidle2" });
  await waitCount(".job-result", 1);
  await audit("saved individual roles");
  await page.click(".job-result .MuiIconButton-root");
  await savedCount(0);
  await page.waitForFunction(
    () => document.activeElement?.textContent === "Undo",
  );
  await clickText(".MuiSnackbarContent-root button", "Undo");
  await savedCount(1);
  await waitCount(".job-result", 1);
  await page.waitForFunction(() =>
    document.activeElement?.closest(".job-result"),
  );

  await page.click(".location-select");
  await clickText('[role="menuitem"]', "San Francisco");
  await waitCount(".job-result", 0);
  await clickText(".empty-state button", "View saved in London");
  await waitCount(".job-result", 1);
  await page.click('button[aria-label="Explore map"]');
  await waitCount(".company-card", 12);
  checks.push(
    "Save undo, durable individual shortlist and recovery across cities",
  );
  await clickText(".filter-chip", "All roles");
  await clickText('[role="menuitem"]', "Engineering");
  assert.equal(
    await page.$$eval(
      ".featured-role>button:not(.MuiIconButton-root)",
      (nodes) => nodes.every((node) => /Engineer/.test(node.textContent)),
    ),
    true,
  );
  await page.click('button[aria-label="Remove Engineering filter"]');
  await waitCount(".company-card", 12);
  await clickText(".filter-chip", "Filters");
  await page.waitForSelector('[role="dialog"]');
  await audit("advanced filters");
  assert.equal(
    await page.$eval(
      "#filter-role",
      (node) =>
        document.getElementById(
          node.getAttribute("aria-labelledby").split(" ")[0],
        ).textContent,
    ),
    "Role category",
  );
  await page.screenshot({ path: `${out}/filters-1440.png` });
  await page.click('input[type="checkbox"]');
  await clickText('[role="dialog"] button', "Show opportunities");
  await page.waitForFunction(() => !document.querySelector('[role="dialog"]'));
  await page.click('button[aria-label="Remove Senior roles filter"]');
  await waitCount(".company-card", 12);
  checks.push("Visible removable filters and labelled advanced controls");
  await page.click('button[aria-label="Explore Monzo"]');
  await page.waitForSelector(".company-detail");
  await settle();
  assert.equal(
    await page.evaluate(
      () =>
        document.activeElement === document.querySelector(".company-detail"),
    ),
    true,
  );
  await audit("company inspector");
  await page.screenshot({ path: `${out}/company-detail-1440.png` });
  await page.click(".job-title");
  await page.waitForSelector('[role="dialog"]');
  await audit("inspector role preview");
  assert.match(
    await page.$eval('[role="dialog"]', (node) => node.textContent),
    /fictional/,
  );
  await page.screenshot({ path: `${out}/job-preview-1440.png` });
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => !document.querySelector('[role="dialog"]'));
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => !document.querySelector(".company-detail"));
  checks.push("Inspector focus, role disclosure and Escape dismissal");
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
      (city) =>
        document
          .querySelector(".map-location-badge strong")
          .textContent.includes(city),
      {},
      city,
    );
    assert.equal(await count(".company-card"), city === "London" ? 12 : 6);
  }
  checks.push("All five city catalogues remain navigable");
  const before = await page.$eval(".company-pin", (node) => node.style.left);
  await page.click('button[aria-label="Zoom in"]');
  await page.waitForFunction(
    (before) => document.querySelector(".company-pin").style.left !== before,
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
  await page.waitForSelector('button[aria-label="Search the whole city"]');
  await page.click('button[aria-label="Search the whole city"]');
  await page.click('button[aria-label="Reset to city"]');
  checks.push("Map layers, keyboard pan and explicit map-area scope");
  await audit("discovery");
  await page.click('button[aria-label="About this prototype"]');
  await page.waitForSelector('[role="dialog"]');
  await audit("about");
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => !document.querySelector('[role="dialog"]'));
  await page.mouse.move(10, 990);
  for (const width of [1024, 1280, 1440]) {
    await page.setViewport({ width, height: 900 });
    await settle();
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
      false,
    );
    await page.screenshot({ path: `${out}/explore-${width}.png` });
  }
  checks.push("Desktop layouts fit 1024, 1280 and 1440 widths");
  await page.setViewport({ width: 390, height: 844 });
  await page.goto(url, { waitUntil: "networkidle2" });
  await audit("phone companies");
  await page.screenshot({ path: `${out}/explore-mobile.png` });
  await page.click(".results-mode button:nth-child(2)");
  await waitCount(".job-result", 54);
  await audit("phone jobs");
  await page.screenshot({ path: `${out}/jobs-mobile.png` });
  await page.click(".job-company-link");
  await page.waitForSelector(".show-mobile-map .company-detail");
  await settle();
  await audit("phone inspector");
  await page.screenshot({ path: `${out}/company-detail-mobile.png` });
  assert.equal(
    await page.$eval(".app-header", (node) => node.getBoundingClientRect().top),
    16,
  );
  await page.click('button[aria-label="Close company details"]');
  await audit("phone map");
  await page.screenshot({ path: `${out}/map-mobile.png` });
  await page.click(".mobile-view-toggle");
  await page.waitForFunction(
    () =>
      getComputedStyle(document.querySelector(".results-panel")).opacity ===
      "1",
  );
  checks.push("Phone roles, inspector and map/list navigation");
  const cdp = await page.createCDPSession();
  await cdp.send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-transparency", value: "reduce" }],
  });
  assert.equal(
    await page.$eval(
      ".search-toolbar",
      (node) => getComputedStyle(node).backdropFilter,
    ),
    "none",
  );
  assert.equal(
    await page.$eval(
      ".mobile-view-toggle",
      (node) => getComputedStyle(node).color,
    ),
    "rgb(255, 255, 255)",
  );
  await cdp.send("Emulation.setEmulatedMedia", { features: [] });
  checks.push("Reduced transparency retains readable controls");
  await fs.writeFile(
    `${out}/accessibility.json`,
    JSON.stringify(accessibility, null, 2),
  );
  const violations = accessibility.flatMap(({ state, violations }) =>
    violations.map((item) => ({ state, ...item })),
  );
  assert.deepEqual(errors, [], "No browser runtime errors");
  assert.deepEqual(violations, [], "No automated WCAG A/AA violations");
  console.log(
    JSON.stringify(
      {
        url,
        checks,
        accessibilityStates: accessibility.map((item) => item.state),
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
