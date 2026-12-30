import { afterEach, expect, it, vi } from "vitest";
import { collectionReaders, siteArrivals, siteReaders } from "./siteReaders";

const at = Date.parse("2026-12-24T15:00:00Z"), zone = "a".repeat(32);
const row = (count: number, userAgent: string, more: object) => ({ count, dimensions: { userAgent: `Mozilla/5.0 (compatible; ${userAgent}/1.0)`, ...more } });
afterEach(() => vi.unstubAllEnvs());

it("adds up what each service read, keeps refusals apart and never counts a training read as a visit", async () => {
  vi.stubEnv("CLOUDFLARE_ANALYTICS_TOKEN", "synthetic");
  let query = "";
  const send = vi.fn(async (url: unknown, init?: RequestInit) => {
    expect(new Headers(init!.headers).get("authorization")).toBe("Bearer synthetic");
    if (String(url).includes("/zones?")) return Response.json({ result: [{ id: zone }] });
    query = JSON.parse(String(init!.body)).query;
    return Response.json({ errors: null, data: { viewer: { zones: [{
      perplexity: [row(400, "EzJobs-SEO-Check/1.0 (route test for PerplexityBot)", { clientRequestPath: "/guides" })],
      all: [row(400, "EzJobs-SEO-Check/1.0 (route test for PerplexityBot)", { date: "2026-12-15", edgeResponseStatus: 200 }), row(2, "ChatGPT-User", { date: "2026-12-23", edgeResponseStatus: 200 }), row(9, "ChatGPT-User", { date: "2026-12-24", edgeResponseStatus: 200 }), row(3, "ChatGPT-User", { date: "2026-12-23", edgeResponseStatus: 429 }),
        row(1, "ChatGPT-User", { date: "2026-12-24", edgeResponseStatus: 404 }), row(4, "OAI-SearchBot", { date: "2026-12-24", edgeResponseStatus: 200 }),
        row(1, "OAI-SearchBot", { date: "2026-12-24", edgeResponseStatus: 503 }), row(1, "OAI-SearchBot", { date: "2026-12-24", edgeResponseStatus: 410 }),
        row(22, "GPTBot", { date: "2026-12-24", edgeResponseStatus: 429 }), row(900, "GPTBot", { date: "2026-12-24", edgeResponseStatus: 200 }), row(6, "bingbot", { date: "2026-12-24", edgeResponseStatus: 200 })],
      chatgpt: [row(5, "OAI-SearchBot", { clientRequestPath: "/jobs/remote" }), row(1, "ChatGPT-User", { clientRequestPath: "/pricing" }), row(2, "ChatGPT-User", { clientRequestPath: "/jobs/remote" })],
    }] } } });
  });
  const report = await siteReaders(at, send as typeof fetch);
  if (report.status !== "connected") throw Error();
  expect(report.since).toBe("2026-12-23");
  expect(report.readers.find(r => r.source === "perplexity")).toMatchObject({ asked: 0, search: 0, pages: [] });
  const [chatgpt] = report.readers;
  expect(chatgpt).toMatchObject({ source: "chatgpt", asked: 11, search: 4, training: 900, refused: 26, pages: [{ path: "/jobs/remote", asked: 2, search: 5 }, { path: "/pricing", asked: 1, search: 0 }] });
  expect(chatgpt.daily).toHaveLength(14);
  expect(chatgpt.refusedByKind).toEqual({ asked: 3, search: 1, training: 22 });
  expect(chatgpt.daily.slice(-2)).toEqual([{ date: "2026-12-23", asked: 2, search: 0 }, { date: "2026-12-24", asked: 9, search: 4 }]);
  expect(report.readers.find((r) => r.source === "bing")).toMatchObject({ asked: 0, search: 6, pages: [] });
  // A visitor that only calls itself ChatGPT must not count, and no detail about a visitor is asked for.
  expect(query).toContain('verifiedBotCategory_neq:""');
  expect(query).not.toMatch(/clientIP|country|sessionId/i);
  expect(send).toHaveBeenCalledTimes(2);
});

it("keeps a missing key and a failed read apart from no visits", async () => {
  vi.stubEnv("CLOUDFLARE_ANALYTICS_TOKEN", "");
  const send = vi.fn(async () => Response.json({ errors: [{ message: "quota" }], data: null, result: [{ id: zone }] }));
  expect(await siteReaders(at, send as typeof fetch)).toEqual({ status: "disconnected" });
  expect(send).not.toHaveBeenCalled();
  vi.stubEnv("CLOUDFLARE_ANALYTICS_TOKEN", "synthetic");
  await expect(siteReaders(at, send as typeof fetch)).rejects.toThrow("cloudflare_missing_results");
});

it("adds up two weeks of arrivals with the administrator's own session", async () => {
  const send = vi.fn(async (_: unknown, init?: RequestInit) => {
    expect(new Headers(init!.headers).get("authorization")).toBe("Bearer admin");
    return Response.json({ arrivals: { "2026-12-23": { chatgpt: 50 }, "2026-12-24": { chatgpt: 2, bing: 1 }, "2026-12-25": { chatgpt: 3 }, "2027-01-08": { bing: 8 } }, bing: null, google: null, assistants: { today: 1, yesterday: 0 }, bingDays: [{ date: "2026-12-23", held: 59 }] });
  });
  expect(await siteArrivals("Bearer admin", at + 86400000, send as typeof fetch)).toMatchObject({ status: "connected", period: "24 Dec to 25 Dec 2026", people: { chatgpt: 5, bing: 1 }, bingDays: [{ date: "2026-12-23", held: 59 }] });
  expect(await siteArrivals("Bearer admin", Date.parse("2027-01-07T11:00Z"), send as typeof fetch)).toMatchObject({
    period: "25 Dec 2026 to 7 Jan 2027", people: { chatgpt: 3 },
  });
  await expect(siteArrivals("", at, (async () => new Response("", { status: 403 })) as typeof fetch)).rejects.toThrow("report_403");
});

it("separates closures from non-HTML and HTML failures for each verified search crawler", async () => {
  vi.stubEnv("CLOUDFLARE_ANALYTICS_TOKEN", "synthetic");
  const day = "2026-12-24";
  const sample = (count: number, edgeResponseStatus: number) => ({ count, dimensions: { date: day, edgeResponseStatus } });
  const send = async (url: unknown, init?: RequestInit) => {
    if (String(url).includes("/zones?")) return Response.json({ result: [{ id: zone }] });
    const query = JSON.parse(String(init!.body)).query.split("lists:httpRequestsAdaptiveGroups")[1];
    for (const bot of ["Bingbot", "Googlebot"]) {
      const series = query.split(bot.toLowerCase() + ":httpRequestsAdaptiveGroups")[1].split("){count")[0];
      expect(series).toContain('verifiedBotCategory_neq:""');
      expect(series).toContain('userAgent_like:"%' + bot + '%"');
      expect(series).toContain('clientRequestHTTPHost:"www.ezjobs.company"');
      expect(series).toContain('clientRequestHTTPMethodName:"GET"');
      expect(series).toContain('userAgent_notlike:"%EzJobs-SEO-Check%"');
    }
    expect(query).not.toContain("edgeResponseContentTypeName");
    return Response.json({ data: { viewer: { zones: [{
      all: [], lists: [sample(8, 200), sample(2, 503)], vacancies: [sample(1, 410), sample(4, 429), sample(2, 404)],
      bingbot: [sample(5, 200), sample(1, 502), sample(7, 402)],
      googlebot: [sample(8, 200), sample(3, 402), sample(1, 503), sample(2, 404), sample(1, 410)],
    }] } } });
  };
  const report = await siteReaders(at, send as typeof fetch);
  expect(report.availability).toHaveLength(7);
  expect(report.availability?.at(-1)).toEqual({ date: day, lists: { requests: 10, failed: 2, http402: 0 },
    vacancies: { requests: 7, failed: 4, http402: 0 }, bingbot: { requests: 13, failed: 8, http402: 7 },
    googlebot: { requests: 15, failed: 4, http402: 3 } });
});

it("keeps other counts when a crawler series is missing or truncated", async () => {
  vi.stubEnv("CLOUDFLARE_ANALYTICS_TOKEN", "synthetic");
  const send = async (url: unknown) => String(url).includes("/zones?")
    ? Response.json({ result: [{ id: zone }] })
    : Response.json({ data: { viewer: { zones: [{
        all: [], lists: [], bingbot: [], googlebot: Array(1000).fill(row(1, "Googlebot", {})),
      }] } } });
  const today = (await siteReaders(at, send as typeof fetch)).availability?.at(-1);
  expect(today?.googlebot).toBeUndefined();
  expect(today?.vacancies).toBeUndefined();
  expect(today?.bingbot).toEqual({ requests: 0, failed: 0, http402: 0 });
});

it("counts verified successful collection reads even when a page is outside the top twelve", async () => {
  vi.stubEnv("CLOUDFLARE_ANALYTICS_TOKEN", "synthetic");
  const path = "/jobs/india/role/software-engineer";
  const send = async (url: unknown, init?: RequestInit) => {
    if (String(url).includes("/zones?")) return Response.json({ result: [{ id: zone }] });
    const query = JSON.parse(String(init!.body)).query;
    for (const part of [path, 'verifiedBotCategory_neq:""', 'edgeResponseStatus:200', 'clientRequestPath_in:', 'EzJobs-SEO-Check'])
      expect(query).toContain(part);
    return Response.json({ data: {viewer: {zones: [{
      bot0: [row(2, "ChatGPT-User", {clientRequestPath:path})], bot1: [], bot2: [], bot3: [],
    }]}}});
  };
  const report = await collectionReaders(at, send as typeof fetch);
  expect(report?.find(page => page.path === path)?.counts).toEqual([2, 0, 0, 0]);
});
