import { readDirectoryUrls } from "./directory-urls.mjs";
import assert from "node:assert/strict";
const host = process.env.SEO_ORIGIN || "https://www.ezjobs.company";
const origin = "https://www.ezjobs.company";
async function read(path) {
  const r = await fetch(host + path, { signal: AbortSignal.timeout(25000) });
  assert.equal(r.status, 200, path);
  const text = await r.text();
  if (
    path.startsWith("/job/") ||
    (path.startsWith("/jobs/") && !path.startsWith("/jobs/sitemap/")) ||
    path === "/jobs"
  ) {
    assert.ok(
      text.includes('rel="canonical" href="' + origin + path + '"'),
      path,
    );
    assert.ok(!text.includes("Company #"));
    const schema = [JSON.parse(
      text.match(
        /<script type="application\/ld\+json">([^]*?)<\/script>/,
      )?.[1] || "null",
    )].flat()[0];
    assert.ok(schema?.url === origin + path);
    if (path.startsWith("/job/"))
      if (text.includes("Unlock with a pass")) {
        assert.equal(schema["@type"], "WebPage");
        assert.ok(!text.includes("Apply on employer site"));
      } else assert.ok(text.includes("Apply on employer site"));
    else assert.equal(schema["@type"], "CollectionPage");
  }
  return text;
}
const pages = (await readDirectoryUrls(read)).map(url=>new URL(url).pathname);
assert.equal(pages.length, new Set(pages).size);
const jobs = pages.filter((p) => p.startsWith("/job/"));
assert.ok(jobs.length > 0);
const hub = await read("/jobs");
assert.match(hub, /href="\/(?:job|role)\//);
const paths = [
  "/jobs/remote",
  pages.find(p => p.startsWith("/jobs/remote/")),
  pages.find(p => p.endsWith("/hybrid")),
  "/jobs/page/2",
  pages.find((p) => p.startsWith("/jobs/") && p.split("/").length === 5),
  jobs[0],
  jobs.at(-1),
];
for (const path of paths.filter(Boolean)) await read(path);
assert.equal((await fetch(host + "/job/unpublished-test-id")).status, 404);
console.log({
  collections: pages.length - jobs.length,
  indexableJobs: jobs.length,
  checks: paths,
});
