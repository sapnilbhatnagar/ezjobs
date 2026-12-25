import { afterEach, describe, it, expect, vi } from "vitest";
import type { IncomingMessage, ServerResponse } from "node:http";
import handler from "../api/catalogue";
import { hasFullAccess } from "./session";
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
function response() {
  const headers = new Map<string, string>();
  return {
    headers,
    statusCode: 200,
    body: "",
    setHeader(key: string, value: string) {
      headers.set(key, value);
    },
    end(body: string) {
      this.body = body;
    },
  };
}
async function call(url: string) {
  vi.stubEnv("SUPABASE_URL", "https://project.supabase.co");
  vi.stubEnv("SUPABASE_SECRET_KEY", "test-service-key");
  const res = response();
  await handler(
    {
      url,
      method: "GET",
      headers: {
        authorization: "Bearer private-user-token",
        cookie: "private-cookie",
      },
    } as IncomingMessage,
    res as unknown as ServerResponse,
  );
  return res;
}
describe("public-only catalogue cache boundary", () => {
  it("requires an explicit grant to return full details", async () => {
    vi.stubEnv("SUPABASE_URL", "https://project.supabase.co");
    vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "public-test-key");
    const fetch = vi.fn().mockResolvedValueOnce(Response.json({ active: "false" }))
      .mockResolvedValueOnce(Response.json({ active: true }));
    vi.stubGlobal("fetch", fetch);
    expect(await hasFullAccess("Bearer synthetic-user-token-1234")).toBe(false);
    expect(await hasFullAccess("Bearer synthetic-user-token-1234")).toBe(true);
  });
  it("uses only its own service credential and never private cookies or sessions", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue(
        new Response(
          JSON.stringify({ items: [], total: 0, next_cursor: null }),
        ),
      );
    vi.stubGlobal("fetch", fetch);
    const res = await call("/api/catalogue?city=london");
    expect(res.statusCode).toBe(200);
    expect(res.headers.get("Cache-Control")).toContain("s-maxage=60");
    expect(fetch.mock.calls[0][1].headers).toEqual({
      apikey: "test-service-key",
      "Content-Type": "application/json",
    });
  });
  it("preserves explicit located-office area scope at the cache boundary", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ items: [], total: 0 })));
    vi.stubGlobal("fetch", fetch);
    expect(
      (await call("/api/catalogue?map=1&city=london&located_only=true"))
        .statusCode,
    ).toBe(200);
    expect(JSON.parse(fetch.mock.calls[0][1].body).p_options.located_only).toBe(
      true,
    );
  });
  it("requires located offices for area searches and keeps date-line bounds valid", async () => {
    const fetch = vi.fn().mockResolvedValue(Response.json({ items: [], total: 0 }));
    vi.stubGlobal("fetch", fetch);
    await call("/api/catalogue?map=1&west=178&east=-179&north=20&south=10&located_only=false");
    expect(JSON.parse(fetch.mock.calls[0][1].body).p_options).toMatchObject({ west: 178, east: -179, located_only: true });
  });
  it("asks the database for the 45 days it holds when somebody wants six months, and refuses other periods", async () => {
    const fetch = vi.fn().mockResolvedValue(Response.json({ items: [], total: 0 }));
    vi.stubGlobal("fetch", fetch);
    for (const [asked, sent] of [["180", 45], ["45", 45], ["7", 7], ["hour", "hour"]] as const) {
      await call("/api/catalogue?city=world&posted_days=" + asked);
      expect(JSON.parse(fetch.mock.lastCall![1].body).p_options.posted_days, asked).toBe(sent);
    }
    expect((await call("/api/catalogue?city=world&posted_days=90")).statusCode).toBe(400);
  });
  it("rejects malformed and oversized inputs before contacting the database", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    for (const url of [
      "/api/catalogue?west=5",
      "/api/catalogue?west=-184&east=6&north=4&south=2",
      "/api/catalogue?west=1&east=6&north=1&south=2",
      "/api/catalogue?cursor=bad-json",
      "/api/catalogue?ids=bad-json",
      "/api/catalogue?limit=10000",
      "/api/catalogue?id=../private",
    ]) {
      const res = await call(url);
      expect(res.statusCode).toBe(400);
      expect(res.headers.get("Cache-Control")).toBe("no-store");
    }
    expect(fetch).not.toHaveBeenCalled();
  });
  it("does not cache an unavailable catalogue", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(Error("unavailable")));
    const res = await call("/api/catalogue");
    expect(res.statusCode).toBe(503);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });
});

it("shares only concurrent public atlas reads and recovers after a failed refresh", async () => {
  vi.useFakeTimers();
  const fetch = vi.fn()
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(Response.json({ groups: [] }))
    .mockResolvedValueOnce(Response.json({ items: [], total: 0 }));
  vi.stubGlobal("fetch", fetch);
  const map = () => call("/api/catalogue?atlas=1");
  const failure = await map();
  expect(failure.statusCode).toBe(503);
  expect(failure.headers.get("Cache-Control")).toBe("no-store");
  const [first, second] = await Promise.all([map(), map()]);
  expect(first.headers.get("Cache-Control")).toContain("s-maxage=120");
  expect(fetch.mock.calls[1][0]).toMatch(/rpc\/ezjobs_atlas$/);
  expect(fetch.mock.calls[1][1].body).toBe("{}");
  expect(first.body).toEqual(JSON.stringify({ groups: [] }));
  expect(second.body).toBe(first.body);
  expect((await map()).body).toBe(first.body);
  await call("/api/catalogue?city=world");
  expect(fetch).toHaveBeenCalledTimes(3);
  expect(fetch.mock.calls[2][0]).toMatch(/rpc\/ezjobs_search$/);
  fetch.mockRejectedValue(Error("unavailable"));
  vi.advanceTimersByTime(61_000);
  const [backup, concurrent] = await Promise.all([map(), map()]);
  expect(backup.statusCode).toBe(200);
  expect(backup.body).toBe(first.body);
  expect(concurrent.body).toBe(first.body);
  expect(backup.headers.get("Cache-Control")).toBe("no-store");
  expect(fetch).toHaveBeenCalledTimes(4);
  vi.advanceTimersByTime(239_000);
  expect((await map()).statusCode).toBe(503);
});
