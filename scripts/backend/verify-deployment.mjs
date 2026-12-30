import { verificationTarget } from "./verificationTarget.ts";
import { publicEdge } from "../../src/lib/publicRead.ts";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
import { gzipSync } from "node:zlib";
const site = "https://www.ezjobs.company",
  origin = (process.env.PREVIEW_URL ?? site).replace(/\/$/, ""),
  checks = [],
  timings = [];
function checkRestricted(role) {
  assert.equal(role.locked, true);
  assert.ok(!role.source_url && !role.description && !role.excerpt);
}
async function get(path, headers = {}, host = origin) {
  const start = performance.now(),
    response = await fetch((headers.Authorization ? verificationTarget(host) : host) + path, {
      redirect: "error",
      headers,
      signal: AbortSignal.timeout(path === "/api/ingest" ? 55000 : 15000),
    }),
    body = await response.text();
  timings.push({
    path: host === origin ? path : host + path,
    status: response.status,
    ms: Math.round(performance.now() - start),
    gzipBytes: gzipSync(body).length,
    edgeCache: response.headers.get("x-ezjobs-cache") ?? response.headers.get("cf-cache-status"),
  });
  return { response, body };
}
const local = await fs.readFile("dist/index.html", "utf8"),
  // Static map HTML and fallback app routes share the shell. Only home
  // requires the conditional Job List downloads.
  assets = (html) => [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map(m => m[1]),
  shell = local.replace(/<script>[^]*?<\/script>/g, "");
assert.ok(assets(shell).some(asset => asset.endsWith(".js")), "Build the site before verification");
for (const route of ["/", "/login", "/map", "/map?view=jobs", "/tracker", "/account/reset"]) {
  const { response, body } = await get(route);
  assert.equal(response.status, 200);
  if (origin === site) assert.ok(response.headers.has("cf-ray"), "Expected Cloudflare on " + route);
  if (route === "/map?view=jobs") assert.ok(body.includes('rel="canonical" href="' + site + '/map"'));
  for (const asset of assets(route === "/" ? local : shell))
    assert.ok(body.includes(asset), "Deployment asset mismatch: " + route);
}
checks.push("The live app and map query serve the verified frontend build");
for (const route of ["/no-such-page", "/.well-known/no-such-file"]) {
  const { response, body } = await get(route);
  assert.equal(response.status, 404);
  assert.ok(body.includes("Page not found"));
}
checks.push("An address nothing answers returns 404");
let result = await get("/api/catalogue?city=london&limit=40");
assert.equal(result.response.status, 200);
const roles = JSON.parse(result.body);
assert.equal(roles.items.length, 40);
assert.ok(roles.total > roles.items.length);
assert.ok(roles.next_cursor);
const samples = [...roles.items];
for (const item of roles.items.filter(r => r.locked)) checkRestricted(item);
assert.ok(/public/.test(result.response.headers.get("cache-control") ?? ""));
assert.ok(!result.response.headers.has("set-cookie"));
checks.push(
  "Live bounded catalogue is public-cacheable without account cookies",
);
// The site API and the anonymous browse cache are different Workers.
if (origin === site) {
  // A cold response can arrive before the Worker's waitUntil cache write.
  let cached = false;
  for (const wait of [0, 300, 1200]) {
    if (wait) await delay(wait);
    const { response, body } = await get("/tech-london", {}, publicEdge);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("x-ezjobs-source"), "public-browse");
    assert.ok(!response.headers.has("set-cookie"));
    const { items } = JSON.parse(body);
    assert.equal(items.length, 40);
    for (const role of items.filter(r => r.locked)) checkRestricted(role);
    if (wait && response.headers.get("x-ezjobs-cache") === "HIT") {
      samples.push(...items);
      cached = true;
      break;
    }
  }
  assert.ok(cached, "Expected a Cloudflare browse cache hit on a repeat read");
  checks.push("Cloudflare serves a cached, redacted public browse page");
}
result = await get("/api/catalogue?city=london&map=1");
assert.equal(result.response.status, 200);
const map = JSON.parse(result.body);
assert.ok(map.items.length > 300 && map.items.length <= 500);
assert.ok(gzipSync(result.body).length < 150 * 1024);
checks.push("City map payload is bounded below 150 KiB gzip");
const role = samples.find(item => !item.locked && item.source_url);
assert.ok(role, "Need a free role to verify the employer link");
result = await get("/api/catalogue?id=" + encodeURIComponent(role.id));
assert.equal(result.response.status, 200);
assert.equal(JSON.parse(result.body).id, role.id);
assert.equal(JSON.parse(result.body).source_url, role.source_url);
assert.ok(role.source_url.startsWith("https://"));
checks.push("On-demand job detail retains the exact employer posting");
const preview = samples.find(item => item.locked);
assert.ok(preview, "Need a restricted role to verify the public preview");
const id = encodeURIComponent(preview.id);
result = await get("/api/catalogue?id=" + id);
assert.equal(result.response.status, 402);
assert.equal(result.response.headers.get("cache-control"), "no-store");
checkRestricted(JSON.parse(result.body));
result = await get("/job/" + id);
assert.equal(result.response.status, 200);
assert.ok(result.body.includes('rel="canonical" href="' + site + '/job/' + id + '"'));
assert.ok(result.body.includes('href="/?job=' + id + '">Unlock with a pass'));
assert.ok(!result.body.includes('"@type":"JobPosting"'));
assert.ok(!result.body.includes("Apply on employer site"));
checks.push("The restricted detail API enforces access while its public job page loads");
result = await get("/api/catalogue?cursor=invalid-json");
assert.equal(result.response.status, 400);
assert.equal(result.response.headers.get("cache-control"), "no-store");
checks.push("Invalid public search is rejected without caching");
result = await get("/api/ingest");
assert.equal(result.response.status, 401);
checks.push("Anonymous collection is denied");
result = await get("/api/health");
assert.equal(result.response.status, 401);
assert.equal(result.response.headers.get("cache-control"), "no-store");
checks.push("Anonymous health reads are denied and never cached");
// The normal release check is read-only, even with the operator environment loaded.
if (process.argv.includes("--collect")) {
  assert.ok(process.env.CRON_SECRET, "Configure operator access first.");
  result = await get("/api/ingest", {
    Authorization: "Bearer " + process.env.CRON_SECRET,
  });
  assert.equal(result.response.status, 200);
  const collection = JSON.parse(result.body);
  assert.ok(collection.claimed <= 12);
  checks.push("Authorised collection is bounded and returns a healthy result");
}
await fs.mkdir("test-results/production", { recursive: true });
await fs.writeFile(
  "test-results/production/deployment-verification.json",
  JSON.stringify(
    {
      origin,
      checks,
      roles: roles.total,
      mapLocations: map.items.length,
      timings,
    },
    null,
    2,
  ),
);
console.log(
  JSON.stringify(
    {
      checks: checks.length,
      roles: roles.total,
      mapLocations: map.items.length,
      timings,
    },
    null,
    2,
  ),
);
