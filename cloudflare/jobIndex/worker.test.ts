import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { guidePaths } from "../../shared/analytics.ts";
import { resultPages, resultRevision } from "../../shared/searchPilot.ts";

vi.mock("cloudflare:workers", () => ({ DurableObject: class { constructor(public ctx: unknown, public env: unknown) {} } }));
vi.mock("jose", () => ({ createRemoteJWKSet: () => ({}), jwtVerify: async (token: string) => {
  if (token !== "from-github") throw Error("Unknown");
  return { payload: { repository_id: "1423663525", repository: "sapnilbhatnagar/ezjobs", ref: "refs/heads/main", workflow_ref: "sapnilbhatnagar/ezjobs/.github/workflows/job-index.yml@refs/heads/main", event_name: "schedule" } };
} }));

const index = "https://ezjobs-index.sapnilbhatnagar07.workers.dev", person = "Mozilla/5.0 (Macintosh)", training = "Mozilla/5.0 (compatible; GPTBot/1.4; +https://openai.com/gptbot)", search = "Mozilla/5.0 (compatible; OAI-SearchBot/1.3; +https://openai.com/searchbot)";
type Answer = (req: Request) => Response | Promise<Response>;
/** A fresh Worker, because each one remembers when to stop asking. */
async function worker(store: Answer, lists?: Answer, at = Math.floor(Date.now() / 1000)) {
  vi.resetModules();
  const asked: Request[] = [], { default: handler, Store } = await import("./worker.ts");
  const env = { SITE: { fetch: siteWorker }, LISTS: lists ? { fetch: lists } : undefined, LIST_BUILT_AT: String(at), STORE: { idFromName: (name: string) => name, get: () => ({ fetch: async (at: string | Request, init?: RequestInit) => { const req = new Request(at, init); asked.push(req); return store(req); } }) } } as never;
  return { asked, Store, ask: (path: string, agent = person, headers: Record<string, string> = {}) => handler.fetch(new Request(path.startsWith("/") ? index + path : path, { headers: { "user-agent": agent, ...headers } }), env) };
}
const network = vi.fn<typeof fetch>(), siteWorker = vi.fn<typeof fetch>();
beforeEach(() => { network.mockReset(); siteWorker.mockReset(); vi.stubGlobal("fetch", network); vi.spyOn(console, "warn").mockImplementation(() => {}); });
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it("sends a pair, retains throttled changes and recovers one URL at a time", async () => {
  const { Store } = await worker(() => new Response());
  let state = { day: new Date().toISOString().slice(0, 10), today: 0, yesterday: 0, changes: true, sent: 0, queued: 4, due: 0, planned: "first" };
  const data = await new Response(new Blob(["/jobs/japan/tokyo\n-/job/closed\n/jobs/germany\n/jobs/france"]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer();
  const sql = { exec(query: string, name: string, value: string) {
    if (query.startsWith("INSERT") && name === "announce") state = JSON.parse(value);
    return { toArray: () => name === "announce" ? [{ value: JSON.stringify(state) }] : name === "announce/queue" ? [{ data }] : [] };
  } };
  const store = new Store({ storage: { sql, setAlarm: vi.fn() } } as never, {} as never);
  network.mockResolvedValueOnce(new Response(null, { status: 200 })).mockResolvedValueOnce(new Response(null, { status: 429 }));
  const now = Date.now();
  await store.alarm();
  expect(state).toMatchObject({ sent: 2, today: 2 });
  expect(state.due).toBeGreaterThanOrEqual(now + 432_000);
  await store.alarm();
  expect(network).toHaveBeenCalledTimes(1);
  state.due = 0;
  await store.alarm();
  expect(state).toMatchObject({ sent: 2, today: 2, failed: "HTTP 429" });
  expect(state.due).toBeGreaterThanOrEqual(now + 6 * 3600_000);
  const pair = (n: number) => JSON.parse(String(network.mock.calls[n][1]?.body));
  expect(network.mock.calls[0][1]?.method).toBe("POST");
  expect(pair(0)).toMatchObject({ host: "www.ezjobs.company", urlList: [
    "https://www.ezjobs.company/jobs/japan/tokyo", "https://www.ezjobs.company/job/closed",
  ] });
  expect(pair(1).urlList).toHaveLength(2);
  const retry = state.due, time = vi.spyOn(Date, "now").mockReturnValue(retry - 1);
  await store.alarm();
  expect(network).toHaveBeenCalledTimes(2);
  time.mockReturnValue(retry);
  network.mockResolvedValueOnce(new Response(null, { status: 202 }));
  await store.alarm();
  expect(new URL(String(network.mock.calls[2][0])).searchParams.get("url")).toBe(pair(1).urlList[0]);
  expect(state).toMatchObject({ sent: 3, today: 3, due: retry + 8 * 60_000, slowUntil: retry + 86400_000 });
  const later = retry + 86400_000;
  time.mockReturnValue(later);
  network.mockImplementationOnce(async () => {
    // A different queue with the same day, size and position appeared in flight.
    state.planned = "second";
    return new Response(null, { status: 200 });
  });
  await store.alarm();
  expect(state).toMatchObject({ sent: 3, today: 4, due: later + 216_000 });
});

it("uses the last IndexNow place once without overshooting the daily allowance", async () => {
  const { Store } = await worker(() => new Response());
  let state = { day: new Date().toISOString().slice(0, 10), today: 399, yesterday: 0, changes: true, sent: 0, queued: 2, due: 0 };
  const data = await new Response(new Blob(["/jobs/remote\n/jobs/tech"]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer();
  const sql = { exec(query: string, name: string, value: string) {
    if (query.startsWith("INSERT") && name === "announce") state = JSON.parse(value);
    return { toArray: () => name === "announce" ? [{ value: JSON.stringify(state) }] : name === "announce/queue" ? [{ data }] : [] };
  } };
  const store = new Store({ storage: { sql, setAlarm: vi.fn() } } as never, {} as never);
  network.mockResolvedValueOnce(new Response(null, { status: 200 }));
  await store.alarm();
  expect(state).toMatchObject({ sent: 1, today: 400 });
  expect(network.mock.calls[0][1]?.method).toBe("GET");
  state.due = 0;
  await store.alarm();
  expect(network).toHaveBeenCalledTimes(1);
});

describe("Bing delivery alarms", () => {
  const paths = ["/auto-apply", "/guides", ...guidePaths, "/map", "/about", "/pricing"], today = new Date().toISOString().slice(0, 10);
  const sitemap = (updated: string[]) => new Response("<urlset>" + ["/", ...paths].map(path =>
    `<url><loc>https://www.ezjobs.company${path}</loc><lastmod>${updated.includes(path) ? today : "2026-10-24"}</lastmod></url>`).join("") + "</urlset>");
  async function setup(todayCount: number, publishedWeek = false, published: string[] = []) {
    const { Store } = await worker(() => new Response());
    let state = { day: today, today: todayCount, yesterday: 0, last: "2026-10-24T13:00:00Z", due: 0, accepted: undefined as Record<string,string> | undefined };
    let data = await new Response(new Blob([["/", ...paths].join("\n")]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer();
    const sql = { exec(query: string, name: string, value: string | ArrayBuffer) {
      if (query.startsWith("INSERT") && name === "bing" && typeof value === "string") state = JSON.parse(value);
      if (query.startsWith("INSERT") && name === "bing/told" && value instanceof ArrayBuffer) data = value;
      if (publishedWeek && query.includes("name>='report/'"))
        return { toArray: () => [{ value: JSON.stringify({ from: "2026-12-14", at: 1797901200 }) }] };
      return { toArray: () => name === "bing" ? [{ value: JSON.stringify(state) }] : name === "bing/told" ? [{ data }] : [] };
    } };
    const setAlarm = vi.fn(), store = new Store({ storage: { sql, setAlarm } } as never, { BING_WEBMASTER: "secret", SITE: { fetch: siteWorker } } as never);
    const load = vi.spyOn(store, "index").mockResolvedValue({
      head: { version: "v", at: Date.now() / 1000, roles: 0, countries: [], companies: [] }, pages: new Map(published.map(path => [path, [100, 10, 1]])), byCode: new Map(),
    } as never);
    return { setAlarm, load, read: () => state, run: () => store.alarm() };
  }
  it("does no network or index work after spending the UTC day's limit", async () => {
    const { run, setAlarm, load } = await setup(100);
    await run();
    expect(load).not.toHaveBeenCalled();
    expect(siteWorker).not.toHaveBeenCalled();
    expect(network).not.toHaveBeenCalled();
    expect(setAlarm).toHaveBeenCalledWith(Date.parse(today) + 86400_000);
  });
  it("starts a new UTC allowance with revised guides and published research, counting only receipts", async () => {
    const { run, read } = await setup(100, true);
    read().day = new Date(Date.parse(today) - 86400_000).toISOString().slice(0, 10);
    const guide = "/guides/english-speaking-jobs-europe";
    for (const quota of [2, 1]) {
      siteWorker.mockResolvedValueOnce(sitemap([guide]));
      network.mockResolvedValueOnce(Response.json({ d: { DailyQuota: quota, MonthlyQuota: 500 } }))
        .mockResolvedValueOnce(Response.json({ d: null }));
      read().due = 0;
      await run();
    }
    const batch = (i: number) => JSON.parse(String(network.mock.calls[i][1]?.body)).urlList;
    expect(siteWorker.mock.calls.map(([url]) => url)).toEqual(Array(2).fill("https://www.ezjobs.company/sitemap.xml"));
    expect(batch(1)).toEqual(["https://www.ezjobs.company" + guide, "https://www.ezjobs.company/jobs/hiring-report"]);
    expect(batch(3)).toEqual(["https://www.ezjobs.company/jobs/hiring-report/2026-12-14"]);
    expect(read()).toMatchObject({ yesterday: 100, today: 3, day: today, accepted: { [guide]: today } });
  });
  it("retries refused list revisions and remembers only the acknowledged part of the midnight batch", async () => {
    const [one, two] = resultPages, { run, read } = await setup(100, false, [one, two]);
    read().day = new Date(Date.parse(today) - 86400_000).toISOString().slice(0, 10);
    for (const [attempt, response] of [new Response("", { status: 429 }), Response.json({ d: null }), Response.json({ d: null })].entries()) {
      siteWorker.mockResolvedValueOnce(sitemap([]));
      network.mockResolvedValueOnce(Response.json({ d: { DailyQuota: 100, MonthlyQuota: 1 } })).mockResolvedValueOnce(response);
      read().due = 0;
      await run();
      expect(JSON.parse(String(network.mock.calls[attempt * 2 + 1][1]?.body)).urlList).toEqual(["https://www.ezjobs.company" + (attempt === 2 ? two : one)]);
      expect(read().today).toBe(attempt);
      expect(read().accepted?.[one]).toBe(attempt > 0 ? resultRevision : undefined);
      expect(read().accepted?.[two]).toBe(attempt === 2 ? resultRevision : undefined);
    }
    read().due = 0;
    siteWorker.mockResolvedValueOnce(sitemap([]));
    await run();
    expect(network).toHaveBeenCalledTimes(6);
  });
  it("keeps prior submissions across failed sitemap reads and acknowledges only the remaining quota", async () => {
    const { run, read } = await setup(99);
    const updated = [paths[0], paths[1]];
    siteWorker.mockResolvedValueOnce(new Response("offline", { status: 503 }));
    await run();
    expect(siteWorker).toHaveBeenCalledTimes(1);
    expect(network).not.toHaveBeenCalled();
    expect(read().accepted?.[paths[0]]).toBe("2026-10-24");
    read().due = 0;
    siteWorker.mockResolvedValueOnce(sitemap(updated));
    network.mockResolvedValueOnce(Response.json({ d: { DailyQuota: 500, MonthlyQuota: 1000 } }))
      .mockResolvedValueOnce(Response.json({ d: null }));
    await run();
    expect(JSON.parse(String(network.mock.calls[1][1]?.body)).urlList).toEqual(["https://www.ezjobs.company/auto-apply"]);
    expect(read().today).toBe(100);
    expect(read().accepted).toMatchObject({ "/auto-apply": today, "/guides": "2026-10-24" });
  });
  it("keeps unaccepted versions eligible after Bing requests a pause", async () => {
    const { run, read } = await setup(0);
    siteWorker.mockResolvedValueOnce(sitemap(["/guides"]));
    network.mockResolvedValueOnce(Response.json({ d: { DailyQuota: 500, MonthlyQuota: 1000 } }))
      .mockResolvedValueOnce(new Response("", { status: 429, headers: { "Retry-After": "86400" } }));
    const start = Date.now();
    await run();
    expect(read().due).toBeGreaterThanOrEqual(start + 86400_000);
    expect(read().accepted?.["/guides"]).toBe("2026-10-24");
    await run();
    expect(siteWorker).toHaveBeenCalledTimes(1);
    expect(network).toHaveBeenCalledTimes(2);
  });
});

describe("when the index cannot answer", () => {
  it("asks search engines to come back and leaves the site alone", async () => {
    const { ask } = await worker(() => { throw Error("Exceeded allowed volume of requests in Durable Objects free tier."); });
    for (const path of ["/jobs", "/jobs/role/software-engineer", "/jobs/salaries", "/jobs-sitemap.xml", "/job/greenhouse-acme-1"]) {
      const answer = await ask(path);
      expect(answer.status, path).toBe(503);
      expect(Number(answer.headers.get("retry-after")), path).toBeGreaterThan(600);
      expect(answer.headers.get("cache-control"), path).toBe("no-store");
      expect(answer.headers.get("x-robots-tag"), path).toBeNull();
      const html = await answer.text();
      expect(html).not.toContain('content="noindex"');
      expect(html).toContain('rel="canonical" href="https://www.ezjobs.company' + path + '"');
      expect(html).toContain('href="' + path + '">Try again');
      if (path.startsWith("/job/")) expect(html).toContain('href="/?job=greenhouse-acme-1"');
    }
    expect((await ask("/roles?limit=25")).status).toBe(503);
    expect(siteWorker).not.toHaveBeenCalled();
    expect(network).not.toHaveBeenCalled();
  });
  it("caches only public HTML returned by the job fallback", async () => {
    const { ask } = await worker(() => new Response("Ask", { status: 503, headers: { "x-ask-site": "1" } }));
    const path = "/job/greenhouse-acme-1";
    const read = async (headers: Record<string, string> = {}, suffix = "") => {
      siteWorker.mockResolvedValueOnce(new Response("Role", { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=0", ...headers } }));
      return (await ask(path + suffix)).headers.get("cloudflare-cdn-cache-control");
    };
    expect(await read()).toContain("max-age=3600");
    expect(await read({ "cache-control": "private, no-store" })).toBeNull();
    expect(await read({ "cache-control": "public, no-store" })).toBeNull();
    expect(await read({ "set-cookie": "id=a" })).toBeNull();
    expect(await read({ "content-type": "application/json" })).toBeNull();
    expect(await read({}, "?utm_source=bing")).toBeNull();
  });
  it("lets the site write a role this index has not seen, and keeps a closed one closed", async () => {
    const { ask } = await worker(() => new Response("Ask the site", { status: 503, headers: { "x-ask-site": "1" } }));
    siteWorker.mockResolvedValueOnce(new Response("A new role", { headers: { "Cache-Control": "public, s-maxage=3600" } }));
    expect(await (await ask("/job/greenhouse-acme-1")).text()).toBe("A new role");
    siteWorker.mockResolvedValueOnce(new Response("Closed", { status: 404 }));
    const closed = await ask("/job/greenhouse-acme-2");
    expect(closed.status).toBe(404);
    expect(closed.headers.get("cloudflare-cdn-cache-control")).toBe("public, max-age=21600");
    expect(siteWorker.mock.calls.map(([at]) => String(at))).toEqual(["1", "2"].map((n) => "https://www.ezjobs.company/api/discovery?page=/job/greenhouse-acme-" + n));
  });
  it("asks the site Worker for the public job alone and preserves a confirmed noindex", async () => {
    const { ask } = await worker(() => new Response(null, { status: 503, headers: { "x-ask-site": "1" } }));
    siteWorker.mockResolvedValueOnce(new Response("Closed", { status: 404, headers: { "X-Robots-Tag": "noindex" } }));
    const reply = await ask("https://www.ezjobs.company/role/acme-1?utm_source=chatgpt.com", search, { cookie: "session=test", authorization: "Bearer private" });
    expect([reply.status, reply.headers.get("x-robots-tag")]).toEqual([404, "noindex"]);
    expect(siteWorker).toHaveBeenCalledWith("https://www.ezjobs.company/api/discovery?page=/job/acme-1", { redirect: "manual", signal: expect.any(AbortSignal) });
    expect(network).not.toHaveBeenCalled();
  });
  it("keeps a site outage retryable without caching an error as a closed job", async () => {
    const { ask } = await worker(() => new Response(null, { status: 503, headers: { "x-ask-site": "1" } }));
    siteWorker.mockRejectedValueOnce(new Error("timeout")).mockResolvedValueOnce(new Response("Disabled", { status: 402 }))
      .mockResolvedValueOnce(new Response(null, { status: 503, headers: { "Retry-After": "300" } }));
    for (const delay of [60, 60, 300]) {
      const reply = await ask("https://www.ezjobs.company/role/acme-1");
      expect([reply.status, reply.headers.get("cache-control"), reply.headers.get("retry-after")]).toEqual([503, "no-store", String(delay)]);
      expect(reply.headers.has("x-robots-tag")).toBe(false);
      expect(await reply.text()).toContain('rel="canonical" href="https://www.ezjobs.company/role/acme-1"');
    }
    expect(network).not.toHaveBeenCalled();
  });
});

it("hands a move to the nearest list on to the visitor", async () => {
  const { ask, asked } = await worker(() => new Response(null, { status: 302, headers: { Location: "https://www.ezjobs.company/jobs/spain" } }));
  for (const agent of [person, training]) {
    const answer = await ask("/jobs/spain/role/nuclear", agent);
    expect([answer.status, answer.headers.get("location")]).toEqual([302, "https://www.ezjobs.company/jobs/spain"]);
  }
  expect(asked.map((req) => req.redirect)).toEqual(["manual", "manual"]);
});

describe("pre-rendered public lists", () => {
  const www = "https://www.ezjobs.company", path = "/jobs/role/software-engineer";
  const copy = (at: number) => new Response("Snapshot", { headers: {
    "content-type": "text/html", "x-ezjobs-snapshot": String(at), "x-ezjobs-version": "1234567890abcdef",
  } });
  it("serves the same anonymous HTML without a store read, even while the store is paused", async () => {
    const at = Math.floor(Date.now() / 1000) - 43100;
    const files = vi.fn(() => copy(at));
    const { ask, asked } = await worker(() => new Response("Paused", { status: 503, headers: { "x-ezjobs-rest": "all" } }), files, at);
    expect((await ask(www + "/job/expired")).status).toBe(503);
    for (const agent of [person, "bingbot", "PerplexityBot"]) {
      const page = await ask(www + path, agent);
      expect(await page.text()).toBe("Snapshot");
      expect(page.headers.get("X-EzJobs-Snapshot")).toBe(String(at));
      expect(page.headers.get("Cloudflare-CDN-Cache-Control")).toMatch(/^public, max-age=(100|99)$/);
      expect(page.headers.get("Strict-Transport-Security")).toBe("max-age=63072000");
    }
    expect(asked).toHaveLength(1);
    expect(files).toHaveBeenCalledWith(expect.objectContaining({ url: www + path + ".html" }));
  });
  it("does not intercept non-public requests, referral measurements, robots redirects, jobs or sitemap reads", async () => {
    const files = vi.fn(() => new Response("Unexpected"));
    const { ask, asked } = await worker(() => new Response("Live"), files);
    for (const p of [path, www + "/role/abc", www + "/job/abc", www + "/jobs-sitemap.xml", www + path + "?utm_source=bing.com", www + "/jobs/remote/page/2"])
      expect(await (await ask(p)).text(), p).toBe("Live");
    for (const headers of [{ cookie: "test=1" }, { authorization: "Bearer guest" }, { referer: "https://www.google.com" }])
      expect(await (await ask(www + path, person, headers)).text()).toBe("Live");
    expect((await ask(www + path, "AhrefsBot")).status).toBe(307);
    expect(asked.at(-1)?.headers.get("x-ezjobs-from")).toBe("google");
    expect(files).not.toHaveBeenCalled();
  });
  it("skips an expired or future release and falls back on errors, redirects and inconsistent assets", async () => {
    const now = Math.floor(Date.now() / 1000);
    for (const at of [now - 43200, now + 300]) {
      const files = vi.fn(() => copy(at));
      const { ask } = await worker(() => new Response("Live"), files, at);
      expect(await (await ask(www + path)).text()).toBe("Live");
      expect(files).not.toHaveBeenCalled();
    }
    for (const files of [() => copy(now - 1), () => new Response("Missing", { status: 404 }),
        () => new Response("Unexpected"), () => Response.redirect(www), () => { throw Error("Unavailable"); }]) {
      const { ask } = await worker(() => new Response("Live"), files, now);
      expect(await (await ask(www + path)).text()).toBe("Live");
    }
  });
});

describe("the day's share", () => {
  const spent: Answer = (req) => req.headers.get("x-ezjobs-crawler") === "gptbot" ? new Response("Enough for today", { status: 503, headers: { "x-ezjobs-rest": "gptbot" } }) : new Response("A page");
  it("stops a bulk crawler that had its share and goes on serving people, search and the other crawlers", async () => {
    const { ask, asked } = await worker(spent);
    const first = await ask("/jobs/spain", training);
    expect(first.status).toBe(503);
    expect(Number(first.headers.get("retry-after"))).toBeLessThanOrEqual(86400);
    expect((await ask("/jobs/france", training)).status).toBe(503);
    expect(asked).toHaveLength(1);
    for (const agent of [person, search, "ClaudeBot/1.0"]) expect((await ask("/jobs/france", agent)).status, agent).toBe(200);
    expect(asked.map((req) => req.headers.get("x-ezjobs-crawler"))).toEqual(["gptbot", null, null, "claudebot"]);
  });
  it("cannot be claimed from outside", async () => {
    const { ask, asked } = await worker(() => new Response("A page"));
    await ask("/jobs/spain", person, { "x-ezjobs-crawler": "gptbot", "x-ezjobs-pass": "1", "x-ezjobs-navigation": "1" });
    expect([...asked[0].headers.keys()]).toEqual([]);
  });
  it("forgets pauses from an old store after a rollout without repeatedly waking it", async () => {
    const time = vi.spyOn(Date, "now").mockReturnValue(Date.UTC(2026, 11, 25, 21));
    try {
      for (const old of [null, "76000,85000,85384,85512", "76000,86000,86384,86512"]) {
        let started = false;
        const { ask, asked } = await worker(() => {
          const headers = new Headers({ "x-ezjobs-rest": "documents" });
          if (old) headers.set("x-ezjobs-limits", old);
          return started ? new Response("Current index") : new Response("Paused", { status: 503, headers });
        });
        const path = "/jobs/japan/tokyo";
        const response = await ask(path, "bingbot");
        expect(response.status).toBe(503);
        expect(response.headers.get("retry-after")).toBe("60");
        started = true;
        expect((await ask(path, person)).status).toBe(503);
        expect((await ask(path, "bingbot")).status).toBe(503);
        expect(asked).toHaveLength(1);
        time.mockReturnValue(Date.now() + 61_000);
        expect((await ask(path, "bingbot")).status).toBe(200);
        expect(asked).toHaveLength(2);
      }
    } finally { time.mockRestore(); }
  });
  it("keeps the specific public guides and pilot destinations reachable during a pause", async () => {
    const { ask, asked } = await worker(req => new URL(req.url).pathname === "/job/example" ?
      new Response("", {status: 503, headers: {"x-ezjobs-rest": "documents"}}) : new Response("Public"));
    expect((await ask("/job/example")).status).toBe(503);
    expect((await ask("/jobs/anything")).status).toBe(503);
    for (const path of ["/jobs", "/jobs/united-kingdom/visa-sponsorship", "/jobs/remote/engineering", "/jobs-sitemap-0.xml"])
      expect((await ask(path)).status, path).toBe(200);
    expect(asked).toHaveLength(5);
  });
  it("reserves the last regular builds for readers and search after high-volume crawls", async () => {
    const { Store, ask, asked } = await worker(req => store.fetch(req));
    const day = new Date().toISOString().slice(0, 10);
    const sql = { exec: (query: string, name?: string) => ({ toArray: () =>
      query.startsWith("SELECT value") && name === "pages" ? [{ value: JSON.stringify({ day, today: 85_998, yesterday: 0 }) }] : [] }) };
    const store = new Store({ storage: { sql, getAlarm: async () => null } } as never, {} as never);
    vi.spyOn(store, "index").mockResolvedValue({ head: { version: "v", at: 1798000000, roles: 0, catalogue: [], places: [], companies: [], countries: [] }, byCountry: new Map(), byPlace: new Map(), byCompany: new Map(), pages: new Map(), salaries: new Map(), recent: () => [] } as never);
    // Unknown lists reach the renderer as ordinary 404s while capacity remains.
    for (const ua of ["PerplexityBot/1.0", "ExaSearchBot/1.0", "Epochal-Search/1.0", "ElevenlabsCrawler/1.0"])
      expect((await ask("/jobs/nowhere", ua)).status, ua).toBe(503);
    expect(asked).toHaveLength(1);
    expect((await ask("/jobs/nowhere", "Mozilla/5.0 (compatible; bingbot/2.0)")).status).toBe(404);
    expect((await ask("/jobs/nowhere", person)).status).toBe(404);
    expect((await ask("/jobs/nowhere", person)).status).toBe(503);
    expect((await ask("/jobs-sitemap.xml", "bingbot")).status).toBe(200);
    expect(await (await ask("/status")).json()).toMatchObject({ built: { today: 86_001 } });
    for (const agent of ["bingbot", "Googlebot/2.1", search, "ChatGPT-User/1.0", "Claude-SearchBot", "Claude-User", "Perplexity-User"])
      expect((await ask("/jobs/nowhere", agent)).status, agent).toBe(404);
    const nav = { "sec-fetch-mode": "navigate", "sec-fetch-dest": "document" };
    expect((await ask("/jobs/nowhere", person, nav)).status).toBe(404);
    for (const agent of ["GoogleOther", "RiverBot/1.0", "GPTBot", "PerplexityBot", "ExaSearchBot"])
      expect((await ask("/jobs/nowhere", agent, nav)).status, agent).toBe(503);
    expect((await ask("/jobs/nowhere", person, { "sec-fetch-mode": "navigate" })).status).toBe(503);
    expect(await (await ask("/status")).json()).toMatchObject({ built: { today: 86_009 } });
  });
  it("retains a separate guide reserve even after navigation stops", async () => {
    const { Store, ask } = await worker(req => store.fetch(req));
    const day = new Date().toISOString().slice(0, 10);
    const sql = { exec: (query: string, name?: string) => ({ toArray: () =>
      query.startsWith("SELECT value") && name === "pages" ? [{ value: JSON.stringify({ day, today: 86_191, yesterday: 0 }) }] : [] }) };
    const store = new Store({ storage: { sql, getAlarm: async () => null } } as never, {} as never);
    vi.spyOn(store, "index").mockResolvedValue({ head: { version: "v", at: 1798000000, roles: 0, catalogue: [], places: [], companies: [], countries: [] }, byCountry: new Map(), byPlace: new Map(), byCompany: new Map(), pages: new Map(), salaries: new Map(), recent: () => [] } as never);
    expect((await ask("/jobs/nowhere", "bingbot")).status).toBe(404);
    const pause = await ask("/jobs/nowhere", "Googlebot");
    expect(pause.status).toBe(503);
    expect(pause.headers.get("cache-control")).toBe("no-store");
    expect(Number(pause.headers.get("retry-after"))).toBeGreaterThan(0);
    expect((await ask("/jobs/role/account-manager", "bingbot")).status).toBe(302);
    expect((await ask("/jobs-sitemap.xml", "bingbot")).status).toBe(200);
    expect(await (await ask("/status")).json()).toMatchObject({ built: { today: 86_194 }, budgets: { all: 86_512 } });
  });
  it("keeps user-initiated assistant requests independent of bulk quotas", async () => {
    const { ask, asked } = await worker(() => new Response("same public document"));
    for (const agent of ["ExaSearchBot/1.0", "Epochal-Search/1.0", "PerplexityBot/1.0", "Perplexity-User/1.0", "ExaUser", "Claude-SearchBot", "bingbot", "Googlebot"])
      expect(await (await ask("/jobs/japan/tokyo", agent)).text()).toBe("same public document");
    expect(asked.map(req => req.headers.get("x-ezjobs-crawler"))).toEqual(["exa", "epochal", "perplexity", null, null, null, null, null]);
  });
  it("expires the sitemap index, its children and missing partitions at the next UTC hour", async () => {
    const { Store, ask } = await worker(req => store.fetch(req));
    const sql = { exec: () => ({ toArray: () => [] }) };
    const store = new Store({ storage: { sql, getAlarm: async () => null } } as never, {} as never);
    vi.spyOn(store, "index").mockResolvedValue({ head: { version: "v", at: 1798000000, roles: 0, catalogue: [], places: [], companies: [], countries: [] }, byCountry: new Map(), byPlace: new Map(), byCompany: new Map(), pages: new Map(), salaries: new Map(), recent: () => [] } as never);
    const time = vi.spyOn(Date, "now"), hour = Date.UTC(2026, 11, 30, 23);
    for (const [path, elapsed, status, ttl] of [
      ["/jobs-sitemap.xml", 300, 200, 3300], ["/jobs-sitemap-0.xml", 3599, 200, 1],
      ["/jobs-sitemap-99.xml", 3599, 404, 1], ["/jobs-sitemap.xml", 3600, 200, 3600],
    ] as const) {
      time.mockReturnValue(hour + elapsed * 1000);
      const response = await ask(path);
      expect(response.status).toBe(status);
      expect(response.headers.get("x-ezjobs-version")).toBe("v");
      expect(response.headers.get("cloudflare-cdn-cache-control")).toBe(
        `public, max-age=${ttl}, stale-while-revalidate=0, stale-if-error=${status === 200 ? 259200 : 0}`);
      if (status === 404) expect(response.headers.get("x-robots-tag")).toBe("noindex");
      else expect(await response.text()).toContain("/jobs");
    }
    expect((await ask("/jobs/nowhere")).headers.get("cloudflare-cdn-cache-control")).toContain("stale-while-revalidate=3600");
  });
  it("keeps sitemap reads available when the public page allowance is spent, within the same daily limit", async () => {
    const { Store, ask, asked } = await worker(req => store.fetch(req));
    const day = new Date().toISOString().slice(0, 10);
    const sql = { exec: (query: string, name?: string) => ({ toArray: () =>
      query.startsWith("SELECT value") && name === "pages" ? [{ value: JSON.stringify({ day, today: 86_511, yesterday: 0 }) }] : [] }) };
    const store = new Store({ storage: { sql, getAlarm: async () => null } } as never, {} as never);
    vi.spyOn(store, "index").mockResolvedValue({ head: { version: "v", at: 1798000000, roles: 0, catalogue: [], places: [], companies: [], countries: [] }, byCountry: new Map(), byPlace: new Map(), byCompany: new Map(), pages: new Map(), salaries: new Map(), recent: () => [] } as never);
    expect((await ask("/jobs/tech")).status).toBe(503);
    expect((await ask("/job/closed")).status).toBe(503);
    expect(asked).toHaveLength(1);
    const root = await ask("/jobs-sitemap.xml", "bingbot");
    expect(root.status).toBe(200);
    expect(await root.text()).toContain("/jobs-sitemap-0.xml");
    const last = await ask("/jobs-sitemap-0.xml", "Googlebot");
    expect(last.status).toBe(503);
    expect(Number(last.headers.get("Retry-After"))).toBeGreaterThan(0);
    expect(await (await ask("/status")).json()).toMatchObject({ built: { today: 86_512 } });
  });
  it("keeps refused crawler requests out of the page and crawler build totals", async () => {
    const { Store } = await worker(() => new Response()), today = new Date().toISOString().slice(0, 10);
    const sql = { exec: (query: string, name?: string) => ({ toArray: () => (query.startsWith("SELECT value") && name?.startsWith("pages") ? [{ value: JSON.stringify({ day: today, today: name === "pages" ? 45_000 : name === "pages/meta" ? 3 : 4_000, yesterday: 9 }) }] : []) }) };
    const store = new Store({ storage: { sql, getAlarm: async () => null } } as never, {} as never);
    vi.spyOn(store, "index").mockResolvedValue({ head: { version: "v", at: 1798000000, roles: 0, catalogue: [], companies: [], countries: [] }, byCountry: new Map(), byPlace: new Map(), byCompany: new Map(), pages: new Map(), salaries: new Map(), recent: () => [] } as never);
    const ask = (path: string, crawler = "") => store.fetch(new Request(index + path, crawler ? { headers: { "x-ezjobs-crawler": crawler } } : undefined));
    expect(await (await ask("/status")).json()).toMatchObject({ built: { today: 45_000, yesterday: 9 } });
    const refused = await ask("/jobs/nowhere", "gptbot"), other = await ask("/jobs/nowhere", "meta"), person = await ask("/jobs/nowhere");
    expect([refused.status, refused.headers.get("x-ezjobs-rest")]).toEqual([503, "gptbot"]);
    for (const answer of [other, person]) expect([answer.status, answer.headers.has("x-ezjobs-rest")]).toEqual([404, false]);
    expect(await (await ask("/status")).json()).toMatchObject({ built: { today: 45_002 }, crawlers: { gptbot: { today: 4_000 }, meta: { today: 4 }, claudebot: { today: 4_000 } } });
  });
});

describe("people who came from another site", () => {
  const page = () => new Response("A page", { headers: { "Cloudflare-CDN-Cache-Control": "public, max-age=43200" } });
  it("recognises full source hosts and regional search sites without carrying page details", async () => {
    const { ask, asked } = await worker(page);
    for (const tag of ["WWW.BING.COM", "www.chatgpt.com", "www.claude.ai", "www.perplexity.ai", "www.google.co.ke"]) {
      await ask("/jobs/tech?utm_source=" + tag, person, { referer: "https://www.google.ie/search?q=private" });
    }
    for (const host of ["www.google.com.br", "cn.bing.com", "docs.google.com", "google.com.br.example.org"]) {
      await ask("/jobs/tech", person, { referer: "https://" + host + "/private" });
    }
    expect(asked.map(req => req.headers.get("x-ezjobs-from"))).toEqual([
      "bing", "chatgpt", "claude", "perplexity", "google", "google", "bing", null, null,
    ]);
    expect(asked.every(req => !new URL(req.url).search && !req.headers.has("referer"))).toBe(true);
  });
  it("tells the store which site sent them and nothing else", async () => {
    const { ask, asked } = await worker(page), www = "https://www.ezjobs.company";
    const tagged = await ask(www + "/jobs/remote?utm_source=chatgpt.com"), linked = await ask(www + "/jobs/remote", person, { referer: "https://www.perplexity.ai/search?q=private" });
    expect([tagged, linked].map((answer) => answer.headers.get("cloudflare-cdn-cache-control"))).toEqual(["no-store", "public, max-age=43200"]);
    expect(asked.map((req) => [new URL(req.url).pathname + new URL(req.url).search, ...req.headers.entries()])).toEqual([["/jobs/remote", ["x-ezjobs-from", "chatgpt"]], ["/jobs/remote", ["x-ezjobs-from", "perplexity"]]]);
  });
  it("leaves out robots, page files, unknown sites and claims from outside", async () => {
    const { ask, asked } = await worker(page);
    await ask("/jobs/remote?utm_source=chatgpt.com", "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot");
    await ask("/jobs/remote?utm_source=chatgpt.com", "curl/8.7");
    await ask("/jobs/remote?utm_source=chatgpt.com", person, { "sec-fetch-dest": "empty" });
    await ask("/jobs/remote?utm_source=newsletter", person, { "x-ezjobs-from": "chatgpt" });
    await ask("/jobs/remote", person, { referer: "https://example.test/" });
    for (const req of asked) expect([...req.headers.keys()]).toEqual([]);
  });
  it("keeps one total per day and site for a month", async () => {
    const { Store } = await worker(page), today = new Date().toISOString().slice(0, 10), old = Object.fromEntries(Array.from({ length: 31 }, (_, n) => [`2026-01-${String(n + 1).padStart(2, "0")}`, { bing: 1 }]));
    const heads = new Map([["arrivals", JSON.stringify(old)]]);
    const sql = { exec: (query: string, name?: string, value?: string) => {
      if (query.includes("VALUES('arrivals',?)")) heads.set("arrivals", name!); else if (query.startsWith("INSERT")) heads.set(name!, value!);
      return { toArray: () => (query.startsWith("SELECT value") && heads.has(name!) ? [{ value: heads.get(name!) }] : []) };
    } };
    const store = new Store({ storage: { sql } } as never, {} as never);
    vi.spyOn(store, "index").mockResolvedValue({ head: { version: "v", at: 1798000000, roles: 0, catalogue: [], companies: [], countries: [] }, byCountry: new Map(), byPlace: new Map(), byCompany: new Map(), pages: new Map(), salaries: new Map(), recent: () => [] } as never);
    for (const from of ["chatgpt", "chatgpt", "google"]) await store.fetch(new Request(index + "/jobs/nowhere", { headers: { "x-ezjobs-from": from } }));
    await store.fetch(new Request(index + "/jobs/nowhere"));
    const { arrivals } = (await (await store.fetch(new Request(index + "/report"))).json()) as { arrivals: Record<string, object> };
    expect(arrivals[today]).toEqual({ chatgpt: 2, google: 1 });
    expect(Object.keys(arrivals)).toHaveLength(31);
    expect(arrivals["2026-01-01"]).toBeUndefined();
  });
  it("reads Bing's figures once an hour and keeps the last ones when Bing does not answer", async () => {
    const day = { Date: "/Date(1798012800000)/", InIndex: 59, CrawledPages: 31, InLinks: 1, Impressions: 4, Clicks: 1 };
    const { Store } = await worker(() => new Response(""));
    network.mockImplementation(async () => Response.json({ d: [day] }));
    const heads = new Map<string, string>(), sql = { exec: (query: string, name?: string, value?: string) => {
      if (query.startsWith("INSERT")) heads.set(name!, value!);
      return { toArray: () => (query.startsWith("SELECT value") && heads.has(name!) ? [{ value: heads.get(name!) }] : []) };
    } };
    const store = new Store({ storage: { sql } } as never, { BING_WEBMASTER: "secret" } as never), report = async () => ((await (await store.fetch(new Request(index + "/report"))).json()) as { bingDays: object[] }).bingDays;
    vi.spyOn(store, "index").mockResolvedValue(null);
    const first = [{ date: "2026-12-23", held: 59, opened: 31, links: 1, shown: 4, clicks: 1 }];
    expect([await report(), await report()]).toEqual([first, first]);
    expect(network).toHaveBeenCalledTimes(2);
    network.mockImplementation(async () => new Response("", { status: 500 }));
    heads.set("bing/days", JSON.stringify({ ...JSON.parse(heads.get("bing/days")!), at: 0 }));
    expect(await report()).toEqual(first);
    expect(network).toHaveBeenCalledTimes(4);
  });
  it("shows the totals to administrators only", async () => {
    const { ask, asked } = await worker(() => Response.json({ arrivals: {} }));
    expect((await ask("/report")).status).toBe(403);
    expect((await ask("/report", person, { authorization: "Bearer " + "x".repeat(40) })).status).toBe(403);
    expect(asked).toHaveLength(0);
  });
});

describe("www through Cloudflare", () => {
  const www = "https://www.ezjobs.company";
  it("opens just the selected /job/ canonical, keeps /role/ available and protects paid links on either path", async () => {
    const { build } = await import("../../scripts/index/build.ts");
    const { decode, FREE } = await import("../../shared/jobIndex/codec.ts");
    const { JobIndex } = await import("../../shared/jobIndex/engine.ts");
    const now = Date.now(), text = "Your responsibilities include commissioning new equipment in our test facility, writing specifications for each instrument, documenting calibration procedures and setting up the monitoring software. You will work with a small engineering team to test batteries at different temperatures and review measurements before release.";
    const lights = ["1", "2", "3", "4", "5"].map(id => ({
      id, title: "Software Engineer " + id, label: "Berlin, Germany", posted: Math.floor(now / 1000) - 3600,
      url: "https://careers.example.com/apply/" + id, body: "body" + id, text: id === "2" ? text : "Brief preview", flags: 0,
    }));
    const feeds = new Map([["lever:acme", { at: now, names: ["Acme"], lights }], ["lever:corvid", { at: now, names: ["Corvid"], lights: [lights[0]] }]]);
    const result = build({ feeds, catalogue: [], cities: [], registered: new Set(), now });
    const ix = new JobIndex(await decode(result.file));
    const { Store, ask } = await worker(req => store.fetch(req));
    const sql = { exec: (query: string, bucket: number) => ({ toArray: () => query.includes("FROM packs") ? [{ data: result.packs.get(bucket) }] : [] }) };
    const store = new Store({ storage: { sql } } as never, {} as never);
    vi.spyOn(store, "index").mockResolvedValue(ix);
    const eligible = ix.recent({}).find(i => ix.title(i) === "Software Engineer 2")!, id = ix.id(eligible);
    for (const agent of [person, search]) {
      const job = await ask(www + "/job/" + id, agent), alias = await ask(www + "/role/" + id, agent);
      expect([job.status, job.headers.get("x-robots-tag"), alias.status, alias.headers.get("x-robots-tag")]).toEqual([200, null, 200, "noindex"]);
      const html = await job.text();
      expect(await alias.text()).toBe(html);
      expect(html).toContain('rel="canonical" href="' + www + '/job/' + id + '"');
      expect(html).toContain(lights[1].url);
      expect(html).not.toMatch(/noindex|JobPosting/);
    }
    const locked = ix.recent({}).find(i => !(ix.c.flags[i] & FREE))!;
    for (const prefix of ["/job/", "/role/"]) {
      const reply = await ask(www + prefix + ix.id(locked) + "?access=full", person, { "x-ezjobs-pass": "1" });
      expect([reply.status, reply.headers.get("x-robots-tag")]).toEqual([200, "noindex"]);
      const html = await reply.text();
      expect(html).toContain('content="noindex"');
      expect(html).not.toMatch(/careers\.example|Apply on employer site|JobPosting/);
    }
    const expired = await ask(www + "/job/acme-x000000000000");
    expect([expired.status, expired.headers.get("x-robots-tag")]).toEqual([404, "noindex"]);
    expect(siteWorker).not.toHaveBeenCalled();
    expect(network).not.toHaveBeenCalled();
  });
  it("answers its own addresses and leaves the others to the site", async () => {
    const { ask, asked } = await worker(() => new Response("A page"));
    for (const path of ["/jobs", "/jobs/spain?page=2", "/jobs-sitemap-3.xml", "/job/greenhouse-acme-1", "/role/acme-x1"]) {
      const answer = await ask(www + path);
      expect([answer.status, answer.headers.get("strict-transport-security")], path).toEqual([200, "max-age=63072000"]);
    }
    expect(asked.map((req) => new URL(req.url).pathname)).toEqual(["/jobs", "/jobs/spain", "/jobs-sitemap-3.xml", "/job/greenhouse-acme-1", "/job/acme-x1"]);
    siteWorker.mockImplementation(async () => new Response("The site"));
    for (const path of ["/", "/pricing", "/jobsearch", "/roles?limit=1", "/status", "/private/lane-lever", "/build/commit"]) expect(await (await ask(www + path, person, { authorization: "Bearer from-github" })).text(), path).toBe("The site");
    expect(asked).toHaveLength(5);
    expect(network).not.toHaveBeenCalled();
  });
  it("moves historic sitemap addresses to the current index before asking the store", async () => {
    const { ask, asked } = await worker(() => new Response("Missing", { status: 404 }));
    for (let n = 0; n < 16; n++) {
      const res = await ask(www + "/jobs/sitemap/" + n, "bingbot");
      expect([res.status, res.headers.get("location")]).toEqual([301, www + "/jobs-sitemap.xml"]);
    }
    expect(asked).toHaveLength(0);
    expect((await ask(www + "/jobs/sitemap/16")).status).toBe(404);
  });
  it("keeps the visitor's original role address on a temporary failure", async () => {
    const { ask } = await worker(() => new Response("Unavailable", { status: 503 }));
    const res = await ask(www + "/role/acme-x1");
    expect(res.status).toBe(503);
    expect(await res.text()).toContain('rel="canonical" href="' + www + '/role/acme-x1"');
  });
  it("sends bulk readers where vercel.json sends them", async () => {
    const { ask, asked } = await worker(() => new Response("A page"));
    for (const [path, agent, status] of [["/job/a-1", training, 307], ["/role/a-x1", training, 307], ["/jobs/spain", training, 200], ["/jobs/spain", "AhrefsBot/7.0", 307], ["/jobs", "AhrefsBot/7.0", 200], ["/job/a-1", search, 200], ["/jobs/spain", search, 200]] as const) {
      const answer = await ask(www + path, agent);
      expect([answer.status, answer.headers.get("location")], path + " " + agent).toEqual([status, status === 307 ? www + "/robots.txt" : null]);
    }
    expect(asked).toHaveLength(4);
  });
});

describe("kept copies", () => {
  it("never include anything from the builder's side", async () => {
    const { ask } = await worker(() => new Response("state", { headers: { "Cache-Control": "public, max-age=60" } }));
    expect((await ask("/private/lane-lever")).status).toBe(401);
    const answer = await ask("/private/lane-lever", person, { authorization: "Bearer from-github" });
    expect([answer.status, answer.headers.get("cache-control")]).toEqual([200, "private, no-store"]);
  });
  it("never include an answer for one pass holder", async () => {
    const { ask } = await worker(() => new Response("[]", { headers: { "Cache-Control": "public, max-age=60", "Cloudflare-CDN-Cache-Control": "public, max-age=300" } }));
    const answer = await ask("/roles?access=full");
    expect([answer.headers.get("cache-control"), answer.headers.get("cloudflare-cdn-cache-control")]).toEqual(["private, no-store", null]);
  });
});

it("keeps list releases behind the workflow identity and internal files off public routes", async () => {
  const { ask, asked } = await worker(() => Response.json({ pages: 2 }));
  for (const p of ["/build/lists/status", "/build/lists/start", "/build/lists/commit"]) expect((await ask(p)).status).toBe(401);
  expect((await ask("/portion/1")).status).toBe(404);
  expect(asked).toHaveLength(0);
  const status = await ask("/build/lists/status", person, { authorization: "Bearer from-github" });
  expect(status.headers.get("cache-control")).toBe("private, no-store");
  expect(await status.json()).toEqual({ pages: 2 });
});
