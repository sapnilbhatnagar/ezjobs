// Render one read-only snapshot locally. No per-listing production requests.
import assert from "node:assert/strict";
import { directory, collection, sitemap, origin } from "../../server/discovery.ts";
import { pilotPaths } from "../../shared/searchPilot.ts";
import { directoryRows } from "../../api/discovery.ts";
import { serviceRpc } from "../../server/serviceRpc.ts";
import { readDirectoryUrls } from "./directory-urls.mjs";

const at = new Date();
const d = directory(await directoryRows(at), await serviceRpc("ezjobs_directory_cities", {}), at);
const listed = await readDirectoryUrls(async path =>
  sitemap(d, path === "/jobs-sitemap.xml" ? undefined : Number(path.match(/-(\d+)\.xml$/)[1])));
assert.equal(new Set(listed).size, listed.length);
const depths = new Map([["/jobs", 0]]);
const broken = new Set();
let pages = 0;
for (const [path, depth] of depths) {
  if (path.startsWith("/job/")) {
    if (!d.roles.has(path.slice(5))) broken.add(path);
    continue;
  }
  assert.ok(++pages <= 2000, "Collection crawl budget exceeded");
  const html = collection(d, path);
  if (!html?.includes('rel="canonical" href="' + origin + path + '"')) {
    broken.add(path);
    continue;
  }
  if (pilotPaths.includes(path)) {
    const jobs = d.pages.get(path).jobs;
    assert.ok(jobs.length >= 10 && new Set(jobs.map(j => j.company_id)).size >= 3);
    assert.ok(html.includes("<title>" + jobs.length + " "));
    console.log(path, jobs.length, "roles", new Set(jobs.map(j => j.company_id)).size, "companies");
  }
  for (const [, link] of html.matchAll(/<a\b[^>]* href="(\/jobs?\/[a-z0-9/-]+)"/g)) {
    if (!depths.has(link)) depths.set(link, depth + 1);
  }
}
const missing = listed.filter(url => !depths.has(new URL(url).pathname));
console.log({ listed: listed.length, pages, jobs: d.roles.size, missing: missing.length,
  broken: broken.size, maxDepth: Math.max(...depths.values()) });
for (const path of pilotPaths) assert.ok(depths.has(path), path);
assert.deepEqual([...broken].slice(0, 5), []);
assert.deepEqual(missing.slice(0, 5), []);
