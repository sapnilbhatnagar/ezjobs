import { verificationTarget } from "./verificationTarget.ts";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { gzipSync } from "node:zlib";
const origin = process.env.PREVIEW_URL ?? "https://www.ezjobs.company",
  checks = [],
  timings = [];
async function get(path, headers = {}) {
  const start = performance.now(),
    response = await fetch((headers.Authorization ? verificationTarget(origin) : origin) + path, {
      redirect: "error",
      headers,
      signal: AbortSignal.timeout(path === "/api/ingest" ? 55000 : 15000),
    }),
    body = await response.text();
  timings.push({
    path,
    status: response.status,
    ms: Math.round(performance.now() - start),
    gzipBytes: gzipSync(body).length,
    edgeCache: response.headers.get("x-vercel-cache"),
  });
  return { response, body };
}
const local = await fs.readFile("dist/index.html", "utf8"),
  // Static map HTML and fallback app routes share the shell. Only home
  // requires the conditional Job List downloads.
  assets = (html) => [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map(m => m[1]),
  shell = local.replace(/<script>[^]*?<\/script>/g, "");
for (const route of ["/", "/login", "/map", "/tracker", "/account/reset"]) {
  const { response, body } = await get(route);
  assert.equal(response.status, 200);
  for (const asset of assets(route === "/" ? local : shell))
    assert.ok(body.includes(asset), "Deployment asset mismatch: " + route);
}
checks.push("All five public routes serve the verified frontend build");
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
assert.ok(roles.total > 4000);
assert.ok(roles.next_cursor);
assert.ok(/public/.test(result.response.headers.get("cache-control") ?? ""));
assert.ok(!result.response.headers.has("set-cookie"));
checks.push(
  "Live bounded catalogue is public-cacheable without account cookies",
);
const repeated = await get("/api/catalogue?city=london&limit=40");
assert.equal(repeated.response.status, 200);
assert.ok(
  ["HIT", "STALE"].includes(repeated.response.headers.get("x-vercel-cache")),
  "Expected a shared cache response",
);
checks.push("Shared catalogue cache serves a repeated query");
result = await get("/api/catalogue?city=london&map=1");
assert.equal(result.response.status, 200);
const map = JSON.parse(result.body);
assert.ok(map.items.length > 300 && map.items.length <= 500);
assert.ok(gzipSync(result.body).length < 150 * 1024);
checks.push("City map payload is bounded below 150 KiB gzip");
const role = roles.items[0];
result = await get("/api/catalogue?id=" + encodeURIComponent(role.id));
assert.equal(result.response.status, 200);
assert.equal(JSON.parse(result.body).id, role.id);
assert.ok(JSON.parse(result.body).source_url.startsWith("https://"));
checks.push("On-demand job detail retains the exact employer posting");
result = await get("/api/catalogue?cursor=invalid-json");
assert.equal(result.response.status, 400);
assert.equal(result.response.headers.get("cache-control"), "no-store");
checks.push("Invalid public search is rejected without caching");
result = await get("/api/ingest");
assert.equal(result.response.status, 401);
checks.push("Anonymous collection is denied");
if (process.env.CRON_SECRET) {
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
