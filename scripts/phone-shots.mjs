// Review stills of the phone companion: every main state at one phone size, as a guest (Free view).
// Usage, with a dev or preview server running without Mapbox (MAPBOX_TOKEN empty):
//   PREVIEW_URL=http://127.0.0.1:5199 node scripts/phone-shots.mjs [width height] [state...]
// Writes test-results/phone/<width>/<state>.png.
import fs from "node:fs/promises";
import puppeteer from "puppeteer";

const origin = process.env.PREVIEW_URL || "http://127.0.0.1:5199";
const args = process.argv.slice(2);
const sized = /^\d+$/.test(args[0] ?? "");
const W = sized ? Number(args[0]) : 390,
  H = sized ? Number(args[1]) : 844;
const only = args.slice(sized ? 2 : 0);
const out = `${process.env.SCREENSHOT_DIR || "test-results/phone"}/${W}`;
await fs.mkdir(out, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ headless: "new", args: ["--use-angle=metal", "--enable-gpu-rasterization", "--ignore-gpu-blocklist"] });
const errors = [];
const want = (n) => !only.length || only.includes(n);

async function open(path = "/map") {
  const page = await browser.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewport({ width: W, height: H, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.goto(`${origin}/map`, { waitUntil: "domcontentloaded" });
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem("ezjobs.swipe-coach.v1", "seen");
    localStorage.setItem("ezjobs.analytics-consent.v1", JSON.stringify({ version: 1, choice: "declined", at: new Date().toISOString() }));
  });
  await page.goto(`${origin}${path}`, { waitUntil: "networkidle2", timeout: 90000 });
  await page.waitForSelector(".company-card:not(.locked-company)", { timeout: 45000 });
  await sleep(9000); // the opening flight and the tiles
  return page;
}
const shot = async (page, name) => {
  if (!want(name)) return;
  await page.screenshot({ path: `${out}/${name}.png` });
  console.log("shot", name);
};
const grab = async (page, sel = ".results-panel") => {
  await page.click(`${sel} .sheet-grabber`);
  await sleep(700);
};

try {
  const page = await open();
  await shot(page, "01-map-peek");
  await grab(page);
  await shot(page, "02-list-half");
  await grab(page);
  await shot(page, "03-list-full");
  // Roles list (the swipe cards).
  const roles = await page.evaluate(() => {
    const b = [...document.querySelectorAll(".results-panel button")].find((x) => /^(roles|jobs)\b/i.test(x.innerText.trim()));
    b?.click();
    return Boolean(b);
  });
  await sleep(1500);
  if (roles) {
    await shot(page, "04-roles-full");
    // A right swipe held half way, then released back.
    const card = await page.$(".results-panel .pr-swipe");
    if (card) {
      await card.evaluate((el) => el.scrollIntoView({ block: "center" }));
      await sleep(400);
      const b = await card.boundingBox();
      const x = b.x + b.width * 0.4,
        y = b.y + Math.min(40, b.height * 0.3);
      for (const [dx, name] of [
        [110, "05-swipe-right"],
        [-110, "06-swipe-left"],
      ]) {
        await page.mouse.move(x, y);
        await page.mouse.down();
        for (let i = 1; i <= 12; i++) {
          await page.mouse.move(x + (dx * i) / 12, y);
          await sleep(16);
        }
        await sleep(250);
        await shot(page, name);
        for (let i = 11; i >= 0; i--) {
          await page.mouse.move(x + (dx * i) / 12, y);
          await sleep(12);
        }
        await page.mouse.up();
        await sleep(700);
      }
    }
    await page.evaluate(() => [...document.querySelectorAll(".results-panel button")].find((x) => /^companies\b/i.test(x.innerText.trim()))?.click());
    await sleep(800);
  }
  // A company open on Free.
  await page.$eval(".company-card:not(.locked-company) .company-card-main", (el) => el.click());
  await page.waitForSelector(".company-sheet .pr-swipe", { timeout: 20000 });
  await sleep(3200);
  await shot(page, "07-company-half");
  await grab(page, ".company-sheet").catch(() => undefined);
  await shot(page, "08-company-full");
  // The first role that is open on Free, in view.
  await page.evaluate(() => {
    const open = [...document.querySelectorAll(".company-sheet .pr-swipe")].find((c) => /apply on web/i.test(c.innerText));
    open?.scrollIntoView({ block: "center" });
  });
  await sleep(700);
  await shot(page, "08b-company-role");
  // Apply on web on the first open role: one application at Prioritised.
  await page.evaluate(() => {
    const card = document.querySelector(".company-sheet .pr-swipe");
    [...(card?.querySelectorAll("button") ?? [])].find((x) => /apply on web/i.test(x.innerText))?.click();
  });
  await sleep(1300);
  await shot(page, "09-after-apply");
  await page.click(".company-sheet .cp-close").catch(() => undefined);
  await sleep(600);
  await page.click('.mobile-nav [data-tab="saved"]');
  await sleep(4200);
  await shot(page, "09b-saved-one");
  await page.close();

  const p2 = await open();
  await p2.click('.mobile-nav [data-tab="saved"]');
  await sleep(1200);
  await shot(p2, "10-saved-empty");
  await p2.click('.mobile-nav [data-tab="you"]');
  await sleep(1200);
  await shot(p2, "11-you");
  await p2.keyboard.press("Escape");
  await sleep(500);
  await p2.click('.mobile-nav [data-tab="explore"]').catch(() => undefined);
  await sleep(800);
  // A pin on the map.
  const pin = await p2.evaluate(() => {
    const layer = document.querySelector(".pin-layer");
    const kinds = {};
    for (const b of layer?.querySelectorAll("button") ?? []) kinds[b.className.split(" ").slice(0, 3).join(".")] = (kinds[b.className.split(" ").slice(0, 3).join(".")] ?? 0) + 1;
    const vis = [...(layer?.querySelectorAll("button") ?? [])].filter((b) => {
      const r = b.getBoundingClientRect();
      return r.top > 150 && r.bottom < innerHeight - 260 && r.left > 20 && r.right < innerWidth - 20;
    });
    const target = vis.find((b) => /cluster|stack/.test(b.className) && /^\d+ companies/.test(b.getAttribute("aria-label") ?? "") && parseInt(b.getAttribute("aria-label"), 10) <= 40) ?? vis[0];
    target?.click();
    return { kinds, clicked: target?.className, label: target?.getAttribute("aria-label") };
  });
  console.log("pin", JSON.stringify(pin));
  await sleep(2500);
  await shot(p2, "12-pin-tapped");
  await p2.close();

  const p3 = await open("/map?q=product%20manager");
  await shot(p3, "13-search");
  await p3.close();
} finally {
  if (errors.length) console.log("page errors:", errors.join(" | "));
  await browser.close();
}
