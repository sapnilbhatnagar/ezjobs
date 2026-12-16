// Builds public/media/london-night.svg, the street plan under the landing page's 3D city
// (2 November 2026). Geometry comes from the same OpenFreeMap vector tiles the product map uses:
// rivers, docks and lakes, parks and green space, rail, and roads from minor streets up. Land is
// left transparent so the page can light the board itself.
//
// Run from the repository root: node scripts/landing/city-board.mjs
// The bounds must match BOARD in src/lib/cityBoard.ts, which projects companies onto the plan.
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { gzipSync } from "node:zlib";
import puppeteer from "puppeteer";

// One plan per city: node scripts/landing/city-board.mjs [city]. Bounds match PLANS in cityBoard.ts.
const CITIES = {
  london: { west: -0.23, east: -0.035, south: 51.47, north: 51.556 },
  paris: { west: 2.27720, east: 2.42720, south: 48.821626, north: 48.891574 },
  toronto: { west: -79.45820, east: -79.30820, south: 43.614740, north: 43.691660 },
  singapore: { west: 103.77500, east: 103.92500, south: 1.240857, north: 1.347143 },
  tokyo: { west: 139.69210, east: 139.84210, south: 35.638023, north: 35.724377 },
  sydney: { west: 151.13200, east: 151.28200, south: -33.917134, north: -33.828866 },
  manchester: { west: -2.32, east: -2.17, south: 53.4485, north: 53.5131 },
};
const city = process.argv[2] ?? "london";
if (!CITIES[city]) throw Error(`Add ${city} to CITIES here and to PLANS in src/lib/cityBoard.ts first.`);
export const BOUNDS = CITIES[city];
const W = 1600;
const engine = resolve("node_modules/maplibre-gl/dist/maplibre-gl.js");
const out = resolve(`public/media/${city}-night.svg`);

const browser = await puppeteer.launch({
  headless: true,
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--allow-file-access-from-files"],
});
const page = await browser.newPage();
await page.setViewport({ width: 2300, height: 1640 });
await page.setContent(
  '<!doctype html><html><head><style>html,body{margin:0;width:2300px;height:1640px;overflow:hidden}#map{position:absolute;inset:0}</style></head><body><div id="map"></div></body></html>',
);
await page.addScriptTag({ path: engine });
await page.evaluate((b) => {
  const gl = window.maplibregl;
  window.map = new gl.Map({
    container: "map",
    style: "https://tiles.openfreemap.org/styles/liberty",
    bounds: [[b.west, b.south], [b.east, b.north]],
    attributionControl: false,
    fadeDuration: 0,
    interactive: false,
    pixelRatio: 1,
  });
  window.map.on("load", () => window.map.once("idle", () => (window.ready = true)));
}, BOUNDS);
await page.waitForFunction("window.ready", { timeout: 120000 });
const raw = await page.evaluate(() => {
  const pick = (layer, keep) =>
    window.map
      .querySourceFeatures("openmaptiles", { sourceLayer: layer })
      .filter((f) => !keep || keep(f.properties))
      .map((f) => ({ t: f.geometry.type, c: f.geometry.coordinates, k: f.properties.class }));
  const surface = (p) => p.brunnel !== "tunnel";
  return {
    water: pick("water", (p) => ["river", "lake", "dock"].includes(p.class)),
    canal: pick("waterway", (p) => p.class === "canal"),
    green: [
      ...pick("park"),
      ...pick("landcover", (p) => ["grass", "wood"].includes(p.class)),
      ...pick("landuse", (p) => ["cemetery", "pitch", "stadium"].includes(p.class)),
    ],
    major: pick("transportation", (p) => ["motorway", "trunk", "primary"].includes(p.class) && surface(p)),
    middle: pick("transportation", (p) => ["secondary", "tertiary"].includes(p.class) && surface(p)),
    minor: pick("transportation", (p) => p.class === "minor" && surface(p)),
    rail: pick("transportation", (p) => p.class === "rail" && surface(p)),
  };
});
await browser.close();

// Web Mercator onto a 1600px wide plan.
const mx = (lng) => (lng + 180) / 360;
const my = (lat) => {
  const s = Math.sin((lat * Math.PI) / 180);
  return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI);
};
const x0 = mx(BOUNDS.west), x1 = mx(BOUNDS.east), y0 = my(BOUNDS.north), y1 = my(BOUNDS.south);
const H = Math.round((W * (y1 - y0)) / (x1 - x0));
const P = ([lng, lat]) => [((mx(lng) - x0) / (x1 - x0)) * W, ((my(lat) - y0) / (y1 - y0)) * H];

/** Douglas-Peucker simplification in plan pixels. */
function simplify(pts, tol) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = pts[a], [bx, by] = pts[b];
    const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1e-9;
    let best = -1, at = -1;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs(dy * pts[i][0] - dx * pts[i][1] + bx * ay - by * ax) / len;
      if (d > best) [best, at] = [d, i];
    }
    if (best > tol) {
      keep[at] = 1;
      stack.push([a, at], [at, b]);
    }
  }
  return pts.filter((_, i) => keep[i]);
}
const half = (n) => String(Math.round(n * 2) / 2);
function line(coords, tol, closed) {
  let pts = coords.map(P);
  if (closed && pts.length > 3) {
    // A closed ring starts and ends on one point, so split it at its farthest point first.
    let far = 0, best = -1;
    for (let i = 1; i < pts.length; i++) {
      const d = Math.hypot(pts[i][0] - pts[0][0], pts[i][1] - pts[0][1]);
      if (d > best) [best, far] = [d, i];
    }
    pts = [...simplify(pts.slice(0, far + 1), tol), ...simplify(pts.slice(far), tol).slice(1)];
    if (pts.length < 4) return "";
  } else pts = simplify(pts, tol);
  if (pts.length < 2 || !pts.some(([x, y]) => x > -40 && x < W + 40 && y > -40 && y < H + 40)) return "";
  let d = `M${half(pts[0][0])} ${half(pts[0][1])}`;
  for (let i = 1; i < pts.length; i++)
    d += `l${half(pts[i][0] - pts[i - 1][0])} ${half(pts[i][1] - pts[i - 1][1])}`;
  return closed ? d + "z" : d;
}
const length = (pts) => pts.reduce((sum, p, i) => (i ? sum + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);
const area = (pts) => Math.abs(pts.reduce((sum, [x, y], i) => sum + x * pts[(i + 1) % pts.length][1] - pts[(i + 1) % pts.length][0] * y, 0) / 2);
/** Each polygon is its own path, so overlapping tile fragments never cancel each other out. */
function polygons(features, tol, minArea) {
  const seen = new Set();
  for (const f of features)
    for (const poly of f.t === "Polygon" ? [f.c] : f.t === "MultiPolygon" ? f.c : []) {
      if (area(poly[0].map(P)) < minArea) continue;
      const d = poly.map((ring) => line(ring, tol, true)).join("");
      if (d) seen.add(d);
    }
  return [...seen].map((d) => `<path d="${d}"/>`).join("");
}
function lines(features, tol, minLength) {
  const seen = new Set();
  for (const f of features)
    for (const part of f.t === "LineString" ? [f.c] : f.t === "MultiLineString" ? f.c : []) {
      if (length(part.map(P)) < minLength) continue;
      const d = line(part, tol, false);
      if (d) seen.add(d);
    }
  return [...seen].join("");
}
const stroke = (colour, width, extra = "") =>
  `fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"${extra}`;
// Night (the 2 November landing) and Daylight (the 4 November pricing view) share one geometry.
const palettes = {
  night: { green: "#12291f", minor: "#1c1e25", middle: "#272a33", rail: "#2b2e37", major: "#363944", canal: "#17606c", water: "#0e4450" },
  day: { green: "#dcecd5", minor: "#e6e8ec", middle: "#dcdee3", rail: "#d4d6dc", major: "#cdd0d6", canal: "#b5d9e7", water: "#c4e2ee" },
};
const draw = (c) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">` +
  `<g fill="${c.green}">${polygons(raw.green, 1.3, 260)}</g>` +
  `<path d="${lines(raw.minor, 1.6, 34)}" ${stroke(c.minor, 0.9)}/>` +
  `<path d="${lines(raw.middle, 1.3, 8)}" ${stroke(c.middle, 1.6)}/>` +
  `<path d="${lines(raw.rail, 1.8, 16)}" ${stroke(c.rail, 1.1, ' stroke-dasharray="4 3"')}/>` +
  `<path d="${lines(raw.major, 1.2, 6)}" ${stroke(c.major, 2.6)}/>` +
  `<path d="${lines(raw.canal, 0.6, 0)}" ${stroke(c.canal, 2)}/>` +
  `<g fill="${c.water}">${polygons(raw.water, 0.6, 30)}</g>` +
  `</svg>`;
const svg = draw(palettes.night);
// The night plan was only ever used for London's retired 3D city; other cities get the day plan.
if (city === "london") writeFileSync(out, svg);
writeFileSync(resolve(`public/media/${city}-day.svg`), draw(palettes.day));
console.log(`${out}: ${(svg.length / 1024).toFixed(1)} KB, ${(gzipSync(svg).length / 1024).toFixed(1)} KB gzip, ${W}x${H}`);
