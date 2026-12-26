// Check public HTTP responses without scripts, cookies or a signed-in session.
// These self-identified requests test routing. They cannot verify a real crawler,
// its origin IP, the search index, ranking or inclusion in any answer.
import { checkSearchRules } from "./searchAccess.ts";
import assert from "node:assert/strict";
import { guidePaths } from "../../shared/analytics.ts";
import { checkGuideArticle, checkGuideLinks, guideDates } from "./guideDiscovery.ts";
import { blocksSearchPreview, blockedForSearch } from "../../server/indexNow.ts";
import { origin } from "../../server/discovery.ts";
import { siteReaders } from "../../server/siteReaders.ts";

const agents = ["Googlebot", "bingbot", "OAI-SearchBot", "ChatGPT-User", "Claude-SearchBot", "Claude-User", "PerplexityBot", "Perplexity-User"];
const host = process.env.SEO_ORIGIN || origin;
if (process.argv.includes("--edge")) {
  assert.equal(host, origin, "Cloudflare measurements only cover production");
  const report = await siteReaders();
  assert.equal(report.status, "connected", "Set CLOUDFLARE_ANALYTICS_TOKEN locally to check verified traffic");
  const reader = report.readers.find(r => r.source === "chatgpt");
  assert.ok(reader);
  console.log("Cloudflare verified OpenAI HTML requests, sampled. These cannot establish citations or visitor numbers.", {
    firstObservedDay: report.since, search: reader.search, userRequested: reader.asked, training: reader.training,
    refused: reader.refusedByKind, daily: reader.daily.filter(d => d.asked || d.search),
  });
}
async function read(path, token = "public") {
  const response = await fetch(host + path, {
    headers: { "User-Agent": "EzJobs-SEO-Check/1.0 (route test for " + token + ")" },
    redirect: "error", signal: AbortSignal.timeout(12000),
  });
  assert.equal(response.status, 200, token + " " + path);
  assert.ok(!blocksSearchPreview(response.headers.get("x-robots-tag")), token + " blocked preview " + path);
  assert.notEqual(response.headers.get("x-vercel-mitigated"), "challenge");
  assert.doesNotMatch(response.headers.get("cf-mitigated") || "", /challenge/i);
  return response.text();
}
const dates = guideDates(await read("/sitemap.xml"));
checkGuideLinks(await read("/llms.txt"), "/llms.txt");
checkSearchRules(await read("/robots.txt"));

// A fresh list may consist entirely of wide /role/ previews. Those are
// deliberately excluded from search. Pick a /job/ from a published sitemap.
const files = [...(await read("/jobs-sitemap.xml")).matchAll(/<loc>[^<]+(\/jobs-sitemap-\d+\.xml)<\/loc>/g)];
let job;
// Job files follow the list files and precede the salary files.
for (const [, file] of files.reverse()) {
  job = (await read(file)).match(/<loc>[^<]+(\/job\/[a-z0-9-]+)<\/loc>/)?.[1];
  if (job) break;
}
assert.ok(job, "No public job in the published sitemaps");
const path = "/jobs/remote", role = "/jobs/role/software-engineer", guide = "/guides";
const articles = process.argv.includes("--all-guides") ? guidePaths : ["/guides/data-analyst-engineer-scientist"];
for (const agent of agents) {
  for (const route of ["/", path, role, job, guide, "/auto-apply", ...articles]) {
    const html = await read(route, agent);
    assert.ok(html.includes('rel="canonical" href="' + origin + route + '"'), agent + " canonical " + route);
    assert.ok(!blockedForSearch(html), agent + " indexing " + route);
    assert.ok(/<h1[ >]/.test(html), agent + " missing heading " + route);
    if (route === "/") assert.ok(html.includes('href="/jobs"'));
    if (route === path || route === role) assert.match(html, /href="\/(job|role)\//);
    if (route === "/" || route === guide) checkGuideLinks(html, route);
    if (articles.includes(route)) checkGuideArticle(html, route, dates.get(route));
    if (route === job) assert.match(html, /Apply on employer site|Unlock with a pass/);
  }
  console.log(agent, "route check passed for homepage, remote jobs, role list, sitemap job, guides, Auto Apply and", articles.length, "articles");
}

// A tracking parameter can change the CDN route. A marked test is excluded
// from arrival counts and must still get the clean canonical and the answer.
for (const route of ["/", "/jobs/remote/tech", "/guides/english-speaking-jobs-europe", job]) {
  const html = await read(route + "?utm_source=chatgpt.com");
  assert.ok(html.includes('rel="canonical" href="' + origin + route + '"'), "Tagged canonical " + route);
  assert.ok(!blockedForSearch(html) && /<h1[ >]/.test(html), "Tagged preview " + route);
  if (route.startsWith("/guides/")) checkGuideArticle(html, route, dates.get(route));
  if (route.startsWith("/jobs/")) assert.match(html, /href="\/(job|role)\//);
  if (route === job) assert.match(html, /Apply on employer site|Unlock with a pass/);
}
console.log("ChatGPT referral checks passed for homepage, remote tech jobs, guide and vacancy");
