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
