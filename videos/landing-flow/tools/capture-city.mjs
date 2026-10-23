// Regenerates assets/london-map.jpg (the film's real map) and assets/london-points.json (pixel
// positions of real places and the mascot's street route on that still).
// Run from the repository root: node videos/landing-flow/tools/capture-city.mjs
import puppeteer from "puppeteer";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
const here = resolve("videos/landing-flow");
const PLACES = {
  kensington: [-0.1937, 51.4991], kingsCross: [-0.1240, 51.5308], soho: [-0.1337, 51.5136], shoreditch: [-0.0780, 51.5246],
  canaryWharf: [-0.0195, 51.5054], southwark: [-0.0990, 51.5034], waterloo: [-0.1135, 51.5031], holborn: [-0.1200, 51.5174],
};
// West to Soho along Oxford Street, then east by High Holborn, Clerkenwell Road and Old Street.
const ROUTE = [
  [-0.1720, 51.5135], [-0.1589, 51.5131], [-0.1500, 51.5143], [-0.1419, 51.5152], [-0.1355, 51.5150], [-0.1337, 51.5136],
  [-0.1305, 51.5166], [-0.1200, 51.5174], [-0.1090, 51.5205], [-0.0985, 51.5232], [-0.0875, 51.5257], [-0.0780, 51.5246],
];
const browser = await puppeteer.launch({ headless: true, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--allow-file-access-from-files"] });
const page = await browser.newPage();
await page.setViewport({ width: 3000, height: 1700 });
await page.goto("file://" + resolve(here, "tools/city.html"));
await page.waitForFunction("window.ready", { timeout: 90000 });
await new Promise((r) => setTimeout(r, 1500));
const points = await page.evaluate(({ PLACES, ROUTE }) => {
  const p = ([lng, lat]) => { const q = map.project([lng, lat]); return [Math.round(q.x), Math.round(q.y)]; };
  return { places: Object.fromEntries(Object.entries(PLACES).map(([k, v]) => [k, p(v)])), route: ROUTE.map(p) };
}, { PLACES, ROUTE });
await page.screenshot({ path: resolve(here, "assets/london-map.jpg"), type: "jpeg", quality: 88 });
await browser.close();
writeFileSync(resolve(here, "assets/london-points.json"), JSON.stringify(points, null, 1));
console.log(JSON.stringify(points));
