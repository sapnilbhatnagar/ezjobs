import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { createRequire } from "node:module";
import puppeteer from "puppeteer";
import { assertProductPalette } from "./product-palette.mjs";
const require = createRequire(import.meta.url),
  origin = process.env.PREVIEW_URL ?? "http://localhost:5174",
  out = process.env.SCREENSHOT_DIR ?? "test-results/production/live-ui";
await fs.mkdir(out, { recursive: true });
const browser = await puppeteer.launch({ headless: true }),
  page = await browser.newPage(),
  errors = [],
  audits = [];
page.on("pageerror", (e) => errors.push(e.message));
async function audit(state) {
  await page.waitForFunction(
    () => !document.body.textContent.includes("Updating the map..."),
    { timeout: 20000 },
  );
  await page.evaluate(
    async () =>
      await Promise.all(
        document
          .getAnimations()
          .filter((a) => a.effect?.getTiming().iterations !== Infinity)
          .map((a) => a.finished.catch(() => {})),
      ),
  );
  const forbidden = await page.evaluate(() => ({
    glyph:
      document.body.innerText.match(
        /[\u2014\u2705\u2713\u2714\u2611\u2190-\u21ff]/u,
      )?.[0] ?? null,
    icons: [...document.querySelectorAll("svg")]
      .map((e) => `${e.getAttribute("class")} ${e.getAttribute("data-testid")}`)
      .filter((n) =>
        /arrow|chevron|check|navigation|rotate|undo|redo|external-link/i.test(
          n,
        ),
      ),
  }));
  assert.deepEqual(forbidden, { glyph: null, icons: [] }, state);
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
  audits.push({ state, violations });
  assert.deepEqual(violations, [], state);
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth + 1,
    ),
    false,
    state + " overflow",
  );
  await page.screenshot({ path: out + "/" + state + ".png" });
}
try {
  for (const width of [1440, 360]) {
    await page.setViewport({ width, height: width === 360 ? 800 : 1000 });
    for (const route of ["/", "/login", "/map", "/tracker", "/account/reset"]) {
      await page.goto(origin + route, { waitUntil: "networkidle2" });
      if (route === "/map")
        await page.waitForSelector(".atlas-list a", { timeout: 20000 });
      await audit(
        (route === "/" ? "landing" : route.replaceAll("/", "")) + "-" + width,
      );
    }
  }
  await page.setViewport({ width: 1440, height: 1000 });
  await page.goto(origin + "/map?q=Monzo", { waitUntil: "networkidle2" });
  await page.waitForSelector('.company-list [data-company="london-monzo"]');
  await page.click('.company-list [data-company="london-monzo"] button');
  await page.waitForSelector(".company-panel-job");
  await audit("company-panel");
  await page.click(".company-panel-job .job-title");
  await page.waitForSelector(".live-job-description");
  await audit("job-description");
  assert.deepEqual(errors, []);
  await fs.writeFile(
    out + "/verification.json",
    JSON.stringify({ audits, errors }, null, 2),
  );
  console.log(JSON.stringify({ states: audits.length, violations: 0, errors }));
} finally {
  await browser.close();
}
