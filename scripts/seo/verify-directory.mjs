import { checkUnavailableJob, readDirectorySnapshots } from "./directory-urls.mjs";
import assert from "node:assert/strict";
import { blockedForSearch, blocksSearchPreview } from "../../server/indexNow.ts";
import { isIndexRole } from "../../shared/rolePath.ts";
const host = process.env.SEO_ORIGIN || "https://www.ezjobs.company";
const origin = "https://www.ezjobs.company";
async function request(path) {
  const r = await fetch(host + path, { signal: AbortSignal.timeout(25000) });
  assert.equal(r.status, 200, path);
  return r;
}
async function read(path) {
  const r = await request(path);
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
    if (path.startsWith("/job/")) {
      assert.ok(!blocksSearchPreview(r.headers.get("x-robots-tag")) && !blockedForSearch(text), path);
      if (isIndexRole(path.slice(5))) {
        assert.equal(schema["@type"], "WebPage");
        assert.ok(text.includes("data-role-preview") && text.includes("Apply on employer site"), path);
        assert.ok(!text.includes('"@type":"JobPosting"'), path);
      }
      if (text.includes("Unlock with a pass")) {
        assert.equal(schema["@type"], "WebPage");
        assert.ok(!text.includes("Apply on employer site"));
      } else assert.ok(text.includes("Apply on employer site"));
    } else assert.equal(schema["@type"], "CollectionPage");
  }
  return text;
}
const [{ version, urls }] = await readDirectorySnapshots(request);
const pages = urls.map(url=>new URL(url).pathname);
assert.equal(pages.length, new Set(pages).size);
const jobs = pages.filter((p) => p.startsWith("/job/"));
const previews = jobs.filter(path => isIndexRole(path.slice(5)));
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
  jobs.findLast(path => !isIndexRole(path.slice(5))),
  previews[0],
  previews.at(-1),
];
for (const path of new Set(paths.filter(Boolean))) await read(path);
if (previews.length) {
  const path = previews[0];
  const alias = await fetch(host + path.replace("/job/", "/role/"), { redirect: "error", signal: AbortSignal.timeout(11000) });
  assert.equal(alias.status, 200);
  assert.ok(blocksSearchPreview(alias.headers.get("x-robots-tag")));
  assert.ok((await alias.text()).includes('rel="canonical" href="' + origin + path + '"'));
}
await checkUnavailableJob(host);
console.log({
  version,
  collections: pages.length - jobs.length,
  indexableJobs: jobs.length,
  widerFreePreviews: previews.length,
  checks: paths.filter(Boolean),
});
