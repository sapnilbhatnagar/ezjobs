// Run on the built site before publishing. The four more specific routes
// remain on ezjobs-index, so only their URL coverage is checked here.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { readDirectorySnapshots } from "../../scripts/seo/directory-urls.mjs";

const site = "https://www.ezjobs.company";
const indexRoute = /^\/(?:jobs|job\/|role\/|mcp)/;
const read = file => readFileSync(resolve("dist", file), "utf8");
function paths(xml) {
  const found = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => {
    assert(url.startsWith(site + "/"), "Unexpected sitemap host");
    return new URL(url).pathname;
  });
  assert(found.length, "Empty sitemap");
  return found;
}
async function live(path) {
  const response = await fetch(site + path, { redirect: "error", signal: AbortSignal.timeout(20000) });
  assert.equal(response.status, 200, path);
  return response;
}
const built = new Set(paths(read("sitemap.xml")));
const main = await live("/sitemap.xml");
for (const path of paths(await main.text())) assert(built.has(path), "Missing " + path);
for (const path of built) {
  if (indexRoute.test(path)) continue;
  const html = read((path === "/" ? "index" : path.slice(1)) + ".html");
  assert(html.includes("<title>"), "Missing title on " + path);
  for (const [, json] of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g))
    JSON.parse(json);
}
for (const { version, urls } of await readDirectorySnapshots(live, { compareFresh: true })) {
  assert(version, "Missing job sitemap version");
  assert(urls.includes(site + "/jobs") && urls.some(url => url.startsWith(site + "/job/")), "Incomplete job sitemap");
  for (const url of urls) assert(indexRoute.test(new URL(url).pathname), "Unrouted address " + url);
  console.log("Verified sitemap coverage", { main: built.size, jobs: urls.length, version });
}
