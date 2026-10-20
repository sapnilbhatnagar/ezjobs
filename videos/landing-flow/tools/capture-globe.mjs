// Regenerates assets/globe-dive.mp4 and assets/globe-start.jpg: the product's MapLibre globe,
// stepped frame by frame from space to London with tiles fully loaded on every frame.
// Run from the repository root: node videos/landing-flow/tools/capture-globe.mjs
import puppeteer from "puppeteer";
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { resolve } from "node:path";
const here = resolve("videos/landing-flow");
const frames = resolve(here, ".hyperframes/globe-frames");
rmSync(frames, { recursive: true, force: true });
mkdirSync(frames, { recursive: true });
const N = 105; // 3.5s at 30fps
const browser = await puppeteer.launch({ headless: true, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--allow-file-access-from-files"] });
const page = await browser.newPage();
await page.setViewport({ width: 1920, height: 1080 });
await page.goto("file://" + resolve(here, "tools/globe.html"));
await page.waitForFunction("window.ready", { timeout: 60000 });
const sine = (t) => -(Math.cos(Math.PI * t) - 1) / 2;
for (let i = 0; i < N; i++) {
  const t = i / (N - 1);
  // Zoom is logarithmic, so a near-linear zoom with gentle ends reads as a steady dive.
  const zoom = Math.min(10.4, 1.25 + 9.15 * (0.15 * sine(t) + (0.85 * (t < 0.08 ? (t * t) / 0.16 : t - 0.04)) / 0.96));
  const c = sine(Math.min(1, t * 1.5));
  await page.evaluate(
    ({ lng, lat, zoom }) => new Promise((done) => { map.jumpTo({ center: [lng, lat], zoom }); map.once("idle", done); setTimeout(done, 4000); }),
    { lng: -22 + 21.89 * c, lat: 32 + 19.51 * c, zoom },
  );
  await page.screenshot({ path: `${frames}/g${String(i).padStart(3, "0")}.png` });
}
await browser.close();
execFileSync("ffmpeg", ["-v", "error", "-y", "-framerate", "30", "-i", `${frames}/g%03d.png`, "-c:v", "libx264", "-preset", "slow", "-crf", "14", "-pix_fmt", "yuv420p", resolve(here, "assets/globe-dive.mp4")]);
execFileSync("ffmpeg", ["-v", "error", "-y", "-i", `${frames}/g000.png`, "-q:v", "2", resolve(here, "assets/globe-start.jpg")]);
console.log("globe dive regenerated");
