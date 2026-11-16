// Review stills of the landing page: the hero, then the page in viewport-sized steps.
// Usage, with a dev or preview server running: PREVIEW_URL=http://127.0.0.1:5199 node scripts/landing-shots.mjs [width height]
// Writes test-results/landing/<width>/NN.png. Never loads Mapbox (the landing map is MapLibre).
import fs from "node:fs/promises";
import puppeteer from "puppeteer";

const origin = process.env.PREVIEW_URL || "http://127.0.0.1:5199";
const W = Number(process.argv[2] || 1440),
  H = Number(process.argv[3] || 900);
const out = `test-results/landing/${W}`;
await fs.mkdir(out, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ headless: "new", args: ["--use-angle=metal", "--enable-gpu-rasterization", "--ignore-gpu-blocklist"] });
const page = await browser.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.setViewport({ width: W, height: H, deviceScaleFactor: W < 700 ? 2 : 1, isMobile: W < 700, hasTouch: W < 700 });
await page.goto(`${origin}/`, { waitUntil: "domcontentloaded" });
await page.evaluate(() => localStorage.setItem("ezjobs.analytics-consent.v1", JSON.stringify({ version: 1, choice: "declined", at: new Date().toISOString() })));
await page.goto(`${origin}/`, { waitUntil: "networkidle2", timeout: 90000 });
await sleep(7000);
const total = await page.evaluate(() => document.documentElement.scrollHeight);
console.log("height", total, "story", await page.evaluate(() => document.querySelector("[data-story]")?.getBoundingClientRect().height));
let n = 0;
for (let y = 0; y < total; y += H * 0.9) {
  await page.evaluate((y) => window.scrollTo(0, y), y);
  await sleep(1500);
  await page.screenshot({ path: `${out}/${String(n++).padStart(2, "0")}.png` });
  if (n > 28) break;
}
if (errors.length) console.log("page errors:", errors.join(" | "));
await browser.close();
