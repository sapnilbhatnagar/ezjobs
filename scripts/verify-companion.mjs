// Phone companion checks (26 October 2026). Runs against a dev or preview server with the live
// catalogue: PREVIEW_URL=http://127.0.0.1:5173 node scripts/verify-companion.mjs
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import puppeteer from "puppeteer";

const origin = process.env.PREVIEW_URL || "http://localhost:5173";
const out = process.env.SCREENSHOT_DIR || "test-results/companion";
await fs.mkdir(out, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const check = (label) => console.log(`ok  ${label}`);
const browser = await puppeteer.launch({
  headless: "new",
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const errors = [];

async function phone(width, height) {
  const page = await browser.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewport({ width, height, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.goto(`${origin}/map`, { waitUntil: "domcontentloaded" });
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem("ezjobs.swipe-coach.v1", "seen");
    // The consent banner (8 November 2026) sits over the sheet's grab handle until a choice is made.
    localStorage.setItem("ezjobs.analytics-consent.v1", JSON.stringify({ version: 1, choice: "declined", at: new Date().toISOString() }));
  });
  await page.goto(`${origin}/map`, { waitUntil: "networkidle2", timeout: 60000 });
  await page.waitForSelector(".company-card:not(.locked-company)", { timeout: 30000 });
  await sleep(1200);
  return page;
}
const state = (page) =>
  page.evaluate(() => ({
    saved: JSON.parse(localStorage.getItem("ezjobs.saved") || "[]"),
    priorities: JSON.parse(localStorage.getItem("ezjobs.priorities") || "{}"),
    applications: JSON.parse(localStorage.getItem("ezjobs.applications") || "[]"),
  }));
async function swipe(page, selector, dx) {
  // Bring the card into view first: with live data, locked roles can come before the first open one.
  await page.$eval(selector, (el) => el.scrollIntoView({ block: "center" }));
  await sleep(400);
  const box = await (await page.$(selector)).boundingBox();
  const x = box.x + box.width * 0.4,
    y = box.y + Math.min(40, box.height * 0.3);
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 1; i <= 16; i++) {
    await page.mouse.move(x + (dx * i) / 16, y);
    await sleep(16);
  }
  await page.mouse.up();
  await sleep(1000);
}
const overflow = (page) =>
  page.evaluate(() => {
    const wide = [];
    for (const el of document.querySelectorAll(".results-panel *, .company-sheet *, .app-header *, .mobile-nav *")) {
      const r = el.getBoundingClientRect();
      if (r.width && r.right > innerWidth + 1 && !el.closest(".filter-toolbar, .priority-filters, .swipe-under"))
        wide.push(String(el.className).slice(0, 40));
    }
    return { page: document.documentElement.scrollWidth > innerWidth, wide };
  });

try {
  const page = await phone(390, 844);
  assert.ok(await page.$(".app-shell.is-phone"), "Phone shell is active at 390px");
  assert.equal(await page.$eval(".results-panel", (el) => el.dataset.detent), "peek");
  assert.ok(await page.$('.mobile-nav [data-tab="explore"][aria-current="page"]'));
  assert.ok(await page.$(".app-header .sound-toggle"), "The persistent mute stays in the search capsule");
  check("Explore opens on the map with the results sheet at peek");
  await page.click(".results-panel .sheet-grabber");
  await sleep(700);
  assert.equal(await page.$eval(".results-panel", (el) => el.dataset.detent), "half");
  await page.click(".results-panel .sheet-grabber");
  await sleep(700);
  assert.equal(await page.$eval(".results-panel", (el) => el.dataset.detent), "full");
  check("The grabber raises the sheet through half to full");
  await page.$eval(".company-card:not(.locked-company) .company-card-main", (el) => el.click());
  await page.waitForSelector(".company-sheet .pr-swipe", { timeout: 20000 });
  await sleep(900);
  assert.equal(await page.$eval(".company-sheet", (el) => el.dataset.detent), "half");
  check("A company opens in its own sheet at half, with swipeable role cards");
  const head = await (await page.$(".company-sheet .cp-head")).boundingBox();
  await page.mouse.move(head.x + head.width / 2, head.y + 30);
  await page.mouse.down();
  for (let i = 1; i <= 12; i++) {
    await page.mouse.move(head.x + head.width / 2, head.y + 30 - i * 32);
    await sleep(16);
  }
  await page.mouse.up();
  await sleep(900);
  assert.equal(await page.$eval(".company-sheet", (el) => el.dataset.detent), "full");
  check("Dragging the company header up opens the sheet fully");
  await page.screenshot({ path: `${out}/company.png` });

  const first = ".company-sheet .pr-swipe .pr-card";
  const job = await page.$eval(first, (el) => el.dataset.job);
  await swipe(page, first, 30);
  let s = await state(page);
  assert.equal(s.applications.length, 0, "A short drag changes nothing");
  check("A short sideways drag changes nothing");
  await swipe(page, first, 160);
  s = await state(page);
  assert.deepEqual(s.saved, [job]);
  assert.equal(s.priorities[job], "top");
  assert.equal(s.applications.length, 1);
  assert.equal(s.applications[0].stage, "Prioritised");
  assert.equal(s.applications[0].appliedAt, null);
  check("Right swipe saves the role and creates one application at Prioritised, never Applied");
  await page.screenshot({ path: `${out}/after-right.png` });
  await swipe(page, first, 160);
  s = await state(page);
  assert.equal(s.applications.length, 1, "Repeating Apply on web never duplicates");
  check("Repeating Apply on web keeps exactly one application");
  await swipe(page, first, -160);
  s = await state(page);
  assert.equal(s.priorities[job], "later");
  assert.deepEqual(s.saved, [job]);
  assert.equal(s.applications.length, 1);
  assert.equal(s.applications[0].stage, "Prioritised");
  check("Left swipe lowers to Later, keeps the save and the application");
  await page.evaluate(() =>
    [...document.querySelectorAll(".MuiSnackbarContent-action button")].find((b) => b.textContent === "Undo")?.click(),
  );
  await sleep(500);
  s = await state(page);
  assert.equal(s.priorities[job], "top");
  assert.equal(s.applications.length, 1);
  check("Undo restores the previous priority without touching the application");

  const second = await page.evaluate(() => {
    const titles = [...document.querySelectorAll(".company-sheet .pr-swipe .pr-title")];
    titles[1]?.focus();
    return titles[1]?.closest(".pr-card")?.dataset.job ?? null;
  });
  if (second) {
    await page.keyboard.press("ArrowLeft");
    await sleep(400);
    s = await state(page);
    assert.equal(s.priorities[second], "later");
    assert.equal(s.applications.length, 1);
    check("The Left arrow key on a role title keeps it for later without an application");
  }

  await page.click('.mobile-nav [data-tab="saved"]');
  await sleep(900);
  assert.ok(await page.$('.mobile-nav [data-tab="saved"][aria-current="page"]'));
  assert.equal(await page.$eval(".results-panel", (el) => el.dataset.detent), "full");
  assert.ok(await page.$(".results-panel .pr-card"));
  check("Saved lists the shortlist as role cards");
  await page.screenshot({ path: `${out}/saved.png` });
  await page.click('.mobile-nav [data-tab="you"]');
  await sleep(900);
  assert.ok(await page.$(".account-menu .phone-prefs"));
  check("You opens the account with colour, sounds and the swipe guide");
  await page.keyboard.press("Escape");
  await page.close();

  const small = await phone(320, 690);
  await small.click(".results-panel .sheet-grabber");
  await small.click(".results-panel .sheet-grabber");
  await sleep(800);
  let o = await overflow(small);
  assert.ok(!o.page && !o.wide.length, `No overflow at 320px: ${o.wide.join(", ")}`);
  await small.$eval(".company-card:not(.locked-company) .company-card-main", (el) => el.click());
  await small.waitForSelector(".company-sheet .pr-swipe", { timeout: 20000 });
  await sleep(900);
  o = await overflow(small);
  assert.ok(!o.page && !o.wide.length, `No overflow in the company sheet at 320px: ${o.wide.join(", ")}`);
  check("320px phones have no horizontal overflow");
  await small.close();

  const desk = await browser.newPage();
  await desk.setViewport({ width: 1440, height: 900 });
  await desk.goto(`${origin}/map`, { waitUntil: "networkidle2", timeout: 60000 });
  await desk.waitForSelector(".results-panel");
  assert.equal(await desk.$(".app-shell.is-phone"), null);
  assert.equal(await desk.$(".sheet-grabber"), null);
  // Wider screens use the Daylight panel: no phone tab rail, one Companies/Roles/Saved switch.
  assert.equal(await desk.$(".nav-rail"), null);
  assert.equal(await desk.$$eval(".results-mode button", (els) => els.length), 3);
  assert.ok(await desk.$(".map-workspace-nav"));
  check("The web workspace keeps its layout above 600px");
  await desk.close();
  assert.deepEqual(errors, [], `Page errors: ${errors.join("; ")}`);
  console.log("Phone companion checks passed.");
} finally {
  await browser.close();
}
