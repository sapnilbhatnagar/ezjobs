import assert from "node:assert/strict";
import { internationalPairs } from "../../shared/searchPilot.ts";

const origin = "https://www.ezjobs.company";
const revised = process.argv.includes("--revised");
const parents = new Map();
async function read(path) {
  const start = performance.now();
  const response = await fetch(origin + path, {redirect:"error", headers:{"user-agent":"EzJobs-SEO-Check/1.0"}, signal:AbortSignal.timeout(15000)});
  const html = await response.text();
  assert.equal(response.status, 200, path);
  assert.deepEqual([...html.matchAll(/rel="canonical" href="([^"]+)"/g)].map(m => m[1]), [origin + path]);
  assert(!/noindex/i.test(response.headers.get("x-robots-tag") || ""), path);
  return { html, ms: Math.round(performance.now() - start) };
}
for (const [page, control] of internationalPairs) {
  const parent = page.split("/").slice(0,3).join("/");
  if (!parents.has(parent)) parents.set(parent, (await read(parent)).html);
  for (const path of [page, control]) {
    const {html, ms} = await read(path);
    assert(parents.get(parent).includes('href="' + path + '"'), path);
    const jobs = Number(html.match(/"numberOfItems":(\d+)/)?.[1]);
    assert(jobs > 0, path);
    if (revised) assert.equal(html.includes('data-international'), page === path, path);
    console.log([path, parent, jobs, ms, html.match(/<title>(.*?)<\/title>/)?.[1]].join("\t"));
  }
}
