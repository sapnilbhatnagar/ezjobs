import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { performance } from "node:perf_hooks";
import ts from "typescript";

// Vite copies public files even if no page imports them. Keep old URLs as
// rewrites when the bytes are identical, including resized guide photos.
const media = new Map();
let publicMediaBytes = 0;
for (const name of await fs.readdir("public", { recursive: true })) {
  if (!/\.(?:svg|png|ico|webp|jpg|mp4|webm|woff2)$/i.test(name)) continue;
  const data = await fs.readFile(path.join("public", name));
  const hash = createHash("sha256").update(data).digest("hex");
  assert.ok(!media.has(hash), `Duplicate public media: ${name} and ${media.get(hash)}`);
  media.set(hash, name);
  publicMediaBytes += data.length;
}

const assets = await fs.readdir("dist/assets");
const sizes = await Promise.all(
  assets.map(async (name) => ({
    name,
    gzip: gzipSync(await fs.readFile(path.join("dist/assets", name))).length,
  })),
);
const html = await fs.readFile("dist/index.html", "utf8");
// The homepage inserts either map hints or list hints. Budget the larger
// download for each asset type, keeping the shared shell in both totals.
const hints = html.match(/<script>if\(homeMap\).*?<\/script>/);
assert.ok(hints, "Missing homepage preload switch");
const branches = hints[0].split("else if");
assert.equal(branches.length, 2);
const initial = branches.map(branch => {
  const source = html.replace(hints[0], branch);
  const names = new Set([...source.matchAll(/(?:src|href)="\/assets\/([^"]+)"/g)].map(m => m[1]));
  return sizes.filter(file => names.has(file.name));
});
const initialBytes = ext => Math.max(...initial.map(files =>
  files.filter(file => file.name.endsWith(ext)).reduce((sum, file) => sum + file.gzip, 0)));
const manifest = JSON.parse(await fs.readFile("dist/.vite/manifest.json", "utf8"));
function dependencies(entry) {
  const files = new Set();
  function visit(key) {
    const chunk = manifest[key];
    if (files.has(chunk.file)) return;
    files.add(chunk.file);
    for (const name of chunk.imports ?? []) visit(name);
  }
  visit(entry);
  return sizes.filter(asset => files.has("assets/" + asset.name));
}
const listEntry = manifest["src/pages/JobList.tsx"].file;
assert.ok(html.includes('if(location.pathname==="/")') && html.includes(`href="/${listEntry}"`),
  "Start the list assets on list routes");
for (const route of ["map", "pricing", "about", "auto-apply"]) {
  const other = await fs.readFile(`dist/${route}.html`, "utf8");
  assert.ok(!other.includes(listEntry), "Keep list downloads off " + route);
}
const guide = dependencies("src/guideAnalytics.tsx");
const about = dependencies("src/pages/Landing.tsx");
const town = sizes.find(asset => /^town-.*\.webp$/.test(asset.name));
assert.ok(town && town.gzip < 36 * 1024, "Keep the shared decorative background below 36 KiB");
assert.ok(!about.some(file => /^(maplibre-gl|mapbox-gl|analytics-)/.test(file.name)), "About should not load any map or analytics engine");
assert.ok((await fs.stat("dist/media/about/map.webp")).size < 48 * 1024, "Keep the first About poster below 48 KiB");
for (const clip of ["map", "list", "tracker"]) {
  const media = await fs.readFile(`dist/media/about/${clip}.mp4`);
  assert.ok(media.length < 1500 * 1024, "Keep each on-demand walkthrough below 1500 KiB");
  assert.ok(media.indexOf("moov") > 0 && media.indexOf("moov") < media.indexOf("mdat"), "MP4 should support fast start");
}
// Rollup can merge the WebP URL with the lazy page, giving it a hashed key.
const world = Object.keys(manifest).find(key => manifest[key].name === "WorldMap" && manifest[key].isDynamicEntry);
assert.ok(world, "Expected a lazy world map");
assert.ok(html.includes("if(homeMap)") && html.includes(manifest[world].file), "Preload the map on the homepage");
const atlas = dependencies(world);
assert.ok(!atlas.some(file => file.name.startsWith("maplibre-gl")), "City search must work before the map engine loads");
assert.ok(!dependencies("src/pages/JobList.tsx").some(file => /^(formControls|dialogControls)-/.test(file.name)), "Role editing and dialog controls must load on demand");
assert.ok(!dependencies("src/pages/JobList.tsx").some(file => file.name.startsWith("toolIcons-")), "Add the icons the Job List uses to firstIcons in vite.config.ts");
assert.doesNotMatch(html, /<link[^>]*href="\/api\/catalogue/, "Avoid duplicate origin preloads");
const fonts = await Promise.all(["geist", "texturina", "newsreader"].map(font => fs.stat(`public/fonts/admin/${font}.woff2`)));
// File readers are downloaded only after selecting the corresponding CV type.
const readers = new Set(["node_modules/pdfjs-dist/build/pdf.mjs", "node_modules/pdfjs-dist/build/pdf.worker.min.mjs", "node_modules/fflate/esm/browser.js"]
  .map(key => manifest[key].file.slice("assets/".length)));
for (const entry of ["src/pages/JobList.tsx", "src/pages/AutoApply.tsx", "src/components/ApplyWithCV.tsx"])
  assert.ok(!dependencies(entry).some(file => readers.has(file.name)), "Defer file readers until a CV is selected");
const report = {
  cvReadersGzip: sizes.filter(f => readers.has(f.name)).reduce((sum, f) => sum + f.gzip, 0),
  publicMediaBytes,
  initialJsGzip: initialBytes(".js"),
  initialCssGzip: initialBytes(".css"),
  // The vector globe engine (MapLibre, 19 October 2026) loads lazily after first paint and is
  // budgeted on its own, so growth in the product's own code stays visible.
  // 20 October 2026: Mapbox GL is the engine while the free monthly budget lasts, MapLibre the
  // fallback. A page loads one or the other, so each engine is budgeted on its own.
  allAppJsGzip: sizes
    .filter((f) => f.name.endsWith(".js") && !readers.has(f.name) && !/^(maplibre-gl|mapbox-gl|analytics-)/.test(f.name))
    .reduce((sum, f) => sum + f.gzip, 0),
  mapEngineJsGzip: sizes
    .filter((f) => f.name.endsWith(".js") && f.name.startsWith("maplibre-gl"))
    .reduce((sum, f) => sum + f.gzip, 0),
  // The slim analytics core is fetched only after explicit consent; no replay/extensions.
  analyticsJsGzip: sizes.filter((f) => /^analytics-.*\.js$/.test(f.name)).reduce((sum, f) => sum + f.gzip, 0),
  mapboxEngineJsGzip: sizes
    .filter((f) => f.name.endsWith(".js") && f.name.startsWith("mapbox-gl"))
    .reduce((sum, f) => sum + f.gzip, 0),
  fontBytes: Math.max(...fonts.map(font => font.size)),
  guideJsGzip: guide.reduce((sum, file) => sum + file.gzip, 0),
  budgets: {
    initialJsGzip: 178 * 1024, // 23 December 2026: 180 until the icons of the other pages left the first download.
    initialCssGzip: 38 * 1024, // 22 December 2026: the dark theme names every colour and gives it a night value.
    // 20 October 2026: paid access adds lazy Pricing, Paywall and Admin routes (about 7 KB) and the map tour.
    // 20 October 2026 (later): animated landing scenes, plan art and testimonials, about 3 KB in lazy chunks.
    // 20 October 2026 (evening): search understanding (queryIntent, about 3 KB) and the landing map backdrop.
    // 20 October 2026 (night): tracker Map view, board drag, weekly momentum, calendar export, home lens.
    // 20 October 2026 (late night): sign-up confirmation panel, inline resend and signed-in feedback.
    // 20 October 2026 (later still): the account menu under the avatar, a lazy chunk.
    // 21 October 2026: the live feed pulse, freshness labels and the redesigned company sheet.
    // 22 October 2026: job sources in the admin portal (refresh, add and switch boards), lazy admin chunk.
    // 22 October 2026 (later): multi-city job sources, paged employers and Add employer, lazy admin chunk.
    // 22 October 2026 (evening): visa sponsors and employer suggestions in the lazy admin chunk,
    // plus Apply on each role and the sponsor badge in the app.
    // 26 October 2026: the phone companion (detent sheets, swipeable role cards, swipe guide,
    // Lagoon palette) measured +7.1 KB over the 294,013 byte baseline.
    // 2 November 2026: the 3D city (CityScene with its anonymous snapshot), the reimagined
    // landing and login, and the map's company fly-in with role cards: 307,381 bytes. The new
    // code lives in lazy route chunks (Landing, Login, CityScene, App).
    // 4 November 2026: Daylight. The landing's map story (globe, flight, live search, company,
    // tracker), shelf and pricing lens, the login globe with its arrival, and the light map's
    // opening and hand-off: 324,115 bytes. The new code is in lazy chunks (Landing 17.6 KB,
    // Login 4.4 KB, a shared Daylight map chunk 7.5 KB, gzipped); first paint is unchanged.
    // 10 November 2026: admin Activity (member activity, collection health, PostHog visitors) and
    // Cities, plus the city switch in the workspace: 336,261 bytes. The admin code is in the lazy
    // admin chunk; first paint is unchanged.
    // 10 November 2026 (later): the scene-based landing story, several cities on the globe and
    // decluttered story pins: 338,183 bytes, in the lazy landing and login chunks.
    // 7 December 2026: global cities (Everywhere, country scopes) had already taken it past 332 KiB;
    // the job list at "/" adds a 6.8 KB lazy chunk: 351,038 bytes. First paint is 179,443 bytes,
    // inside its own budget.
    // 7 December 2026 (later): profile avatars, the shared account pill and one product switch and
    // phone tab bar across Job List, Job Map and Tracker: 355,784 bytes.
    // 23 December 2026: two groups of icons compress a little worse than one, 358,770 bytes. The first download lost 3 KB.
    // 24 December 2026: the lifetime pass and weekly job emails, in lazy chunks.
    // 24 December 2026 (evening): the traffic plan and dashboard links in the lazy admin chunk, 365,920 bytes.
    // 25 December: admin diagnostics and role-specific CV form. Keep first paint capped separately.
    allAppJsGzip: 368 * 1024,
    cvReadersGzip: 520 * 1024,
    mapEngineJsGzip: 290 * 1024,
    analyticsJsGzip: 55 * 1024,
    mapboxEngineJsGzip: 560 * 1024,
    fontBytes: 90 * 1024,
    guideJsGzip: 8 * 1024,
  },
  clustering: [],
};
assert.ok(
  !initial.flat().some((f) => /^(maplibre-gl|mapbox-gl|analytics-)/.test(f.name)),
  "Map and analytics engines must not block first paint",
);
for (const [metric, limit] of Object.entries(report.budgets))
  assert.ok(
    report[metric] <= limit,
    `${metric} ${report[metric]} exceeds ${limit}`,
  );
const source = await fs.readFile("src/lib/geo/cluster.ts", "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ES2022,
  },
}).outputText;
const { clusterByPixel } = await import(
  `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`
);
// Synthetic algorithm benchmark, not service load capacity. Both sparse and
// dense distributions exercise lookup and large-bucket paths. Median of 7.
for (const distribution of ["sparse", "dense"]) {
  const points = Array.from({ length: 50000 }, (_, i) => ({
    item: i,
    x: distribution === "sparse" ? (i % 250) * 81 : (i % 250) * 0.01,
    y:
      distribution === "sparse"
        ? Math.floor(i / 250) * 81
        : Math.floor(i / 250) * 0.01,
  }));
  const timings = [];
  let count = 0;
  for (let i = 0; i < 8; i++) {
    const start = performance.now();
    const clusters = clusterByPixel(points, 40);
    count = clusters.length;
    if (i) timings.push(performance.now() - start);
  }
  timings.sort((a, b) => a - b);
  assert.equal(count, distribution === "sparse" ? 50000 : 1);
  report.clustering.push({
    distribution,
    points: points.length,
    clusters: count,
    medianMs: Number(timings[3].toFixed(2)),
    note: "Local Node synthetic timing; not a browser frame or service load test",
  });
}
await fs.mkdir("test-results", { recursive: true });
await fs.writeFile(
  "test-results/performance.json",
  JSON.stringify(report, null, 2),
);
console.log(JSON.stringify(report, null, 2));
