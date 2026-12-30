import { afterEach, expect, it, vi } from "vitest";
import { DEFAULT_POSTED } from "../../shared/postingWindows";
import { isPublicBrowse, publicEdge, publicRead } from "./publicRead";
afterEach(() => {
  vi.useRealTimers();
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
    "city=world&tech_only=true&sort=recent&facets=true&limit=40",
  ])
    await publicRead(q);
  for (const [url, options] of fetch.mock.calls) {
    expect(url).toMatch(
      /^https:\/\/ezjobs-public\.[a-z0-9]+\.workers\.dev\/(?:tech-)?[a-z]+$/,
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
it("serves only the two default London map lists from the matching public browse view", async () => {
  const fetch = vi.fn(async (_url: string, _options: RequestInit) => Response.json({}));
  vi.stubGlobal("fetch", fetch);
  for (const tech of [true, false]) {
    const query = `city=london&sort=recent${tech ? "&tech_only=true" : ""}&posted_days=${DEFAULT_POSTED}&limit=40`;
    expect(isPublicBrowse(query)).toBe(true);
    await publicRead(query);
    expect(fetch).toHaveBeenLastCalledWith(publicEdge + (tech ? "/tech-london" : "/london"),
      expect.objectContaining({ credentials: "omit", referrerPolicy: "no-referrer" }));
    await publicRead(query, undefined, { Authorization: "Bearer fixture" });
    expect(fetch.mock.calls.at(-1)?.[0]).toBe("/api/catalogue?" + query);
    for (const other of [
      ...["map=1", "access=full", "query=developer", "west=0", "v=10", "cursor=a"].map(x => query + "&" + x),
      query.replace("london", "berlin"), query.replace("45", "21"), query.replace("recent", "salary"),
    ]) {
      expect(isPublicBrowse(other)).toBe(false);
      await publicRead(other);
      expect(fetch.mock.calls.at(-1)?.[0]).toBe("/api/catalogue?" + other);
    }
  }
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
  expect(fetch).toHaveBeenCalledTimes(2);
});
it("bounds private searches while allowing navigation to cancel them earlier", async () => {
  const fetch = vi.fn(async (_url: string, _options: RequestInit) => Response.json({}));
  vi.stubGlobal("fetch", fetch);
  await publicRead("query=private");
  expect(fetch.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
  const controller = new AbortController();
  await publicRead("query=private", controller.signal);
  controller.abort();
  expect(fetch.mock.calls[1][1].signal?.aborted).toBe(true);
  await expect(publicRead("query=private", controller.signal)).rejects.toThrow();
  expect(fetch).toHaveBeenCalledTimes(2);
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

it("hands off the parsed public map without another JSON round trip", async () => {
  const body = { groups: [["company", "Engineering"]] };
  const response = Response.json(body);
  const parse = vi.spyOn(response, "json").mockResolvedValue(body);
  vi.stubGlobal("fetch", async () => response);
  const result = await publicRead("atlas=1");
  expect(await result.json()).toBe(body);
  expect(parse).toHaveBeenCalledTimes(1);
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

it("uses the first complete public body and cancels a stalled edge", async () => {
  vi.useFakeTimers();
  const fetch = vi
    .fn()
    .mockImplementationOnce(() => new Promise(() => {}))
    .mockResolvedValueOnce(Response.json({ via: "origin" }));
  vi.stubGlobal("fetch", fetch);
  const read = publicRead("atlas=1");
  await vi.advanceTimersByTimeAsync(999);
  expect(fetch).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(1);
  expect(await (await read).json()).toEqual({ via: "origin" });
  expect(fetch.mock.calls[0][1].signal.aborted).toBe(true);
  expect(fetch).toHaveBeenCalledTimes(2);
});

it("counts the time already spent on inline reads and stops a losing backup", async () => {
  vi.useFakeTimers();
  let done!: (r: Response) => void;
  const first = new Map([
    [
      "map",
      new Promise<Response>((resolve) => {
        done = resolve;
      }),
    ],
  ]);
  vi.stubGlobal("window", {
    ezJobsFirst: first,
    ezJobsStarted: performance.now() - 900,
  });
  const fetch = vi.fn(() => new Promise(() => {}));
  vi.stubGlobal("fetch", fetch);
  const read = publicRead("atlas=1");
  await vi.advanceTimersByTimeAsync(105);
  expect(fetch).toHaveBeenCalledTimes(1);
  done(Response.json({ via: "edge" }));
  expect(await (await read).json()).toEqual({ via: "edge" });
  expect(vi.getTimerCount()).toBe(0);
});

it("cancels a pending read without waking the origin", async () => {
  vi.useFakeTimers();
  const fetch = vi.fn(
    (_url, init) =>
      new Promise((_resolve, reject) => {
        init.signal.addEventListener("abort", () => reject(init.signal.reason));
      }),
  );
  vi.stubGlobal("fetch", fetch);
  const ac = new AbortController();
  const read = publicRead("atlas=1", ac.signal);
  ac.abort();
  await expect(read).rejects.toThrow();
  await vi.advanceTimersByTimeAsync(6000);
  expect(fetch).toHaveBeenCalledTimes(1);
});

it("bounds two stalled public services to one request each", async () => {
  vi.useFakeTimers();
  const fetch = vi.fn(
    (_url, init) =>
      new Promise((_resolve, reject) => {
        init.signal.addEventListener("abort", () => reject(init.signal.reason));
      }),
  );
  vi.stubGlobal("fetch", fetch);
  const assertion = expect(publicRead("atlas=1")).rejects.toThrow();
  await vi.advanceTimersByTimeAsync(5500);
  await assertion;
  expect(fetch).toHaveBeenCalledTimes(2);
});

it("stops waiting immediately if a prefetched request is cancelled", async () => {
  const first = new Map([["map", new Promise(() => {})]]);
  vi.stubGlobal("window", { ezJobsFirst: first });
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  const ac = new AbortController();
  const read = publicRead("atlas=1", ac.signal);
  ac.abort();
  await expect(read).rejects.toMatchObject({ name: "AbortError" });
  expect(fetch).not.toHaveBeenCalled();
});

it("discards corrupt JSON before picking a winner", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(
      new Response('{"broken":', {
        headers: { "Content-Type": "application/json" },
      }),
    )
    .mockResolvedValueOnce(Response.json({ via: "backup" }));
  vi.stubGlobal("fetch", fetch);
  expect(await (await publicRead("atlas=1")).json()).toEqual({ via: "backup" });
  expect(fetch).toHaveBeenCalledTimes(2);
});

it.each([["london","london"],["country%3AGB","uk"],["country%3ADE","germany"],["country%3ANL","netherlands"]])(
  "uses the anonymous cache only for the exact %s page", async (city, path) => {
    const fetch = vi.fn(async (_url: string) => Response.json({}));
    vi.stubGlobal("fetch", fetch);
    const query = `city=${city}&sort=recent&facets=true&limit=40`;
    await publicRead(query);
    expect(fetch.mock.calls[0][0]).toMatch("workers.dev/" + path);
    await publicRead(query.replace("&", "&tech_only=true&"));
    expect(fetch.mock.calls.pop()![0]).toMatch("workers.dev/tech-" + path);
    await publicRead(`pulse=1&city=${city}`);
    expect(fetch.mock.calls[1][0]).toMatch("workers.dev/pulse/" + path);
    await publicRead(`pulse=1&city=${city}`, undefined, { authorization: "Bearer fixture" });
    await publicRead(query + "&v=12");
    await publicRead(query, undefined, { authorization: "Bearer fixture" });
    await publicRead(query + "&workplace=Remote");
    expect(fetch.mock.calls.slice(2).every(([url]) => url.startsWith("/api/catalogue?"))).toBe(true);
  },
);
