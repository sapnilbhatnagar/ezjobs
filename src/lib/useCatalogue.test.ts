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
