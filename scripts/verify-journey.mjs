import assert from "node:assert/strict";
import { assertProductPalette } from "./product-palette.mjs";
import fs from "node:fs/promises";
import { createRequire } from "node:module";
import puppeteer from "puppeteer";
const require = createRequire(import.meta.url);
const origin = process.env.PREVIEW_URL || "http://localhost:5173";
const out = process.env.SCREENSHOT_DIR || "test-results";
await fs.mkdir(out, { recursive: true });
const browser = await puppeteer.launch({ headless: true });
const errors = [],
  audits = [],
  checks = [];
const page = await browser.newPage();
page.on("pageerror", (e) => errors.push(e.message));
const go = async (path) => {
  await page.goto(new URL(path, origin).href, { waitUntil: "networkidle2" });
};
const clickText = async (selector, text) => {
  for (const node of await page.$$(selector)) {
    if ((await node.evaluate((n) => n.textContent)).trim() === text) {
      await node.click();
      return;
    }
  }
  throw Error(`Missing ${selector}: ${text}`);
};
const audit = async (state) => {
  if (state.startsWith("landing")) {
    await page.evaluate(async () => {
      for (const section of document.querySelectorAll(".landing-section")) {
        section.scrollIntoView({ block: "center", behavior: "instant" });
        await new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        );
      }
      window.scrollTo({ top: 0, behavior: "instant" });
    });
  }

  await page.evaluate(
    async () =>
      await Promise.all(
        document
          .getAnimations()
          .filter(
            (animation) =>
              animation.effect?.getTiming().iterations !== Infinity,
          )
          .map((a) => a.finished.catch(() => {})),
      ),
  );
  await assertProductPalette(page);
  await page.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
  const report = await page.evaluate(async () => {
    const result = await axe.run(document, {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] },
    });
    const forbidden = new RegExp(
      `[${String.fromCodePoint(0x2014, 0x2705, 0x2713, 0x2714, 0x2611)}${String.fromCodePoint(0x2190)}-${String.fromCodePoint(0x21ff)}]`,
      "u",
    );
    return {
      violations: result.violations.map((v) => ({
        id: v.id,
        nodes: v.nodes.map((n) => ({
          target: n.target,
          summary: n.failureSummary,
        })),
      })),
      glyph: document.body.innerText.match(forbidden)?.[0] || null,
      icons: [...document.querySelectorAll("svg")]
        .map(
          (n) => `${n.getAttribute("class")} ${n.getAttribute("data-testid")}`,
        )
        .filter((n) =>
          /arrow|chevron|check|navigation|rotate|undo|redo|external-link/i.test(
            n,
          ),
        ),
      overflow: document.documentElement.scrollWidth > innerWidth,
    };
  });
  audits.push({ state, ...report });
  await page.screenshot({
    path: `${out}/${state}.png`,
    fullPage: !state.includes("workspace"),
  });
};
const state = () =>
  page.evaluate(() =>
    JSON.parse(localStorage.getItem("ezjobs.applications") || "[]"),
  );
try {
  await page.setViewport({ width: 1440, height: 1000 });
  await go("/");
  await page.evaluate(() => localStorage.clear());
  await go("/");
  await page.waitForSelector(".landing-page");

  await page.waitForSelector(".atlas-company");
  const initialRole = await page.$eval(".atlas-role h2", (n) => n.textContent);
  await page.waitForFunction(
    (title) => document.querySelector(".atlas-role h2").textContent !== title,
    { timeout: 7000 },
    initialRole,
  );
  await clickText(".atlas-motion-control", "Pause motion");
  assert.equal(
    await page.$eval(
      ".atlas-company",
      (n) => getComputedStyle(n).animationPlayState,
    ),
    "paused",
  );
  await clickText(".atlas-tabs button", "Design");
  await page.waitForFunction(() =>
    document
      .querySelector(".atlas-role h2")
      .textContent.includes("Lead Product Designer"),
  );
  await page.emulateMediaFeatures([
    { name: "prefers-reduced-motion", value: "reduce" },
  ]);
  await page.waitForFunction(
    () => document.querySelector(".atlas-motion-control").disabled,
  );
  assert.equal(
    await page.$eval(
      ".atlas-company",
      (n) => getComputedStyle(n).animationName,
    ),
    "none",
  );
  await page.emulateMediaFeatures([]);
  checks.push(
    "Role popouts rotate, categories select real roles, motion can be paused and reduced-motion disables animation",
  );
  await audit("landing-desktop");
  await clickText(".preview-filter-row button", "Design");
  assert.match(
    await page.$eval(".preview-result strong", (n) => n.textContent),
    /Designer/,
  );
  const designCount = Number(
    (await page.$eval(".preview-results-heading", (n) => n.textContent)).match(
      /\d+/,
    )[0],
  );
  await page.click(".remote-toggle");
  assert.ok(
    Number(
      (
        await page.$eval(".preview-results-heading", (n) => n.textContent)
      ).match(/\d+/)[0],
    ) <= designCount,
  );
  assert.ok(
    await page.$$eval(".preview-result small", (nodes) =>
      nodes.every((n) => n.textContent.includes("Remote")),
    ),
  );
  const filterLink = await page.$eval(".preview-text-link", (n) => n.href);
  assert.equal(new URL(filterLink).searchParams.get("team"), "Design");
  assert.equal(new URL(filterLink).searchParams.get("work"), "Remote");
  await page.type(
    '[aria-label="Search preview roles"]',
    "nothing matches this role",
  );
  assert.ok(await page.$(".preview-empty"));
  await page.$eval('[aria-label="Search preview roles"]', (n) => {
    n.focus();
    n.select();
  });
  await page.keyboard.press("Backspace");
  assert.equal(
    await page.$eval('[aria-label="Search preview roles"]', (n) => n.value),
    "",
  );
  await page.click(".remote-toggle");
  assert.ok(await page.$(".preview-result"));
  await audit("landing-filter-demo");
  await clickText(".role-switcher button", "Design");
  await clickText(".jd-preview-tabs button", "Responsibilities");
  assert.equal(
    await page.$eval(".jd-preview h3", (n) => n.textContent),
    "Lead Product Designer",
  );
  assert.equal(await page.$$eval(".jd-preview-text li", (n) => n.length), 3);
  assert.match(await page.$eval(".jd-preview a", (n) => n.href), /6758088/);
  await audit("landing-description-demo");
  checks.push(
    "Landing filters change results and preserve filters in the map URL; job tabs show role-specific details and the correct employer source",
  );
  // Preview interactions must demonstrate the workflow without creating saved work.
  const storageBeforeDemo = await page.evaluate(() =>
    JSON.stringify({ ...localStorage }),
  );
  await page.locator("#your-tracker").scroll();
  await clickText(".workflow-action", "Try making it a Top pick");
  await page.waitForSelector('.workflow-window[data-step="1"]');
  await audit("landing-priority-demo");
  await clickText(".workflow-action", "See it in the tracker");
  await page.waitForSelector('.workflow-window[data-step="2"]');
  await clickText(".workflow-action", "Try marking as applied");
  await page.waitForSelector('.workflow-job[data-applied="true"]');
  await audit("landing-applied-demo");
  assert.equal(
    await page.evaluate(() => JSON.stringify({ ...localStorage })),
    storageBeforeDemo,
  );
  await clickText(".workflow-action", "Reset the demo");
  await page.waitForSelector('.workflow-job[data-applied="false"]');
  // The atlas freezes when offscreen. Play and pause are also keyboard operable.
  await page.$eval(".atlas-motion-control", (n) => n.click());
  await page.locator(".landing-questions").scroll();
  await page.waitForSelector(".atlas-paused");
  assert.equal(
    await page.$eval(
      ".atlas-company",
      (n) => getComputedStyle(n).animationPlayState,
    ),
    "paused",
  );
  await page.$eval(".atlas-motion-control", (n) => n.focus());
  await page.keyboard.press("Enter");
  assert.equal(
    await page.$eval(".atlas-motion-control", (n) =>
      n.getAttribute("aria-pressed"),
    ),
    "true",
  );
  await page.type("#landing-role-search", "Monzo backend");
  await page.keyboard.press("Enter");
  await page.waitForSelector(".job-result-main");
  assert.equal(new URL(page.url()).searchParams.get("q"), "Monzo backend");
  await go("/");
  checks.push(
    "Landing journey demo moves through priority and application stages without changing user data; map search routes correctly; offscreen pause and keyboard motion controls work",
  );
  assert.ok(await page.$('a[href="/map"]'));
  await go("/login");
  await audit("login-desktop");
  assert.equal(
    await page.$eval(".scene-role-open", (node) => {
      const box = node.getBoundingClientRect();
      return (
        document
          .elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
          ?.closest("a") === node
      );
    }),
    true,
    "The role popout action is never covered by another floating card",
  );

  await page.type('input[type="email"]', "prototype@example.com");
  await page.click('button[type="submit"]');
  await page.waitForSelector('[role="dialog"]');
  assert.match(
    await page.$eval('[role="dialog"]', (n) => n.textContent),
    /No email|no email|not sent|No account|preview/i,
  );
  await audit("login-preview");
  await go("/map?view=jobs&q=monzo%20backend");
  await page.waitForSelector(".job-result-main");
  await page.click(".job-result-main");
  await page.waitForSelector(".job-detail-dialog");
  const portal = await page.$eval(".employer-apply-action", (n) => n.href);
  assert.equal(portal, "https://job-boards.greenhouse.io/monzo/jobs/6635595");
  assert.equal((await state()).length, 0);
  await clickText(".preview-priorities button", "Top pick");
  await page.waitForFunction(
    () =>
      JSON.parse(localStorage.getItem("ezjobs.applications") || "[]").length ===
      1,
  );
  await clickText(".preview-priorities button", "Top pick");
  assert.equal((await state()).length, 1);
  await audit("job-description-desktop");
  await clickText(".jd-actions a", "Open in tracker");
  await page.waitForSelector(".application-plan");
  await page.type(
    '.application-plan input[maxlength="240"]',
    "Tailor CV for the backend team",
  );
  await page.type(
    ".application-plan textarea",
    "Ask about team ownership and on-call support.",
  );
  await page.type(
    '.application-plan input[placeholder="DD/MM/YYYY"]',
    "23/10/2026",
  );
  await page.click(".application-plan h3");
  await page.waitForFunction(() =>
    JSON.parse(
      localStorage.getItem("ezjobs.applications") || "[]",
    )[0]?.notes.includes("ownership"),
  );
  const before = (await state())[0];
  assert.equal(before.followUp, "2026-10-23");
  await page.$eval(".employer-apply-action", (n) =>
    n.addEventListener("click", (e) => e.preventDefault()),
  );
  await page.click(".employer-apply-action");
  assert.equal(
    (await state())[0].stage,
    "Prioritised",
    "Opening employer portal never submits an application",
  );
  await clickText(".application-plan button", "Mark as applied");
  await page.waitForFunction(
    () =>
      JSON.parse(localStorage.getItem("ezjobs.applications") || "[]")[0]
        ?.stage === "Applied",
  );
  assert.ok((await state())[0].appliedAt);
  await audit("application-workspace-desktop");
  await page.reload({ waitUntil: "networkidle2" });
  await page.waitForSelector(".application-plan");
  assert.equal(
    await page.$eval(".application-plan textarea", (n) => n.value),
    before.notes,
  );
  await page.click('[aria-label="Close job details"]');
  await page.waitForFunction(() => !document.querySelector('[role="dialog"]'));
  await audit("tracker-list-desktop");
  await clickText(".tracker-view-buttons button", "Board");
  await audit("tracker-board-desktop");
  await page.click('.tracker-board-card [role="combobox"]');
  await clickText('[role="option"]', "Interview");
  await page.waitForFunction(
    () =>
      JSON.parse(localStorage.getItem("ezjobs.applications") || "[]")[0]
        ?.stage === "Interview",
  );
  await clickText(".tracker-view-buttons button", "List");
  await page.type('input[aria-label="Search tracked roles"]', "no-such-role");
  await page.waitForSelector(".tracker-empty");
  await clickText(".tracker-empty button", "Show all applications");
  await page.waitForSelector(".tracked-role");
  checks.push(
    "Map Top picks create one application; employer links preserve stages; notes, follow-up and explicit application stages persist; list and board share state; filtered empty state resets",
  );
  await go("/tracker?example=1");
  await page.waitForFunction(
    () =>
      JSON.parse(localStorage.getItem("ezjobs.applications") || "[]").length >=
      5,
  );
  assert.equal(
    (await state()).find((r) => r.jobId === before.jobId).notes,
    before.notes,
  );
  await audit("tracker-example-desktop");
  for (const width of [1024, 390]) {
    await page.setViewport({ width, height: width === 390 ? 844 : 900 });
    for (const route of ["/", "/login", "/tracker"]) {
      await go(route);
      await audit(`${route === "/" ? "landing" : route.slice(1)}-${width}`);
    }
  }
  checks.push(
    "Landing, login and tracker fit desktop, tablet and phone; example data never overwrites existing applications",
  );
  await fs.writeFile(
    `${out}/journey-accessibility.json`,
    JSON.stringify(audits, null, 2),
  );
  assert.deepEqual(errors, []);
  assert.deepEqual(
    audits.filter(
      (a) => a.violations.length || a.glyph || a.icons.length || a.overflow,
    ),
    [],
    "All journey states meet automated accessibility and product symbol rules",
  );
  console.log(
    JSON.stringify(
      {
        origin,
        checks,
        states: audits.length,
        browserErrors: errors,
        accessibilityViolations: 0,
      },
      null,
      2,
    ),
  );
} catch (error) {
  await fs.writeFile(
    `${out}/journey-accessibility.json`,
    JSON.stringify(audits, null, 2),
  );
  await page.screenshot({ path: `${out}/journey-failure.png`, fullPage: true });
  throw error;
} finally {
  await browser.close();
}
