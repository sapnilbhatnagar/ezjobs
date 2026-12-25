// Check public HTTP responses without scripts, cookies or a signed-in session.
// These self-identified requests test routing. They cannot verify a real crawler,
// its origin IP, the search index, ranking or inclusion in any answer.
import assert from "node:assert/strict";
import { guidePaths } from "../../shared/analytics.ts";
import { checkGuideArticle, checkGuideLinks, guideDates } from "./guideDiscovery.ts";
import { blockedForSearch } from "../../server/indexNow.ts";
import { origin } from "../../server/discovery.ts";

const agents = ["Googlebot", "bingbot", "OAI-SearchBot", "ChatGPT-User", "Claude-SearchBot", "Claude-User", "PerplexityBot", "Perplexity-User"];
const host = process.env.SEO_ORIGIN || origin;
async function read(path, token = "public") {
  const response = await fetch(host + path, {
    headers: { "User-Agent": "EzJobs-SEO-Check/1.0 (route test for " + token + ")" },
    redirect: "error", signal: AbortSignal.timeout(12000),
  });
  assert.equal(response.status, 200, token + " " + path);
  assert.doesNotMatch(response.headers.get("x-robots-tag") || "", /noindex|nosnippet|none/i);
  assert.notEqual(response.headers.get("x-vercel-mitigated"), "challenge");
  return response.text();
}
const dates = guideDates(await read("/sitemap.xml"));
checkGuideLinks(await read("/llms.txt"), "/llms.txt");
const robots = await read("/robots.txt");
// The first group covers search engines and the crawlers behind answers. Crawlers that fetch the whole site at once have their own.
const groups = robots.split(/\n\s*\n/).filter(g => /^User-agent:/i.test(g));
const groupAgents = (g) => [...g.matchAll(/^User-agent:\s*(\S+)/gim)].map(m => m[1]);
assert.deepEqual(groups.map(groupAgents), [["*"], ["GPTBot", "ClaudeBot", "meta-externalagent"], ["meta-webindexer", "ShapBot"], ["AhrefsBot"]]);
assert.match(groups[0], /^Allow: \/\s*$/m);
const closed = (g) => [...g.matchAll(/^Disallow:\s*(\S+)/gim)].map(m => m[1]);
for (const route of ["/role/", "/api/", "/admin", "/account", "/tracker"]) assert.ok(groups.slice(0, 3).every(g => closed(g).includes(route)));
assert.ok(closed(groups[0]).every(path => ["/role/", "/api/", "/admin", "/account", "/tracker"].includes(path)
  || path.startsWith("/?*")), "Review new robots exclusions");
for (const file of ["sitemap.xml", "jobs-sitemap.xml"]) assert.ok(robots.includes("Sitemap: " + origin + "/" + file));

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
