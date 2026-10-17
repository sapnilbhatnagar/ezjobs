import assert from "node:assert/strict";
import { assertProductPalette } from "./product-palette.mjs";
import fs from "node:fs/promises";
import { createRequire } from "node:module";
import puppeteer from "puppeteer";
const require = createRequire(import.meta.url),
  url = new URL("/map", process.env.PREVIEW_URL || "http://localhost:5173")
    .href,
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
            .filter(
              (animation) =>
                animation.effect?.getTiming().iterations !== Infinity,
            )
            .map((animation) => animation.finished.catch(() => {})),
        ),
    );
  const audit = async (state) => {
    await settle();
    await designRules();
    await assertProductPalette(page);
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
  assert.equal(
    await page.$eval(
      ".company-pin",
      (node) => getComputedStyle(node).animationName,
    ),
    "pin-arrive",
  );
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
    "monzo backend",
  );
  await waitCount(".company-card", 1);
  await page.waitForFunction(
    () => new URLSearchParams(location.search).get("q") === "monzo backend",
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
  assert.equal(
    await page.$eval(
      ".MuiDialog-paper",
      (node) => getComputedStyle(node).animationName,
    ),
    "role-popout",
  );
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

  await page.click(".priority-control");
  await clickText('[role="menuitem"]', "Top pick");
  await page.waitForFunction(() =>
    Object.values(
      JSON.parse(localStorage.getItem("ezjobs.priorities") || "{}"),
    ).includes("top"),
  );
  await page.reload({ waitUntil: "networkidle2" });
  await waitCount(".job-result", 1);
  assert.match(
    await page.$eval(".priority-control", (node) => node.textContent),
    /Top pick/,
  );
  assert.ok(await count(".company-pin.has-top-pick"));
  await clickText(".priority-filters button", "Top pick");
  await page.click(".priority-control");
  await clickText('[role="menuitem"]', "Later");
  await waitCount(".job-result", 0);
  await page.waitForFunction(() =>
    document.activeElement?.closest(".priority-filters"),
  );
  await clickText(".empty-state button", "Show all priorities");
  await waitCount(".job-result", 1);
  await page.click(".priority-control");
  await clickText('[role="menuitem"]', "Top pick");
  await clickText(".priority-filters button", "Later");
  await waitCount(".job-result", 0);
  await clickText(".empty-state button", "Show all priorities");
  await waitCount(".job-result", 1);
  await audit("prioritised shortlist");
  await page.screenshot({ path: `${out}/shortlist-1440.png` });
  await page.click(".handoff-button");
  await page.waitForSelector(".handoff-link input");
  await audit("shortlist transfer");
  const handoffLink = await page.$eval(
    ".handoff-link input",
    (node) => node.value,
  );
  assert.ok(new URL(handoffLink).hash.includes("shortlist="));
  assert.equal(new URL(handoffLink).search, "");
  await clickText('[role="dialog"] button', "Copy shortlist link");
  await page.waitForFunction(() =>
    /Link copied|Select and copy/.test(
      document.querySelector(".copy-status").textContent,
    ),
  );
  await page.screenshot({ path: `${out}/handoff-1440.png` });
  await page.evaluate(() => localStorage.clear());
  await page.goto(handoffLink, { waitUntil: "networkidle2" });
  await page.waitForSelector(".import-role-list");
  assert.equal(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("ezjobs.saved") || "[]").length,
    ),
    0,
    "Shared snapshots never import silently",
  );
  await audit("shortlist import confirmation");
  await clickText('[role="dialog"] button', "Add roles to shortlist");
  await savedCount(1);
  await page.waitForFunction(() => !document.querySelector('[role="dialog"]'));
  await waitCount(".job-result", 1);
  assert.match(
    await page.$eval(".priority-control", (node) => node.textContent),
    /Top pick/,
  );
  assert.equal(await page.evaluate(() => location.hash), "");
  checks.push(
    "Priority persistence, priority filters, map badges and explicit snapshot handoff/import",
  );

  await page.click('button[aria-label="Explore map"]');
  await waitCount(".company-card", 12);
  checks.push("Save undo and durable individual shortlist");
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
    /Source snapshot/,
  );
  await page.screenshot({ path: `${out}/job-preview-1440.png` });
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => !document.querySelector('[role="dialog"]'));
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => !document.querySelector(".company-detail"));
  checks.push("Inspector focus, role disclosure and Escape dismissal");
  await page.click(".location-select");
  assert.equal(
    await page.$$eval(
      '[role="menuitem"][aria-disabled="true"]',
      (nodes) => nodes.length,
    ),
    4,
  );
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => !document.querySelector('[role="menu"]'));
  checks.push("London launches first; later cities are visibly unavailable");
  const before = await page.$$eval(".company-pin", (nodes) =>
    nodes.map((node) => node.style.left).join(","),
  );
  await page.click('button[aria-label="Zoom in"]');
  await page.waitForFunction(
    (before) =>
      [...document.querySelectorAll(".company-pin")]
        .map((node) => node.style.left)
        .join(",") !== before,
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

    assert.equal(
      await page.evaluate(() => {
        const nav = document
          .querySelector(".map-workspace-nav")
          .getBoundingClientRect();
        const filters = document
          .querySelector(".filter-options")
          .getBoundingClientRect();
        return (
          nav.right <= filters.left ||
          nav.bottom <= filters.top ||
          filters.bottom <= nav.top
        );
      }),
      true,
      "Product navigation never overlaps map filters",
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
  await page.click('button[aria-label="Browse jobs on phone"]');
  await page.waitForFunction(
    () =>
      getComputedStyle(document.querySelector(".results-panel")).opacity ===
      "1",
  );
  checks.push("Phone roles, inspector and map/list navigation");
  await page.click(".job-result-main");
  await page.waitForSelector('[role="dialog"]');
  assert.equal(
    await page.$eval(
      ".employer-apply-action",
      (node) => getComputedStyle(node).display,
    ),
    "none",
  );
  await clickText(".preview-priorities button", "Top pick");
  await page.click(".phone-handoff-action");
  await page.waitForSelector(".handoff-link input");
  await audit("phone companion handoff");
  await page.screenshot({ path: `${out}/handoff-mobile.png` });
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => !document.querySelector(".transfer-dialog"));
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => !document.querySelector('[role="dialog"]'));
  await page.keyboard.press("Escape");
  await page.click('button[aria-label="Open shortlist on phone"]');
  await waitCount(".job-result", 1);
  await audit("phone priority shortlist");
  assert.equal(
    await page.$eval(
      ".priority-control",
      (node) =>
        node.getBoundingClientRect().bottom <=
        node.closest(".company-list").getBoundingClientRect().bottom,
    ),
    true,
    "The first saved role's priority control is visible on phone",
  );
  await page.screenshot({ path: `${out}/shortlist-mobile.png` });
  checks.push(
    "Phone companion prioritises roles and hands research off to the web",
  );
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
      '.mobile-nav button[aria-pressed="true"]',
      (node) => getComputedStyle(node).color,
    ),
    "rgb(255, 255, 255)",
  );
  await cdp.send("Emulation.setEmulatedMedia", { features: [] });
  checks.push("Reduced transparency retains readable controls");
  await cdp.send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-motion", value: "reduce" }],
  });
  assert.equal(
    await page.$eval(
      ".company-pin",
      (node) => getComputedStyle(node).animationName,
    ),
    "none",
  );
  await page.click(".handoff-button");
  await page.waitForSelector('[role="dialog"]');
  assert.equal(
    await page.$eval(
      ".MuiDialog-paper",
      (node) => getComputedStyle(node).animationName,
    ),
    "none",
  );
  await cdp.send("Emulation.setEmulatedMedia", { features: [] });
  checks.push("Reduced motion disables pin and popout animations");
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
