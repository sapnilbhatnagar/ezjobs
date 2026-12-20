import { afterEach, expect, it, vi } from "vitest";
import { publicRead } from "./publicRead";
afterEach(() => {
  vi.unstubAllGlobals();
});
it("never sends credentials, user searches or paid reads to the shared cache", async () => {
  const fetch = vi.fn(async (_url: string, _options: RequestInit) =>
    Response.json({}),
  );
  vi.stubGlobal("fetch", fetch);
  for (const q of [
    "atlas=1",
    "geographies=1",
    "pulse=1&city=world",
    "city=world&sort=recent&facets=true&limit=40",
  ])
    await publicRead(q);
  for (const [url, options] of fetch.mock.calls) {
    expect(url).toMatch(
      /^https:\/\/ezjobs-public\.[a-z0-9]+\.workers\.dev\/[a-z]+$/,
    );
    expect(options.credentials).toBe("omit");
    expect(options.referrerPolicy).toBe("no-referrer");
  }
  fetch.mockClear();
  await publicRead("atlas=1", undefined, { Authorization: "Bearer fixture" });
  for (const q of [
    "query=private",
    "city=world&access=full",
    "id=abc",
    "geographies=1&v=12",
  ])
    await publicRead(q);
  expect(
    fetch.mock.calls.every(([url]) => url.startsWith("/api/catalogue?")),
  ).toBe(true);
});
it("falls back on edge errors but respects a cancelled search", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(new Response("", { status: 503 }))
    .mockResolvedValueOnce(Response.json({}))
    .mockRejectedValue(new Error("offline"));
  vi.stubGlobal("fetch", fetch);
  expect((await publicRead("atlas=1")).ok).toBe(true);
  expect(fetch.mock.calls[1][0]).toBe("/api/catalogue?atlas=1");
  await expect(publicRead("atlas=1", AbortSignal.abort())).rejects.toThrow();
  expect(fetch).toHaveBeenCalledTimes(3);
});

it("reuses a startup response once and leaves it untouched for a private read", async () => {
  const first = new Map([
    ["map", Promise.resolve(Response.json({ cached: true }))],
  ]);
  vi.stubGlobal("window", { ezJobsFirst: first });
  const fetch = vi.fn(async () => Response.json({ cached: false }));
  vi.stubGlobal("fetch", fetch);
  await publicRead("atlas=1", undefined, { authorization: "Bearer fixture" });
  expect(fetch).toHaveBeenCalledWith(
    "/api/catalogue?atlas=1",
    expect.anything(),
  );
  expect(await (await publicRead("atlas=1")).json()).toEqual({ cached: true });
  expect(first.size).toBe(0);
  expect(await (await publicRead("atlas=1")).json()).toEqual({ cached: false });
  expect(fetch).toHaveBeenCalledTimes(2);
});

it("respects cancellation with a prefetched response, and retries failed reads at the origin", async () => {
  const first = new Map([["map", Promise.resolve<Response | null>(null)]]);
  vi.stubGlobal("window", { ezJobsFirst: first });
  const fetch = vi.fn(async () => Response.json({}));
  vi.stubGlobal("fetch", fetch);
  await publicRead("atlas=1");
  expect(fetch).toHaveBeenCalledWith(
    "/api/catalogue?atlas=1",
    expect.anything(),
  );
  first.set("map", Promise.resolve(Response.json({})));
  await expect(publicRead("atlas=1", AbortSignal.abort())).rejects.toThrow();
  expect(fetch).toHaveBeenCalledTimes(1);
});

it("falls back when an edge response is interrupted after the headers", async () => {
  const stream = new ReadableStream({
    start(controller) {
      controller.error(new Error("timeout"));
    },
  });
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(
      new Response(stream, { headers: { "Content-Type": "application/json" } }),
    )
    .mockResolvedValueOnce(Response.json({ source: "origin" }));
  vi.stubGlobal("fetch", fetch);
  expect(await (await publicRead("atlas=1")).json()).toEqual({
    source: "origin",
  });
  expect(fetch.mock.calls[1][0]).toBe("/api/catalogue?atlas=1");
});
