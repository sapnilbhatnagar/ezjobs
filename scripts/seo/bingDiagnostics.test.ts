import { execFileSync } from "node:child_process";
import { expect, it } from "vitest";
import { guidePaths } from "../../shared/analytics.ts";
import { site } from "../../shared/marketing.ts";
import { internationalPairs, internationalRevision, resultPages, resultRevision } from "../../shared/searchPilot.ts";
import { bingDate, bingDiagnostics, bingEdge, trialPage } from "./bingDiagnostics.ts";

const date = (day: number) => `/Date(${Date.UTC(2026, 11, day)})/`;

it("reports Bing indexing changes and traffic over independently measured dates", () => {
  const result = bingDiagnostics([], [
    { Date: date(26), InIndex: 244 }, { Date: date(25), InIndex: 97 }, { Date: date(27), InIndex: null },
  ], [], null, "secret", [
    { Date: date(25), Impressions: 2, Clicks: 0, Url: "secret" },
    { Date: date(23), Impressions: 3 }, { Date: date(23), Impressions: 3, Clicks: -1 },
    { Date: date(24), Impressions: "secret" }, { Date: "bad", Impressions: 50 },
  ]);
  expect(result.indexChange).toEqual({ since: "2026-12-25", difference: 147 });
  expect(result.impressions).toEqual({ start: "2026-12-23", end: "2026-12-25", days: 2, total: 5 });
  expect(result.clicks).toEqual({ start: "2026-12-25", end: "2026-12-25", days: 1, total: 0 });
  expect(JSON.stringify(result)).not.toContain("secret");
  expect(bingDiagnostics([], [], [], null)).toMatchObject({ indexChange: null, impressions: null, clicks: null });
});

it("keeps Bing's aggregate metrics separate when no URL issues are returned", () => {
  const result = bingDiagnostics([], [
    { Date: date(24), CrawlErrors: 34, Code4xx: 17, Code5xx: 0, BlockedByRobotsTxt: 17 },
    { Date: date(21), CrawlErrors: 0, Code4xx: 0, BlockedByRobotsTxt: 17 },
    { Date: "unknown" },
  ], [], { DailyQuota: 0, MonthlyQuota: 600 });
  expect(result.history.map(row => row.crawlErrors)).toEqual([0, 34]);
  expect(result.latest).toMatchObject({ day: "2026-12-24", crawlErrors: 34, robots: 17, http4xx: 17, http5xx: 0 });
  expect(result.quotaRemaining).toEqual({ daily: 0, monthly: 600 });
  expect(result.urlIssues).toBe(0);
  expect(result.publicIssues).toEqual([]);
  expect(bingDate("/Date(99999999999999999999)/")).toBeNull();
});

it("reads the numeric Issues field from Bing independently of the status code", () => {
  const result = bingDiagnostics([], [], [
    { Url: site + "/jobs", HttpCode: 200, Issues: 32 },
    { Url: site + "/about", HttpCode: 0, Issues: 64 },
    { Url: site + "/pricing", HttpCode: 0, Issues: 4 | 16 },
    { Url: site + "/map", Issues: 256 },
  ], null);
  expect(result.issueRowsByCategory).toEqual({ malware: 1, robots: 1, "http4xx+robots": 1, timeout: 1 });
});

it("groups issue rows, keeps the newest example per status, and counts each public path once", () => {
  const result = bingDiagnostics([], [], [
    { Url: site + "/job/example-1?ref=test", HttpCode: 404, Date: date(21) },
    { Url: site + "/job/example-1", HttpStatus: "404", Date: date(24) },
    { Url: site + "/job/example-1", HttpStatus: 429 },
    { Url: site + guidePaths[0], IssueType: "BlockedByRobotsTxt" },
    { Url: site + "/jobs/sitemap/0", HttpStatusCode: 410 },
    { Url: site + "/jobs-sitemap-13.xml", StatusCode: 503 },
  ], null);
  expect(result.quotaRemaining).toEqual({ daily: null, monthly: null });
  expect(result.issueRowsByCategory).toEqual({ http4xx: 4, robots: 1, http5xx: 1 });
  expect(result.distinctPublicPaths).toBe(4);
  expect(result.publicIssues).toHaveLength(5);
  expect(result.publicIssues[0]).toEqual({ path: "/job/example-1", day: "2026-12-24", category: "http4xx", status: 404 });
});

it("does not reveal credentials, queries, private routes, other hosts, or arbitrary response text", () => {
  const hidden = ["/admin", "/tracker", "/api/discovery", "/account", "/role/hidden", "/?job=secret", "/jobs/secret",
    "/guides/private", "/jobs/%40private"].map(path => site + path);
  hidden.push("https://outside.invalid/jobs", "https://www.ezjobs.company.invalid/jobs", "https://secret@ezjobs.company/jobs");
  const result = bingDiagnostics(
    [{ Url: site + "/sitemap.xml", Status: "secret", UrlCount: "secret" }],
    [{ Date: date(23), InIndex: "secret" }],
    [...hidden, site + "/jobs/role/backend-engineer?key=secret#secret"].map(Url =>
      ({ Url, HttpStatus: "secret", IssueType: "secret", Message: "secret" })),
    { DailyQuota: -1, MonthlyQuota: "secret" }, "secret");
  expect(result.withheldRows).toBe(hidden.length);
  expect(result.publicIssues.map(row => row.path)).toEqual(["/jobs/role/backend-engineer"]);
  expect(JSON.stringify(result)).not.toMatch(/secret|private|invalid|\?|\/admin|\/tracker/);
});

it("bounds the listing while reporting all distinct paths", () => {
  const result = bingDiagnostics([], [], Array.from({ length: 45 }, (_, i) => ({ Url: site + "/job/role-" + i })), null);
  expect(result.publicIssues).toHaveLength(30);
  expect(result.distinctPublicPaths).toBe(45);
  expect(result.omittedExamples).toBe(15);
});

it.each(["", "--trial", "--international"])("keeps Bing reports read-only, separate and free of credentials (%s)", (mode) => {
  const mock = `
    import timers from "node:timers/promises";
    import { syncBuiltinESMExports } from "node:module";
    let waits = 0, lookups = 0;
    timers.setTimeout = async ms => { if (ms < 7000) process.exit(98); waits++; };
    syncBuiltinESMExports();
    process.argv = [process.execPath, "bing.mjs", ...${JSON.stringify(mode ? [mode] : [])}];
    process.env.BING_WEBMASTER_KEY = 'hidden-key';
    const routes = ${JSON.stringify(["/guides", ...guidePaths])};
    globalThis.fetch = async (url, options) => {
      if (options.method || options.body) process.exit(99);
      if (String(url) === '${site}/sitemap.xml') return new Response('<urlset>' + routes.map(route =>
        '<url><loc>${site}' + route + '</loc><lastmod>2025-01-01</lastmod></url>').join('') + '</urlset>');
      if (String(url).includes('GetUrlSubmissionQuota')) throw Error('hidden-key');
      if (String(url).includes('GetUrlInfo')) {
        if (waits !== lookups++) process.exit(97);
        return Response.json({ d: { Url: url.searchParams.get('url'), LastCrawledDate: '${date(31)}' } });
      }
      if (String(url).includes('GetFeeds')) return Response.json({ d: [{
        Status:'Success', Submitted:'/Date(1000)/', LastCrawled:'/Date(1000)/', Url:'${site}/sitemap.xml', UrlCount:1 }] });
      return Response.json({ d: [] });
    };
    await import('./scripts/seo/bing.mjs');
  `;
  const output = execFileSync(process.execPath, ["--input-type=module", "-e", mock], { encoding: "utf8" });
  const report = JSON.parse(output);
  expect(report).toMatchObject({ staticUrls: guidePaths.length + 1, quotaRemaining: { daily: null, monthly: null } });
  expect(output).not.toContain("hidden-key");
  if (mode === "--international") {
    expect(report.trialPages).toEqual(internationalPairs.flatMap(([revised, comparison], i) => [
      { pair: i + 1, group: "revised", path: revised, revision: internationalRevision, lastCrawl: "2026-12-31", afterRevisionDay: true, traffic: null },
      { pair: i + 1, group: "comparison", path: comparison, revision: null, lastCrawl: "2026-12-31", afterRevisionDay: null, traffic: null },
    ]));
  } else if (mode === "--trial") {
    expect(report.trialPages).toHaveLength(resultPages.length + 2);
    expect(report.trialPages.slice(0, -2)).toMatchObject(resultPages.map(path => ({ path, revision: resultRevision })));
    expect(report.trialPages.at(-1).revision).toBeNull();
  } else expect(report.trialPages).toBeUndefined();
});

it("limits the optional edge check to verified Bingbot errors for six UTC dates on www", async () => {
  const calls: { url: string; init?: RequestInit }[] = [];
  const group = (path: string, status: number, count = 1, userAgent = "Mozilla/5.0 bingbot", verified = "Search Engine Crawler") => ({
    count, dimensions: { date: "2026-12-21", edgeResponseStatus: status, clientRequestPath: path, userAgent, verifiedBotCategory: verified },
  });
  const report = await bingEdge("private-token", Date.UTC(2026, 11, 25, 20), async (url, init) => {
    calls.push({ url: String(url), init });
    if (calls.length === 1) return Response.json({ result: [{ id: "a".repeat(32) }] });
    return Response.json({ data: { viewer: { zones: [{ bad: [
      group("/job/example?key=private-token", 429, 3), group("/jobs/japan/tokyo", 503),
      group("/api/hidden", 404, 2), group("/jobs/private-token", 404),
      group("/jobs", 403, 5, "Googlebot"), group("/jobs", 403, 8, "bingbot", ""),
      group("/jobs", 403, 2, "EzJobs-SEO-Check/1 bingbot"),
    ] }] } } });
  });
  expect(calls.map(c => c.url)).toEqual(["https://api.cloudflare.com/client/v4/zones?name=ezjobs.company", "https://api.cloudflare.com/client/v4/graphql"]);
  for (const { init } of calls) {
    expect(init?.redirect).toBe("error");
    expect(init?.signal).toBeInstanceOf(AbortSignal);
  }
  const query = JSON.parse(String(calls[1].init?.body)).query;
  for (const expected of ['datetime_geq:"2026-12-20T00:00:00Z"', 'datetime_leq:"2026-12-25T20:00:00.000Z"',
    'clientRequestHTTPHost:"www.ezjobs.company"', 'verifiedBotCategory_neq:""', 'edgeResponseStatus_geq:400',
    'userAgent_like:"%bingbot%"', 'limit:300']) expect(query).toContain(expected);
  expect(query).not.toMatch(/mutation|private-token/);
  expect(report.requestsByStatus).toEqual({ 429: 3, 503: 1, 404: 3 });
  expect(report.withheldRequests).toBe(3);
  expect(report.publicErrors.map(row => row.path)).toEqual(["/job/example", "/jobs/japan/tokyo"]);
  expect(JSON.stringify(report)).not.toMatch(/private-token|Mozilla|hidden|\?|a{32}/);
});

it("does not log raw Cloudflare responses or mistake partial analytics for zero failures", async () => {
  for (const read of [
    () => { throw Error("private-token"); },
    () => Response.json({ result: [{ id: "invalid" }] }),
    () => Response.json({ result: [{ id: "a".repeat(32) }], errors: [{ message: "private-token" }] }),
    () => Response.json({ result: [{ id: "a".repeat(32) }] }),
  ]) await expect(bingEdge("private-token", Date.now(), async () => read()))
    .rejects.toThrow(/^Could not verify Cloudflare Bingbot analytics$/);
});

it("separates dated Bing trial crawls from exact page traffic and missing data", () => {
  const path = "/jobs/role/php-developer", revision = "2026-12-27";
  const stats = [
    { Query: site + path + "?key=secret", Date: date(28), Impressions: 9 },
    { Query: site + path, Date: date(26), Impressions: 1, Clicks: 0 },
    { Query: site + path, Date: "invalid", Impressions: 7 },
  ];
  expect(trialPage(path, revision, { LastCrawledDate: date(28) }, stats)).toEqual({
    path, revision, lastCrawl: "2026-12-28", afterRevisionDay: true,
    traffic: [{ day: "2026-12-26", impressions: 1, clicks: 0 }],
  });
  expect(trialPage(path, revision, { LastCrawledDate: date(27) }, [])).toMatchObject({ afterRevisionDay: false, traffic: null });
  expect(trialPage(path, revision, { LastCrawledDate: "/Date(-62135596800000)/" }, [])).toMatchObject({
    lastCrawl: null, afterRevisionDay: null, traffic: null,
  });
  expect(trialPage(path, null, { LastCrawledDate: date(28) }, [])).toMatchObject({ afterRevisionDay: null });
});
