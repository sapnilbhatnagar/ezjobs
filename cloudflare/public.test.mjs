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
