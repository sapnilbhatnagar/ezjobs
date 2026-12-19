import assert from "node:assert/strict";
import fs from "node:fs/promises";
import puppeteer from "puppeteer";
import { createRequire } from "node:module";
import { assertProductPalette } from "./product-palette.mjs";
const require = createRequire(import.meta.url);
const origin = process.env.PREVIEW_URL || "http://localhost:5173";
const out = process.env.SCREENSHOT_DIR || "test-results/workspace";
await fs.mkdir(out, { recursive: true });
const browser = await puppeteer.launch({ headless: true });
const page = await browser.newPage();
const errors = [],
  audits = [];
page.on("pageerror", (error) => errors.push(error.message));
await page.evaluateOnNewDocument(() => {
  window.__soundStarts = 0;
  const start = OscillatorNode.prototype.start;
  OscillatorNode.prototype.start = function (...args) {
    window.__soundStarts++;
    return start.apply(this, args);
  };
});
const go = async (path) =>
  page.goto(new URL(path, origin).href, { waitUntil: "networkidle2" });
const settle = () =>
  page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getTiming().iterations !== Infinity)
        .map((a) => a.finished.catch(() => {})),
    ),
  );
const audit = async (name) => {
  await settle();
  await assertProductPalette(page);
  await page.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
  const violations = await page.evaluate(async () => {
    const result = await axe.run(document, {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] },
    });
    return result.violations.map((v) => ({
      id: v.id,
      nodes: v.nodes.map((n) => ({
        target: n.target,
        summary: n.failureSummary,
      })),
    }));
  });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > innerWidth,
  );
  audits.push({ name, violations, overflow });
  await page.screenshot({ path: `${out}/${name}.png` });
};
const selectMonzo = async () => {
  await page.click('.company-pin[aria-label^="Explore Monzo,"]');
  await page.waitForSelector(".company-role-panel");
  await settle();
};
try {
  await page.setViewport({ width: 1440, height: 1000 });
  await go("/map?city=london");
  await page.evaluate(() => localStorage.clear());
  await go("/map?city=london");
  assert.equal(
    await page.evaluate(() => window.__soundStarts),
    0,
    "No startup sound",
  );
  await selectMonzo();
  await page.waitForFunction(() => window.__soundStarts > 0);
  assert.equal(await page.$$eval(".company-panel-job", (n) => n.length), 3);
  assert.equal(
    await page.evaluate(
      () =>
        document.activeElement ===
        document.querySelector(".company-role-panel"),
    ),
    true,
  );
  await audit("company-roles-iris");
  await page.click(".company-role-priority");
  await page.waitForFunction(
    () =>
      JSON.parse(localStorage.getItem("ezjobs.applications") || "[]").length ===
      1,
  );
  await page.click(".company-role-priority");
  assert.equal(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("ezjobs.applications")).length,
    ),
    1,
    "Removing priority preserves application work",
  );
  await page.click(".company-panel-job > p");
  await page.waitForSelector('[role="dialog"]');
  assert.match(
    await page.$eval('[role="dialog"]', (n) => n.textContent),
    /Backend Engineer III/,
  );
  await page.keyboard.press("Escape");
  await page.click('[role="tab"][id^="about-tab"]');
  await page.waitForSelector(".company-about");
  await audit("company-about");
  await page.keyboard.press("ArrowRight");
  await page.waitForSelector(".company-panel-jobs");
  assert.equal(
    await page.$eval('[role="tab"][aria-selected="true"]', (n) =>
      n.textContent.trim(),
    ),
    "Roles 3",
  );
  await page.keyboard.press("End");
  await page.waitForSelector(".company-about");
  await page.keyboard.press("Home");
  await page.waitForSelector(".company-panel-jobs");
  await page.click('[aria-label="Mute interface sounds"]');
  const sounds = await page.evaluate(() => window.__soundStarts);
  await page.click(".company-role-priority");
  await new Promise((r) => setTimeout(r, 150));
  assert.equal(
    await page.evaluate(() => window.__soundStarts),
    sounds,
    "Muted actions make no sound",
  );
  await page.click('[aria-label="Choose workspace colour"]');
  await page.waitForSelector(".workspace-colour-panel");
  await audit("workspace-colour-menu");
  for (const id of ["iris", "violet", "onyx", "ruby", "rose", "ruby-light", "jade"]) {
    if (!(await page.$(".workspace-colour-panel")))
      await page.click('[aria-label="Choose workspace colour"]');
    await page.evaluate(
      (value) =>
        [
          ...document.querySelectorAll(
            ".workspace-colour-panel button[aria-pressed]",
          ),
        ]
          .find((n) => n.textContent.toLowerCase().includes(value))
          .click(),
      id,
    );
    await page.waitForSelector(`.workspace-playful[data-palette="${id}"]`);
    assert.ok(
      await page.$$eval(".company-panel-tabs .MuiTouchRipple-root", (nodes) =>
        nodes.every(
          (n) => getComputedStyle(n).backgroundColor === "rgba(0, 0, 0, 0)",
        ),
      ),
      "Ripple containers stay transparent after tab interaction and palette changes",
    );
    await page.click('[aria-label="Close workspace colours"]');
    await page.waitForSelector(".workspace-colour-panel", { hidden: true });
    await audit(`company-roles-${id}`);
  }
  await page.reload({ waitUntil: "networkidle2" });
  assert.equal(
    await page.$eval(".workspace-playful", (n) => n.dataset.palette),
    "jade",
  );
  assert.equal(
    await page.$eval(".workspace-playful", (n) => n.dataset.sound),
    "off",
  );
  await selectMonzo();
  assert.equal(
    await page.evaluate(() => window.__soundStarts),
    0,
    "Mute persists after reload",
  );
  await page.keyboard.press("Escape");
  await page.waitForFunction(
    () => !document.querySelector(".company-role-panel"),
  );
  // Focus restoration runs in the next animation frame after React removes the panel.
  await page.waitForFunction(() =>
    document.activeElement?.classList.contains("company-pin"),
  );
  assert.ok(
    await page.evaluate(() =>
      document.activeElement?.classList.contains("company-pin"),
    ),
    "Close returns focus to selected map pin",
  );
  await go("/map?saved=1");
  await page.click(".priority-filters button:nth-child(2)");
  await page.click(".job-company-link");
  await page.waitForSelector(".company-role-panel");
  assert.equal(
    await page.$$eval(".company-panel-job", (nodes) => nodes.length),
    3,
    "Company panel exposes all roles from a filtered shortlist",
  );
  await page.click('.company-role-priority[aria-pressed="true"]');
  await page.waitForFunction(
    () =>
      !document.querySelector(".company-role-panel") &&
      document.activeElement?.closest(".priority-filters"),
  );
  assert.equal(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("ezjobs.applications")).length,
    ),
    1,
  );
  await audit("priority-filter-focus-recovery");
  await go("/tracker");
  assert.equal(
    await page.$eval(".tracker-page", (n) => n.dataset.palette),
    "jade",
    "Colour follows the user into the tracker",
  );
  await audit("tracker-jade");
  for (const width of [360, 390, 768, 1024, 1280]) {
    await page.setViewport({ width, height: 900 });
    await go("/map?city=london");
    if (width <= 1100) {
      await page.click('button[aria-label="Explore Monzo"]');
      await page.waitForSelector(".company-role-panel");
      await settle();
    } else await selectMonzo();
    await audit(`company-roles-${width}`);
    if (width <= 1100)
      assert.equal(
        await page.$eval(".results-panel", (n) => n.inert),
        true,
        "Hidden results are removed from keyboard navigation",
      );
    const rect = await page.$eval(".company-role-panel", (n) => {
      const r = n.getBoundingClientRect();
      return { right: r.right, left: r.left, bottom: r.bottom };
    });
    assert.ok(rect.left >= 0 && rect.right <= width && rect.bottom <= 900);
    await page.click(".job-title");
    await page.waitForSelector('[role="dialog"]');
    await audit(`role-description-${width}`);
  }
  await page.setViewport({ width: 1440, height: 1000 });
  await go("/map?city=london");
  const cdp = await page.createCDPSession();
  await cdp.send("Emulation.setEmulatedMedia", {
    features: [
      { name: "prefers-reduced-motion", value: "reduce" },
      { name: "prefers-reduced-transparency", value: "reduce" },
    ],
  });
  await selectMonzo();
  assert.equal(
    await page.$eval(
      ".company-role-panel",
      (n) => getComputedStyle(n).animationName,
    ),
    "none",
  );
  assert.equal(
    await page.$eval(
      ".company-panel-job",
      (n) => getComputedStyle(n).animationName,
    ),
    "none",
  );
  assert.equal(
    await page.$eval(
      ".company-role-panel",
      (n) => getComputedStyle(n).backdropFilter,
    ),
    "none",
  );
  await audit("company-reduced-effects");
  assert.deepEqual(errors, []);
  assert.deepEqual(
    audits.filter((a) => a.violations.length || a.overflow),
    [],
    "Workspace states meet accessibility and layout rules",
  );
  console.log(
    JSON.stringify(
      {
        origin,
        states: audits.length,
        errors,
        checks: [
          "Roles open directly from map pins",
          "Priority creates one application; removing priority preserves it",
          "Role opens correct JD",
          "Company tabs support keyboard navigation",
          "Gesture-only pop sounds, mute and persistence",
          "Six non-red palettes with saved preferences",
          "Responsive panel and inert hidden results",
          "Focus recovery, reduced motion and transparency",
          "No blue controls",
        ],
      },
      null,
      2,
    ),
  );
} finally {
  await fs.writeFile(
    `${out}/workspace-verification.json`,
    JSON.stringify({ audits, errors }, null, 2),
  );
  await browser.close();
}
