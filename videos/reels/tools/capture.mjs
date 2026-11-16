// Records the real phone companion for the marketing reels (16 November 2026): crisp stills at
// 390 x 844, 3x, and frame-by-frame drags (a pulled-up list, a right swipe, a left swipe). Each
// drag frame is the product's own response to a pointer at that position, so the motion is real.
// Guest, Free view; nothing is written to any account.
// Usage, from the repository root with the dev server on 5199 (MAPBOX_TOKEN empty, so MapLibre):
//   node videos/reels/tools/capture.mjs [part...]     parts: map company visa cluster search plans
import puppeteer from "puppeteer";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const base = process.env.PREVIEW_URL || "http://127.0.0.1:5199";
const out = resolve("videos/reels/assets/shots");
mkdirSync(out, { recursive: true });
const only = process.argv.slice(2);
const want = (part) => !only.length || only.includes(part);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const W = 390,
  H = 844,
  S = 3;
const browser = await puppeteer.launch({ headless: true, args: ["--use-angle=metal", "--enable-gpu-rasterization", "--ignore-gpu-blocklist"] });
const info = {};
const ease = (k) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);

async function open(path = "/map") {
  const page = await browser.newPage();
  await page.setViewport({ width: W, height: H, deviceScaleFactor: S, isMobile: true, hasTouch: true });
  await page.goto(`${base}/map`, { waitUntil: "domcontentloaded" });
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem("ezjobs.swipe-coach.v1", "seen");
    localStorage.setItem("ezjobs.pull-tip.v1", "seen");
    localStorage.setItem("ezjobs.analytics-consent.v1", JSON.stringify({ version: 1, choice: "declined", at: new Date().toISOString() }));
  });
  await page.goto(`${base}${path}`, { waitUntil: "networkidle2", timeout: 90000 });
  await page.waitForSelector(".company-card:not(.locked-company)", { timeout: 45000 });
  await page.addStyleTag({ content: "*{caret-color:transparent}" });
  // The opening globe has flown down once the city's own pins are on the map.
  await page
    .waitForFunction(() => document.querySelectorAll(".pin-layer button").length > 25, { timeout: 60000, polling: 500 })
    .catch(() => console.log("still on the globe:", path));
  await sleep(6000); // the flight settles, tiles and logos arrive
  return page;
}
const shot = async (page, name) => {
  await page.screenshot({ path: `${out}/${name}.png` });
  console.log("shot", name);
};
/** A drag recorded one frame per pointer position. Leaves the pointer down; the caller releases. */
async function drag(page, name, from, dx, dy, frames) {
  const dir = `${out}/${name}`;
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  // The first moves only tell the product which way the drag is going.
  await page.mouse.move(from.x + Math.sign(dx) * 6, from.y + Math.sign(dy) * 5);
  await page.mouse.move(from.x + Math.sign(dx) * 12, from.y + Math.sign(dy) * 9);
  for (let i = 0; i <= frames; i++) {
    const k = ease(i / frames);
    await page.mouse.move(from.x + Math.sign(dx) * 12 + dx * k, from.y + Math.sign(dy) * 9 + dy * k);
    await sleep(40);
    await page.screenshot({ path: `${dir}/f${String(i).padStart(3, "0")}.jpg`, type: "jpeg", quality: 93 });
  }
  console.log("drag", name, frames + 1);
}
/** The company sheet is raised the way a thumb does it: by its header. */
const raise = async (page) => {
  if ((await page.$eval(".company-sheet", (el) => el.dataset.detent)) === "full") return;
  const head = await (await page.$(".company-sheet .cp-head")).boundingBox();
  await page.mouse.move(head.x + head.width / 2, head.y + 30);
  await page.mouse.down();
  for (let i = 1; i <= 12; i++) {
    await page.mouse.move(head.x + head.width / 2, head.y + 30 - i * 32);
    await sleep(16);
  }
  await page.mouse.up();
  await sleep(1100);
};
const full = async (page, sel) => {
  for (let i = 0; i < 3; i++) {
    if ((await page.$eval(sel, (el) => el.dataset.detent)) === "full") return;
    await page.click(`${sel} .sheet-grabber`).catch(() => undefined);
    await sleep(800);
  }
};

try {
  if (want("map")) {
    const page = await open();
    info.header = await page.$eval(".results-intro", (el) => el.innerText.replace(/\n+/g, " | "));
    await shot(page, "map");
    // The list pulled up from its peek to full height.
    const g = await (await page.$(".results-panel .sheet-grabber")).boundingBox();
    const top = await page.$eval(".app-header", (el) => el.getBoundingClientRect().bottom + 10);
    await drag(page, "pull", { x: g.x + g.width / 2, y: g.y + g.height / 2 }, 0, -(g.y - top), 26);
    await page.mouse.up();
    await sleep(900);
    await full(page, ".results-panel");
    await shot(page, "list");
    await page.close();
  }

  if (want("company")) {
    const page = await open();
    await page.click(".results-panel .sheet-grabber");
    await sleep(800);
    // A company open on Free, with a visa sponsor tag when one is on the first page.
    info.company = await page.evaluate(() => {
      const cards = [...document.querySelectorAll(".company-card:not(.locked-company)")];
      const el = cards.find((c) => /visa sponsor/i.test(c.innerText)) ?? cards[0];
      el.setAttribute("data-film", "1");
      return el.innerText.replace(/\n+/g, " | ");
    });
    await page.$eval('[data-film="1"] .company-card-main', (el) => el.click());
    await page.waitForSelector(".company-sheet .pr-swipe", { timeout: 20000 });
    await sleep(3800);
    await shot(page, "company-half");
    await raise(page);
    await shot(page, "company");
    const place = async (n) => {
      await page.evaluate((n) => {
        const cards = [...document.querySelectorAll(".company-sheet .pr-swipe")];
        cards[Math.min(n, cards.length - 1)].scrollIntoView({ block: "center" });
      }, n);
      await sleep(1200); // the header tightens as the sheet scrolls
      return page.evaluate((n) => {
        const cards = [...document.querySelectorAll(".company-sheet .pr-swipe")];
        const card = cards[Math.min(n, cards.length - 1)];
        const r = card.getBoundingClientRect();
        return { x: r.x, y: r.y, w: r.width, h: r.height, title: card.querySelector(".pr-title")?.innerText, open: cards.length };
      }, n);
    };
    let card = await place(0);
    info.right = card;
    await shot(page, "role");
    // Right swipe: Apply on web. Released past the threshold, so the product acts.
    await drag(page, "swipe-right", { x: card.x + card.w * 0.42, y: card.y + card.h * 0.45 }, 168, 0, 24);
    await page.mouse.up();
    await sleep(1500);
    await shot(page, "after-apply");
    await sleep(5200); // the toast leaves
    // Left swipe on the next open role: Later.
    card = await place(1);
    info.left = card;
    if (card.open > 1) {
      await drag(page, "swipe-left", { x: card.x + card.w * 0.58, y: card.y + card.h * 0.45 }, -168, 0, 24);
      await page.mouse.up();
      await sleep(1500);
      await shot(page, "after-later");
      await sleep(5200);
    }
    await page.click(".company-sheet .cp-close").catch(() => undefined);
    await sleep(700);
    await page.click('.mobile-nav [data-tab="saved"]');
    await sleep(4500);
    await shot(page, "saved");
    await page.close();
  }

  if (want("visa")) {
    const page = await open("/map?visa=1");
    info.visaHeader = await page.$eval(".results-intro", (el) => el.innerText.replace(/\n+/g, " | "));
    await shot(page, "visa-map");
    await full(page, ".results-panel");
    await shot(page, "visa-list");
    await page.$eval(".company-card:not(.locked-company) .company-card-main", (el) => el.click());
    await page.waitForSelector(".company-sheet .pr-swipe", { timeout: 20000 });
    await sleep(3800);
    await raise(page);
    await page.evaluate(() => [...document.querySelectorAll(".company-sheet .cp-tabs button")].find((x) => /about/i.test(x.innerText))?.click());
    await sleep(1600);
    await page.evaluate(() => document.querySelector(".company-sheet .cp-sponsor")?.scrollIntoView({ block: "center" }));
    await sleep(1200);
    info.sponsor = await page.evaluate(() => document.querySelector(".company-sheet .cp-sponsor")?.innerText.replace(/\n+/g, " | ") ?? null);
    info.sponsorBox = await page.evaluate(() => {
      const r = document.querySelector(".company-sheet .cp-sponsor")?.getBoundingClientRect();
      return r ? { x: r.x, y: r.y, w: r.width, h: r.height } : null;
    });
    await shot(page, "visa-company");
    await page.close();
  }

  if (want("cluster")) {
    const page = await open();
    info.cluster = await page.evaluate(() => {
      const pins = [...document.querySelectorAll(".pin-layer button")].filter((b) => {
        const r = b.getBoundingClientRect();
        const n = parseInt(b.getAttribute("aria-label") ?? "", 10);
        return /cluster|stack/.test(b.className) && n >= 4 && n <= 30 && r.top > 150 && r.bottom < innerHeight - 260 && r.left > 20 && r.right < innerWidth - 20;
      });
      pins[0]?.click();
      return pins[0]?.getAttribute("aria-label") ?? null;
    });
    await sleep(2800);
    await shot(page, "cluster");
    await page.close();
  }

  if (want("search")) {
    const page = await open("/map?q=product%20manager");
    info.search = await page.$eval(".results-intro", (el) => el.innerText.replace(/\n+/g, " | "));
    await shot(page, "search-map");
    await full(page, ".results-panel");
    await shot(page, "search");
    await page.close();
  }

  if (want("plans")) {
    const page = await open();
    await full(page, ".results-panel");
    await page.click(".results-panel .free-banner.slim");
    await sleep(2800);
    info.plans = await page.evaluate(() => ([...document.querySelectorAll('[role="dialog"], .MuiDialog-root, .paywall')].map((d) => d.innerText).find(Boolean) ?? "").replace(/\n+/g, " | ").slice(0, 700));
    await shot(page, "plans");
    await page.close();
  }
} finally {
  writeFileSync(`${out}/info.json`, JSON.stringify(info, null, 1));
  console.log(JSON.stringify(info, null, 1).slice(0, 3500));
  await browser.close();
}
