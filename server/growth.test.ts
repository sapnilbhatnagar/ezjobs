import { audience, visitorSummary } from "./posthogRead";
import { serviceRpc } from "./serviceRpc";
import { afterEach, expect, it, vi } from "vitest";
import type { IncomingMessage, ServerResponse } from "node:http";
import handler from "../api/admin";
import { checkPage } from "../src/lib/checkPilot";
import { growthSummary, searchLandings } from "./growth";
import { guidePaths } from "../shared/analytics";
import { pilotPaths, trackedCollections } from "../shared/searchPilot";
import { userRpc } from "./session";

vi.mock("./serviceRpc", () => ({ serviceRpc: vi.fn(async () => ["00000000-0000-4000-8000-000000000001"]) }));
vi.mock("./session", () => ({
  sameOrigin: () => true,
  sessionUser: async () => ({ authorization: "Bearer synthetic" }),
  userRpc: vi.fn(),
}));
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.clearAllMocks(); });

it.each(["growth", "landings", "visitors", "search", "plan", "templates"])("blocks %s queries before any external read for non-admins", async (view) => {
  const get = vi.fn();
  vi.stubGlobal("fetch", get);
  vi.mocked(userRpc).mockResolvedValue(false);
  const res = { statusCode: 0, end: vi.fn(), setHeader: vi.fn() };
  await handler({method:"GET",url:"/api/admin?view=" + view} as IncomingMessage,res as unknown as ServerResponse);
  expect(res.statusCode).toBe(403);
  expect(res.setHeader).toHaveBeenCalledWith("Cache-Control","no-store");
  expect(get).not.toHaveBeenCalled();
});

it("serves the original browser draft templates only after admin confirmation", async () => {
  vi.mocked(userRpc).mockResolvedValue(true);
  const res = { statusCode: 0, end: vi.fn(), setHeader: vi.fn() };
  await handler({ method: "GET", url: "/api/admin?view=templates" } as IncomingMessage, res as unknown as ServerResponse);
  expect(res.statusCode).toBe(200);
  const templates = JSON.parse(res.end.mock.calls[0][0]);
  expect(Object.keys(templates)).toHaveLength(3);
  expect(templates.directory.body).toContain("£3.99");
  expect(templates.reddit.link).toContain("/guides/uk-job-work-patterns");
});

it("only returns approved public landing pages from a single bounded query for confirmed admins", async () => {
  vi.stubEnv("CLOUDFLARE_ANALYTICS_TOKEN", "");
  vi.stubEnv("POSTHOG_PERSONAL_API_KEY","synthetic");
  const read = vi.fn(async (_url: string, init: RequestInit) => {
    const query = JSON.parse(String(init.body)).query.query as string;
    for (const path of ["/", "/map", "/jobs", "/job", "/auto-apply", ...guidePaths, ...trackedCollections]) expect(query).toContain("'" + path + "'");
    expect(query).toContain("limit " + (5 + guidePaths.length + trackedCollections.length));
    expect(query).toContain("consent_verification");
    expect(query).toContain("properties.source_evidence in ('referrer','both')");
    expect(query).toContain("interval 13 day");
    return Response.json({ results: [
      [pilotPaths[1], 5, 4, 0, 7, 1, 2, 3, 1, 1, 1, 1, 1, 0, ...Array(16).fill(0)],
      [guidePaths[0], 2, 0, 1, 1, 0],
      [guidePaths[0] + "?private", 1, 1, 0, 0, 0],
      ["/guides", 8, 5, 0, 0, 0],
    ] });
  });
  vi.stubGlobal("fetch", read);
  vi.mocked(userRpc).mockResolvedValue(true);
  const res = { statusCode: 0, end: vi.fn(), setHeader: vi.fn() };
  await handler({ method: "GET", url: "/api/admin?view=landings" } as IncomingMessage, res as unknown as ServerResponse);
  expect(res.statusCode).toBe(200);
  expect(res.setHeader).toHaveBeenCalledWith("Cache-Control", "no-store");
  expect(read).toHaveBeenCalledTimes(1);
  expect(JSON.parse(res.end.mock.calls[0][0])).toMatchObject({ status: "connected", pages: [
    { path: pilotPaths[1], visitors: 5, search: 4, ai: 0, previews: 7, checkouts: 1,
      channels: [{source:"chatgpt", visitors:2, saves:1, purchases:1, lifetime:0}, {source:"bing", visitors:0}, {source:"google", visitors:0}] },
    { path: guidePaths[0], visitors: 2, search: 0, ai: 1, previews: 1, checkouts: 0 },
  ] });
});

it("keeps a disconnected or failed landing report separate from an empty result", async () => {
  vi.stubEnv("CLOUDFLARE_ANALYTICS_TOKEN", "");
  const read = vi.fn().mockRejectedValueOnce(Error()).mockResolvedValueOnce(Response.json({ results: [] }));
  vi.stubGlobal("fetch", read);
  vi.stubEnv("POSTHOG_PERSONAL_API_KEY", "");
  expect(await searchLandings()).toEqual({status: "disconnected"});
  expect(read).not.toHaveBeenCalled();
  vi.stubEnv("POSTHOG_PERSONAL_API_KEY", "synthetic");
  expect(await searchLandings()).toMatchObject({status: "unavailable"});
  expect(await searchLandings()).toEqual({ status: "connected", pages: [] });
});

it("separates referrals and fills quiet days",async () => {
  vi.stubEnv("SUPABASE_URL","https://example.test");
  vi.stubEnv("SUPABASE_SECRET_KEY","synthetic");
  vi.stubEnv("POSTHOG_PERSONAL_API_KEY","synthetic");
  const today = new Date().toISOString().slice(0,10);
  vi.stubGlobal("fetch",vi.fn(async (url:string, init: RequestInit) => {
    if (url.endsWith("/world-index-private/current.json"))
      return Response.json({created:Date.now(),stats:{candidates:17,enabled:8,successful:7}});
    if (url.includes("posthog.com")) {
      const query = JSON.parse(String(init.body)).query.query;
      return Response.json({results:query.includes("max(timestamp)") ? [[1,2,2,3,3,6,3,9,5,15,0,1798761600]] : query.includes("uniqExactIf") ?
        [["reddit",3,4,2,1,1,0,3,1],["bing",2,1,0,0,0,0,2,0]] : [["reddit",today,4],["bing",today,2]]});
    }
    throw Error();
  }));
  const {analytics,world}=await growthSummary();
  expect(world).toMatchObject({candidates:17,enabled:8,successful:7});
  if(analytics.status!=="connected") throw Error();
  expect(analytics.channels[0]).toMatchObject({source:"reddit",visitors:3,payments:1});
  expect(analytics.channels[0].daily).toHaveLength(14);
  expect(analytics.channels[0].daily.at(-1)?.views).toBe(4);
  expect(analytics.channels[1].visitors).toBe(0);
  expect(analytics.channels[2]).toMatchObject({source:"google",visitors:0});
  expect(analytics.channels[3]).toMatchObject({source:"bing",visitors:2});
  expect(analytics.channels[3].daily.at(-1)?.views).toBe(2);
  const queries=vi.mocked(fetch).mock.calls.filter(([url])=>String(url).includes("posthog.com")).map(([,init])=>JSON.parse(String(init?.body)).query.query);
  expect(queries).toHaveLength(3);
  expect(analytics.summary).toMatchObject({todayVisitors:1, todayViews:2, yesterdayVisitors:2, yesterdayViews:3,
    visitors:3, views:6, previousVisitors:3, previousViews:9, fortnight:5, fortnightViews:15, asOf:"2027-01-01T00:00:00.000Z", lastEvent:null});
  expect(analytics.channels[5]).toMatchObject({ source:"linkedin", visitors:0 });
  expect(analytics.channels[4]).toMatchObject({ source: "claude", visitors: 0 });
  for (const q of queries) expect(q).toContain("select distinct_id from events where timestamp >=");
  expect(queries[0]).toContain("toUnixTimestamp(now())");
  expect(queries[0]).toContain("interval 1 day and timestamp < toStartOfDay(now(), 'UTC')");
  expect(queries[0]).toContain("timestamp < toStartOfDay(now(), 'UTC') - interval 6 day");
  for (const q of queries.slice(1)) expect(q).toContain("in ('reddit','chatgpt','google','bing','claude','linkedin','perplexity')");
  expect(queries[2]).toContain("limit 98");
});

it("distinguishes missing credentials and query errors from zero visits", async () => {
  vi.stubGlobal("fetch",vi.fn().mockRejectedValue(Error()));
  vi.stubEnv("POSTHOG_PERSONAL_API_KEY","");
  expect((await growthSummary()).analytics.status).toBe("disconnected");
  vi.stubEnv("POSTHOG_PERSONAL_API_KEY","synthetic");
  expect((await growthSummary()).analytics.status).toBe("unavailable");
});

it("requires a valid report time even when all visitor counts are zero", async () => {
  const zero = Array(11).fill(0);
  vi.stubGlobal("fetch", vi.fn()
    .mockResolvedValueOnce(Response.json({ results: [zero] }))
    .mockResolvedValueOnce(Response.json({ results: [[...zero, 0]] }))
    .mockResolvedValueOnce(Response.json({ results: [[...zero, 1798761600]] })));
  await expect(audience("from events")).rejects.toThrow("missing_audience");
  await expect(audience("from events")).rejects.toThrow("missing_audience");
  await expect(audience("from events")).resolves.toMatchObject({
    todayVisitors: 0, asOf: "2027-01-01T00:00:00.000Z", lastEvent: null,
  });
});

it("offers an EU report without sending a visitor ID, a credential or a request to PostHog", async () => {
  vi.stubEnv("POSTHOG_PERSONAL_API_KEY", "");
  vi.stubGlobal("fetch", vi.fn());
  const report = await visitorSummary();
  if (report.configured) throw Error();
  const url = new URL(report.link);
  expect(url.origin).toBe("https://eu.posthog.com");
  expect(url.pathname).toBe("/project/" + report.project + "/sql");
  const query = new URLSearchParams(url.hash.slice(1)).get("q");
  expect(query).toMatch(/^SELECT .*day_utc.*visitors.*page_views.*bing_visitors.*google_visitors/);
  expect(query).toContain("interval 13 day");
  expect(query).toContain("properties.page='/admin'");
  expect(query).toContain("consent_verification");
  expect(query).toContain("limit 14");
  expect(query).not.toMatch(/00000000-|ph[xpc]_|https?:|@/);
  expect(fetch).not.toHaveBeenCalled();
  expect((await growthSummary()).analytics).toEqual({ status: "disconnected", link: report.link });
});

it("checks the public page without cookies and rejects incorrect canonicals", async () => {
  const path = "/jobs/united-kingdom/london/design";
  const read = vi.fn().mockResolvedValueOnce(new Response(
    `<title>37 jobs</title><link rel="canonical" href="https://www.ezjobs.company${path}"><a href="/job/real">`
  )).mockResolvedValueOnce(new Response('<title>37 jobs</title><a href="/job/real">'));
  vi.stubGlobal("fetch",read);
  const signal=new AbortController().signal;
  expect((await checkPage(path,signal)).roles).toBe(37);
  expect(read).toHaveBeenCalledWith(path,expect.objectContaining({credentials:"omit"}));
  expect((await checkPage(path,signal)).roles).toBeNull();
});

it.each([
  ["MISS", "cold", "Cold read"],
  ["MISS", "warm", "Warm snapshot"],
  ["BYPASS", "fallback", "Fallback"],
  ["HIT", "cold", "Edge cache"],
  ["STALE", "cold", "Stale edge"],
  ["", "cold", "Unknown"],
])("identifies %s and %s delivery without counting cached timings as cold",async (edge,source,label)=>{
  const headers = { "x-vercel-cache":edge, "x-ezjobs-snapshot":source };
  vi.stubGlobal("fetch",vi.fn().mockResolvedValue(new Response("",{headers})));
  expect((await checkPage("/jobs",new AbortController().signal)).delivery).toBe(label);
});

it("accepts collections of role previews and reads the current Cloudflare delivery headers", async () => {
  const path = "/jobs/united-states/new-york/engineering";
  const html = `<title>1,340 Engineering jobs</title><link rel="canonical" href="https://www.ezjobs.company${path}"><a href="/role/employer-x0123">`;
  const headers = { "cf-cache-status": "HIT", "x-vercel-cache": "MISS", "x-ezjobs-delivery": "static" };
  vi.stubGlobal("fetch", vi.fn()
    .mockResolvedValueOnce(new Response(html, { headers }))
    .mockResolvedValueOnce(new Response(html, { headers: { ...headers, "cf-cache-status": "MISS" } }))
    .mockResolvedValueOnce(new Response(html, { headers: { "x-robots-tag": "noindex, follow" } }))
    .mockResolvedValueOnce(new Response(html + '<meta name="robots" content="follow, noindex">'))
    .mockResolvedValueOnce(new Response(html.replace("/role/", "/jobs/role/"))));
  const check = () => checkPage(path, new AbortController().signal);
  expect(await check()).toMatchObject({ roles: 1340, delivery: "Edge cache" });
  expect(await check()).toMatchObject({ roles: 1340, delivery: "Static" });
  for (let i = 0; i < 3; i++) expect((await check()).roles).toBeNull();
});

it("filters staff, admin pages and test traffic for every visitor query", async () => {
  vi.stubEnv("POSTHOG_PERSONAL_API_KEY", "synthetic");
  const read = vi.fn(async (_url: string, init: RequestInit) => {
    const query = JSON.parse(String(init.body)).query.query as string;
    expect(query).toContain("distinct_id not in ('00000000-0000-4000-8000-000000000001')");
    expect(query).toContain("properties.page, '') != '/admin'");
    expect(query).toContain("and (properties.page='/admin' or properties.landing_page='/admin')");
    expect(query).toContain("select distinct_id from events where timestamp >=");
    expect(query).toContain("consent_verification");
    return Response.json({results:query.includes("max(timestamp)") ? [[0,0,1,2,2,6,3,4,4,10,1797811200,1797897600]] : []});
  });
  vi.stubGlobal("fetch",read);
  const report = await visitorSummary();
  expect(report).toMatchObject({configured:true,summary:{todayVisitors:0,visitors:2,views:6,fortnight:4,asOf:"2026-12-22T00:00:00.000Z",lastEvent:"2026-12-21T00:00:00.000Z"}});
  expect(JSON.stringify(report)).not.toContain("00000000-0000-4000-8000-000000000001");
});
it("does not show unfiltered visitor data when staff filtering fails", async () => {
  vi.stubEnv("POSTHOG_PERSONAL_API_KEY","synthetic");
  vi.mocked(serviceRpc).mockRejectedValueOnce(Error("staff unavailable"));
  vi.stubGlobal("fetch",vi.fn());
  await expect(visitorSummary()).rejects.toThrow("staff unavailable");
  expect(fetch).not.toHaveBeenCalled();
});
