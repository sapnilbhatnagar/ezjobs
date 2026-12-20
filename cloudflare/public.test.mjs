import { afterEach, expect, it, vi } from "vitest";
import worker from "./public.mjs";
const env = {
  SUPABASE_URL: "https://test.invalid",
  SUPABASE_PUBLISHABLE_KEY: "public",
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
  const fetch = vi.fn(async (url) =>
    Response.json(
      { ok: true },
      {
        headers: url.includes("test.invalid")
          ? { "Set-Cookie": "discard=true" }
          : {},
      },
    ),
  );
  vi.stubGlobal("fetch", fetch);
  vi.stubGlobal("caches", {
    default: {
      match: (r) => store.get(r.url),
      put: (r, v) => store.set(r.url, v),
    },
  });
  for (const path of ["/pulse", "/cities", "/map", "/recent"]) {
    const res = await read(path);
    expect(res.status).toBe(200);
    expect(res.headers.has("set-cookie")).toBe(false);
    expect((await read(path)).headers.get("x-ezjobs-cache")).toBe("HIT");
  }
  expect(fetch).toHaveBeenCalledTimes(4);
  expect(fetch.mock.calls[0][1].body).toBe('{"p_city":"world"}');
  expect(fetch.mock.calls[1][1].headers.apikey).toBe("public");
  expect(fetch.mock.calls[2][0]).toBe(
    "https://www.ezjobs.company/api/catalogue?atlas=1",
  );
  expect(fetch.mock.calls[3][0]).toBe(
    "https://www.ezjobs.company/api/catalogue?city=world&sort=recent&facets=true&limit=40",
  );
  store.clear();
  fetch.mockResolvedValueOnce(
    Response.json({}, { headers: { "Cache-Control": "private" } }),
  );
  expect((await read("/recent")).status).toBe(503);
  expect(store.size).toBe(0);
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
