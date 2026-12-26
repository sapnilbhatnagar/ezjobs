import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { firstPage, type SearchOptions } from "./useCatalogue";

vi.mock("./backend", () => ({
  getBackend: async () => ({ auth: { getSession: async () => ({ data: { session: { access_token: "test" } } }) } }),
}));

const opening = { city: "world", tech_only: true, sort: "recent", facets: true };
const read = (options: SearchOptions = opening, refresh = false, country?: string) =>
  firstPage(options, "both", country, new AbortController().signal, refresh);
const request = vi.fn(async (url: string, _init?: RequestInit) =>
  Response.json({ items: [], next_cursor: null, total: url.includes("/roles?") ? 2 : 5 }));

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", request);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  request.mockClear();
});

it("reuses a complete public browse result for 15 seconds, but refresh and cancellation win", async () => {
  const page = await read(opening, true);
  expect(page.total).toBe(7);
  vi.advanceTimersByTime(14999);
  expect(await read()).toBe(page);
  await expect(firstPage(opening, "both", undefined, AbortSignal.abort())).rejects.toMatchObject({ name: "AbortError" });
  expect(request).toHaveBeenCalledTimes(2);
  vi.advanceTimersByTime(1);
  expect(await read()).not.toBe(page);
  await read(opening, true);
  await read({ ...opening, v: 13 });
  await read();
  expect(request).toHaveBeenCalledTimes(10);
});

it("keeps custom searches, paid access, other countries and industry choices separate", async () => {
  await read(opening, true);
  for (const patch of [{ query: "private" }, { access: "full" as const }, { posted_days: 7 as const }]) {
    const options = { ...opening, ...patch };
    const page = await read(options);
    expect(await read(options)).not.toBe(page);
  }
  await read({ ...opening, tech_only: undefined });
  const london = { ...opening, city: "london" };
  await read(london);
  await read(london, false, "GB");
  expect(request).toHaveBeenCalledTimes(20);
});

it("does not reuse a partial result if the index failed", async () => {
  await request.withImplementation(async url =>
    Response.json({ items: [], total: 5, next_cursor: null }, { status: url.includes("/roles?") ? 503 : 200 }),
    async () => { expect((await read(opening, true)).total).toBe(5); });
  expect((await read()).total).toBe(7);
  expect(request).toHaveBeenCalledTimes(4);
});

const found = (id = "acme-x0123456789ab") => Response.json({ items: [{ id, title: "Analyst", published_at: "2026-12-20" }], total: 1, next_cursor: null });

it("shows matching index roles when live search stalls, without a second slow read", async () => {
  const pending = vi.fn((url: string, init: RequestInit) => url.includes("/roles?") ? Promise.resolve(found())
    : new Promise<Response>((_, reject) => init.signal!.addEventListener("abort", () => reject(init.signal!.reason))));
  vi.stubGlobal("fetch", pending);
  const page = read({ city: "world", query: "analyst" });
  await vi.advanceTimersByTimeAsync(4001);
  expect(await page).toMatchObject({ partial: true, total: 1, joined: { items: [{ id: "acme-x0123456789ab" }] } });
  expect(pending).toHaveBeenCalledTimes(2);
});

it("waits for the wider index before declaring an empty search", async () => {
  vi.stubGlobal("fetch", async (url: string) => {
    if (!url.includes("/roles?")) return Response.json({ items: [], total: 0, next_cursor: null });
    await new Promise(done => setTimeout(done, 1600));
    return found();
  });
  const page = read({ city: "world", query: "analyst" });
  await vi.advanceTimersByTimeAsync(1700);
  expect(await page).toMatchObject({ partial: false, total: 1 });
});

it("retries live-only failures, honours cancellation and waits longer on manual retry", async () => {
  let live = 0;
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    if (url.includes("/roles?")) return url.includes("sector") ? Response.json({ items: [], total: 0 }) : found();
    if (++live === 1) return new Response(null, { status: 503 });
    await new Promise(done => setTimeout(done, 5000));
    init.signal!.throwIfAborted();
    return found("lever-acme-123");
  });
  const sector = read({ city: "world", sector: "finance" });
  await vi.advanceTimersByTimeAsync(6600);
  expect(await sector).toMatchObject({ partial: false, total: 1 });
  const manual = read({ city: "world", query: "analyst" }, true);
  await vi.advanceTimersByTimeAsync(5001);
  expect(await manual).toMatchObject({ partial: false, total: 2 });
  const source = new AbortController();
  const cancelled = firstPage(opening, "both", undefined, source.signal, true);
  const rejected = expect(cancelled).rejects.toMatchObject({ name: "AbortError" });
  source.abort();
  await vi.advanceTimersByTimeAsync(5001);
  await rejected;
});
