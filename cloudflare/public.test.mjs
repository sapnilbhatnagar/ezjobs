import { afterEach, expect, it, vi } from "vitest";
import worker from "./public.mjs";
import { handleBrowse } from "../supabase/functions/public-browse/handler.ts";
import { isOpenRole, redactPage } from "../src/lib/accessRules.ts";
const env = {
  SUPABASE_URL: "https://test.invalid",
  SUPABASE_PUBLISHABLE_KEY: "public",
  EZJOBS_PREVIEW_KEY: "a".repeat(64),
};
const base = "https://worker.invalid";
const read = (path, init) =>
  worker.fetch(new Request(base + path, init), env, { waitUntil: vi.fn() });
afterEach(() => vi.unstubAllGlobals());
it("never forwards secrets, filters or arbitrary paths", async () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  for (const [path, options] of [
    ["/jobs?access=full"],
    ["/admin"],
    ["/recent", { headers: { authorization: "Bearer secret" } }],
    ["/cities", { headers: { cookie: "user=secret" } }],
    ["/pulse", { method: "POST" }],
  ]) {
    expect((await read(path, options)).status).toBe(400);
  }
  expect(fetch).not.toHaveBeenCalled();
});
it("uses anonymous RPCs and caches only successful public responses", async () => {
  const store = new Map();
  const page = { total: 40, items: Array.from({ length: 40 }, (_, n) => ({
    id: "job-" + n, title: "Developer", company: { id: "firm-" + Math.floor(n / 3) },
    excerpt: "Detail", description: null, source_url: "https://example.com/" + n,
  })) };
  const rpc = vi.fn(async (name) => name === "ezjobs_atlas"
    ? { cities: [], firms: [], groups: [], points: [] }
    : structuredClone(page));
  const fetch = vi.fn(async (url, options) =>
    url.endsWith("/public-browse")
      ? handleBrowse(new Request(url, options), env.EZJOBS_PREVIEW_KEY, rpc)
      : Response.json({ ok: true }, { headers: { "Set-Cookie": "discard=true" } }));
  vi.stubGlobal("fetch", fetch);
  vi.stubGlobal("caches", {
    default: {
      match: (r) => store.get(r.url),
      put: (r, v) => store.set(r.url, v),
    },
  });
  for (const path of ["/pulse", "/cities", "/map", "/recent", "/tech-recent"]) {
    const res = await read(path);
    expect(res.status).toBe(200);
    expect(res.headers.has("set-cookie")).toBe(false);
    const cached = await read(path);
    expect(cached.headers.get("x-ezjobs-cache")).toBe("HIT");
    if (path === "/recent") {
      expect(page.items.some((j) => isOpenRole(j.id, j.company.id))).toBe(true);
      const expected = redactPage(JSON.stringify(page));
      expect(expected).toContain('"locked":true');
      expect(await res.text()).toBe(expected);
      expect(await cached.text()).toBe(expected);
    }
  }
  expect(fetch).toHaveBeenCalledTimes(5);
  expect(fetch.mock.calls[0][1].body).toBe('{"p_city":"world"}');
  expect(fetch.mock.calls[1][1].headers.apikey).toBe("public");
  for (const [url, options] of fetch.mock.calls.slice(2)) {
    expect(url).toBe("https://test.invalid/functions/v1/public-browse");
    expect(JSON.stringify(options)).not.toContain(env.EZJOBS_PREVIEW_KEY);
    expect(options.headers.Authorization).toBeUndefined();
  }
  expect(rpc.mock.calls).toEqual([
    ["ezjobs_atlas", {}],
    ["ezjobs_search", { p_options: { city: "world", query: "", sort: "recent", limit: 40, facets: true } }],
    ["ezjobs_search", { p_options: { city: "world", tech_only: true, query: "", sort: "recent", limit: 40, facets: true } }],
  ]);
  store.clear();
  fetch.mockResolvedValueOnce(new Response('{"items":[{"id":"a"},{"id"', { headers: { "Content-Type": "application/json", "X-EzJobs-View": "recent" } }));
  expect((await read("/recent")).status).toBe(503);
  expect(store.size).toBe(0);
  fetch.mockResolvedValueOnce(
    Response.json({}, { headers: { "X-EzJobs-View": "recent", "Cache-Control": "private" } }),
  );
  expect((await read("/recent")).status).toBe(503);
  fetch.mockResolvedValueOnce(Response.json({}, { headers: { "X-EzJobs-View": "map" } }));
  expect((await read("/recent")).status).toBe(503);
  expect(store.size).toBe(0);
});

it("serves the last good list when the database fails or is slow, but never an old pulse", async () => {
  const store = new Map();
  vi.stubGlobal("caches", { default: {
    match: (r) => store.get(r.url)?.clone(),
    put: (r, v) => void store.set(r.url, v),
  } });
  const answer = (n) => Response.json({ n }, { headers: { "X-EzJobs-View": "recent" } });
  const fetch = vi.fn(async () => answer(1));
  vi.stubGlobal("fetch", fetch);
  expect(await (await read("/recent")).json()).toEqual({ n: 1 });
  expect((await read("/pulse")).status).toBe(200);
  // The fresh copies expire. Only the saved list is left.
  const expire = () => { store.delete(base + "/recent"); store.delete(base + "/pulse"); };
  expire();
  for (const broken of [
    async () => { throw Error("offline"); },
    async () => Response.json({}, { status: 503 }),
    async () => new Response(new ReadableStream({ start: (c) => c.error(Error("cut off")) }),
      { headers: { "Content-Type": "application/json", "X-EzJobs-View": "recent" } }),
  ]) {
    fetch.mockImplementation(broken);
    const kept = await read("/recent");
    expect(kept.status).toBe(200);
    expect(kept.headers.get("x-ezjobs-cache")).toBe("SAVED");
    expect(await kept.json()).toEqual({ n: 1 });
    expect((await read("/pulse")).status).toBe(503);
    expect((await read("/cities")).status).toBe(503);
  }
  // A slow answer does not hold the visitor up, and still replaces both copies when it lands.
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  try {
    let land;
    fetch.mockImplementation(() => new Promise((done) => { land = () => done(answer(2)); }));
    const until = async (ready) => { while (!ready()) await new Promise(setImmediate); };
    const waiting = read("/recent");
    await until(() => land);
    await vi.advanceTimersByTimeAsync(2100);
    expect(await (await waiting).json()).toEqual({ n: 1 });
    land();
    await until(() => store.has(base + "/recent"));
    const next = await read("/recent");
    expect(next.headers.get("x-ezjobs-cache")).toBe("HIT");
    expect(await next.json()).toEqual({ n: 2 });
    expire();
    fetch.mockRejectedValue(Error("offline"));
    expect(await (await read("/recent")).json()).toEqual({ n: 2 });
  } finally { vi.useRealTimers(); }
  // Nobody can request a saved copy directly.
  expect((await read("/recent?saved")).status).toBe(400);
});

it("fetches a verified image from fixed logo services and caches it anonymously", async () => {
  const store = new Map();
  const fetch = vi.fn(async () => new Response(new Uint8Array([
    137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13,
  ])));
  vi.stubGlobal("fetch", fetch);
  vi.stubGlobal("caches", { default: {
    match: (key) => store.get(key.url),
    put: (key, response) => store.set(key.url, response),
  } });
  for (const state of ["MISS", "HIT"]) {
    const response = await read("/api/logo?domain=example.com");
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/png");
    expect(response.headers.get("x-ezjobs-cache")).toBe(state);
    expect(response.headers.get("access-control-allow-origin")).toBe("https://www.ezjobs.company");
  }
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(fetch.mock.calls[0][0]).toBe("https://www.google.com/s2/favicons?domain=example.com&sz=128");
});

it("reads the logo an employer's own board states, from that system's hosts only", async () => {
  vi.stubGlobal("caches", { default: { match: () => undefined, put: () => undefined } });
  const png = () => new Response(new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13]));
  const stated = (logoUrl) => vi.fn(async (url) => String(url).endsWith("/careers/company-info") ? Response.json({ result: { logoUrl } }) : png());
  let fetch = stated("https://images7.bamboohr.com/1/logos/cropped.jpg?v=2");
  vi.stubGlobal("fetch", fetch);
  expect((await read("/api/logo?board=" + encodeURIComponent("https://a3.bamboohr.com/careers"))).status).toBe(200);
  expect(fetch.mock.calls.map(([url]) => url)).toEqual(["https://a3.bamboohr.com/careers/company-info", "https://images7.bamboohr.com/1/logos/cropped.jpg?v=2"]);
  fetch = stated("https://images7.bamboohr.com.example.org/logo.png");
  vi.stubGlobal("fetch", fetch);
  expect((await read("/api/logo?board=" + encodeURIComponent("https://a4.bamboohr.com/careers"))).status).toBe(404);
  expect(fetch).toHaveBeenCalledTimes(1);
  fetch = vi.fn(async (url) => String(url).startsWith("https://jobs.eu.lever.co/") ? new Response('<img alt="Acme logo" src="https://lever-client-logos.s3.amazonaws.com/acme.png">') : png());
  vi.stubGlobal("fetch", fetch);
  expect((await read("/api/logo?board=" + encodeURIComponent("https://jobs.eu.lever.co/acme"))).status).toBe(200);
});

it("rejects nested URLs, extra options, mixed requests and private headers", async () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  for (const tail of [
    "domain=127.0.0.1", "domain=https://example.org/site", "domain=example.com&access=full",
    "board=https://jobs.ashbyhq.com/company%3Fuser%3Dvisitor", "board=https://example.com/company",
    "domain=one.com&domain=two.com", "board=https://jobs.lever.co/example/123",
  ]) expect((await read("/api/logo?" + tail)).status).toBe(400);
  expect((await read("/api/logo?domain=example.org", { headers: {cookie: "private"} })).status).toBe(400);
  expect(fetch).not.toHaveBeenCalled();
});

it("ignores HTML, SVG and oversized logo responses even with an image content type", async () => {
  const put = vi.fn();
  vi.stubGlobal("caches", { default: { match: vi.fn(), put } });
  for (const value of ["<svg/>", "<!doctype html>", new Uint8Array(1_500_001)]) {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(value, { headers: {"content-type":"image/png"} })));
    expect((await read("/api/logo?domain=example.org")).status).toBe(404);
  }
  expect(put).not.toHaveBeenCalled();
});

it("isolates signed regional copies and preserves redaction on failure", async () => {
  const store = new Map();
  vi.stubGlobal("caches", { default: {
    match: (r) => store.get(r.url)?.clone(), put: (r, v) => store.set(r.url, v),
  } });
  const rpc = vi.fn(async (_, { p_options }) => ({
    items: [], total: p_options.city.length,
  }));
  const fetch = vi.fn(async (url, options) =>
    handleBrowse(new Request(url, options), env.EZJOBS_PREVIEW_KEY, rpc));
  vi.stubGlobal("fetch", fetch);
  for (const [path, city] of [["london","london"],["uk","country:GB"],["germany","country:DE"],["netherlands","country:NL"]]) {
    const page = await read("/" + path);
    expect(page.status).toBe(200);
    expect(rpc.mock.calls.at(-1)[1].p_options.city).toBe(city);
    store.delete(base + "/" + path);
    fetch.mockRejectedValueOnce(Error("offline"));
    const saved = await read("/" + path);
    expect(saved.headers.get("X-EzJobs-Cache")).toBe("SAVED");
    expect(await saved.json()).toEqual(await page.json());
    expect((await read("/" + path + "?saved")).status).toBe(400);
  }
});

it("shares short regional pulses only for fixed markets, without stale signals", async () => {
  const store = new Map();
  vi.stubGlobal("caches", { default: {
    match: (r) => store.get(r.url)?.clone(), put: (r, v) => store.set(r.url, v),
  } });
  const fetch = vi.fn(async (url, init) => Response.json(JSON.parse(init.body)));
  vi.stubGlobal("fetch", fetch);
  for (const [path, city] of [["london","london"],["uk","country:GB"],["germany","country:DE"],["netherlands","country:NL"]]) {
    const key = "/pulse/" + path;
    expect(await (await read(key)).json()).toEqual({ p_city: city });
    expect(fetch.mock.calls.at(-1)[0]).toBe(env.SUPABASE_URL + "/rest/v1/rpc/ezjobs_pulse");
    expect((await read(key)).headers.get("X-EzJobs-Cache")).toBe("HIT");
    store.delete(base + key);
    fetch.mockRejectedValueOnce(Error("offline"));
    expect((await read(key)).status).toBe(503);
    expect(store.size).toBe(0);
  }
  expect((await read("/pulse/other")).status).toBe(400);
});
