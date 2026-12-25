import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CatalogueRole } from "./catalogueTypes";
import { indexPage, indexQuery, interleave, joinPlaces, keepLocally, keptRoles, ranking, savedIndexRoles, sumPages, type RankedRole, type Source } from "./jobIndex";

import { isIndexRole, isJobId, rolePath } from "./shortlist";

const at = (id: string, hours: number, more: Partial<RankedRole> = {}) => ({ id, title: id, published_at: new Date(Date.parse("2026-12-22T12:00:00Z") - hours * 3600000).toISOString(), salary_min: null, excerpt: "", ...more }) as RankedRole;
const list = (rows: RankedRole[], next: Source["next"] = null): Source => ({ rows, next });
const wide = "acme-x0123456789ab";
beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) });
});
afterEach(() => vi.unstubAllGlobals());

describe("joining two lists", () => {
  const recent = ranking("recent");
  it("orders by date, keeps each list's own order and shows a role once", () => {
    const { items } = interleave(list([at("a", 1), at("b", 5)]), list([at("c", 2), at("a", 3), at("d", 9)]), 10, recent);
    expect(items.map((r) => r.id)).toEqual(["a", "c", "b", "d"]);
  });
  it("stops where a list could still hold the next role, then continues without a gap", () => {
    const next = { score: 1, id: "b" };
    const first = interleave(list([at("a", 1), at("b", 5)], next), list([at("c", 2), at("d", 9)]), 10, recent);
    expect(first.items.map((r) => r.id)).toEqual(["a", "c", "b"]);
    expect(first.wide.rows.map((r) => r.id)).toEqual(["d"]);
    const second = interleave({ rows: [...first.live.rows, at("e", 6)], next: null }, first.wide, 10, recent);
    expect(second.items.map((r) => r.id)).toEqual(["e", "d"]);
  });
  it("shows everything one list has when the other is missing", () => {
    expect(interleave(list([]), list([at("a", 1)]), 10, recent).items).toHaveLength(1);
    expect(interleave(list([at("a", 1)]), list([]), 10, recent).items).toHaveLength(1);
  });
  it("ranks title matches first and pay by the stated minimum, and trusts the index's own rank", () => {
    const byTitle = ranking("recent", "data engineers");
    expect(byTitle(at("x", 90, { title: "Senior Data Engineer" }))).toBeGreaterThan(byTitle(at("y", 1, { title: "Account Manager" })));
    expect(ranking("salary")(at("x", 1, { salary_min: 5 }))).toBe(5);
    expect(ranking("salary")(at("x", 1))).toBe(-1);
    expect(byTitle(at("x", 1, { rank: 7 }))).toBe(7);
  });
  it("adds totals and filter counts, and works with either list alone", () => {
    const page = (total: number) => ({ items: [], next_cursor: null, total, companies: 2, today: 1, facets: { posted: { "7": total }, work: { Remote: 1 }, hours: { 5: 1 }, industry: { tech: 1, all: total } } });
    expect(sumPages(page(3), page(4))).toEqual({ total: 7, companies: 4, today: 2, facets: { posted: { "7": 7, "180": 0 }, work: { Remote: 2 }, hours: { 5: 2 }, industry: { tech: 2, all: 7 } } });
    expect(sumPages(null, page(4)).total).toBe(4);
    expect(sumPages(page(3), null).total).toBe(3);
    expect(sumPages({ items: [], total: 1, next_cursor: null }, page(4)).companies).toBeUndefined();
    // Only the index has roles older than 45 days. The live ones are part of six months too.
    const dated = (posted: Record<string, number>) => ({ ...page(1), facets: { ...page(1).facets, posted } });
    expect(sumPages(dated({ "45": 3 }), dated({ "45": 4, "180": 10 })).facets!.posted).toEqual({ "45": 7, "180": 13 });
    expect(sumPages(dated({ "45": 3 }), null).facets!.posted).toEqual({ "45": 3, "180": 3 });
  });
});

describe("asking the index", () => {
  it("recognises only its own ids", () => {
    expect([wide, "greenhouse-acme-123", "a-x0123456789AB", "x0123456789ab"].map(isIndexRole)).toEqual([true, false, false, false]);
    expect([wide, "greenhouse-acme-123"].map(rolePath)).toEqual(["/role/" + wide, "/job/greenhouse-acme-123"]);
    expect(isJobId(wide)).toBe(true);
  });
  it("sends understood options only, in the index's own form", () => {
    expect(indexQuery({ city: "world", query: "", senior_only: undefined, facets: true, posted_days: 1 / 24, roles: ["data"], v: 5, map: 1 })).toBe("city=world&roles=%5B%22data%22%5D&posted_days=hour&facets=true");
  });
  it("never sends a sign-in for an anonymous question", async () => {
    const fetch = vi.fn(async (_url: string, _init?: RequestInit) => Response.json({ items: [], total: 0, next_cursor: null }));
    vi.stubGlobal("fetch", fetch);
    const token = vi.fn(async () => "secret");
    await indexPage({ city: "world" }, undefined, token);
    expect(token).not.toHaveBeenCalled();
    expect(fetch.mock.calls[0][1]).toMatchObject({ credentials: "omit", headers: undefined });
    await indexPage({ city: "world", access: "full" }, undefined, token);
    expect(fetch.mock.calls[1][1]).toMatchObject({ headers: { Authorization: "Bearer secret" } });
  });
  it("leaves the prefetched page for the next request if a search was already cancelled", async () => {
    const first = new Map([["roles?city=world", Promise.resolve(Response.json({ items: [], total: 7 }))]]);
    vi.stubGlobal("window", { ezJobsFirst: first });
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    await expect(indexPage({ city: "world" }, AbortSignal.abort())).rejects.toThrow();
    expect(await indexPage({ city: "world" })).toMatchObject({ total: 7 });
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe("a guest's saved roles", () => {
  const role = (hours: number) => ({ ...at(wide, 0), published_at: new Date(Date.now() - hours * 3600000).toISOString(), title: "Data Analyst", excerpt: "Preview" }) as CatalogueRole;
  const answer = (body: unknown, status = 200) => vi.stubGlobal("fetch", vi.fn(async () => Response.json(body, { status })));
  it("keeps a copy of saved index roles only, and drops it when the role is no longer wanted", async () => {
    answer([role(5)]);
    await savedIndexRoles([wide]);
    keepLocally([wide, "greenhouse-acme-1"]);
    expect(Object.keys(keptRoles())).toEqual([wide]);
    keepLocally([]);
    expect(keptRoles()).toEqual({});
  });
  it("marks a role closed only when the index answered and dropped it early", async () => {
    answer([role(5)]); await savedIndexRoles([wide]); keepLocally([wide]);
    answer([]);
    expect((await savedIndexRoles([wide]))[0]).toMatchObject({ title: "Data Analyst", status: "closed" });
    answer({}, 503);
    expect((await savedIndexRoles([wide]))[0].status).toBeUndefined();
    answer({}, 404);
    expect((await savedIndexRoles([wide]))[0].status).toBeUndefined();
  });
  it("marks missing roles closed only in the batches the index could answer", async () => {
    const other = "other-x0123456789ab";
    localStorage.setItem("ezjobs.kept-roles", JSON.stringify({ [wide]: role(5), [other]: { ...role(1), id: other } }));
    const ids = [wide, ...Array.from({ length: 19 }, (_, n) => "item-" + n), other];
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(Response.json([])).mockRejectedValueOnce(Error("offline")));
    expect((await savedIndexRoles(ids)).map(r => r.status)).toEqual(["closed", undefined]);
    answer([]);
    expect((await savedIndexRoles([...Array(500).fill("skip"), other]))[0].status).toBeUndefined();
  });
  it("leaves an older role open, because the index stops listing it by age", async () => {
    answer([role(24 * 30)]); await savedIndexRoles([wide]); keepLocally([wide]);
    answer([]);
    expect((await savedIndexRoles([wide]))[0].status).toBeUndefined();
  });
});

it("adds the index's towns to the picker without claiming they are on the map", () => {
  const own = { cities: [{ id: "berlin", label: "Berlin", country: "Germany", country_code: "DE", timezone: "", currency: "EUR", lat: 1, lng: 1, zoom: 12, roles: 10 }], regional: [{ id: "country:SE", country: "Sweden", country_code: "SE", roles: 5 }] };
  const { cities, regional } = joinPlaces(own, {
    countries: [{ code: "DE", name: "Germany", roles: 9 }, { code: "SE", name: "Sweden", roles: 7 }, { code: "US", name: "United States", roles: 50 }],
    cities: [{ id: "berlin", label: "Berlin", country_code: "DE", lat: 1, lng: 1, roles: 4 }, { id: "austin", label: "Austin, TX", country_code: "US", lat: 1, lng: 1, roles: 40 }],
  });
  expect(cities.map((c) => [c.id, c.roles, !!c.unmapped])).toEqual([["austin", 40, true], ["berlin", 14, false]]);
  expect(cities.every((c) => c.tech === undefined)).toBe(true);
  expect(regional).toEqual([{ id: "country:SE", country: "Sweden", country_code: "SE", roles: 12 }, { id: "country:US", country: "United States", country_code: "US", roles: 50 }]);
});

it("adds up a place's technology roles only when both sources have counted them", () => {
  const berlin = { id: "berlin", label: "Berlin", country: "Germany", country_code: "DE", timezone: "", currency: "EUR" as const, lat: 1, lng: 1, zoom: 12, roles: 10 };
  const extra = { countries: [{ code: "DE", name: "Germany", roles: 9, tech: 4 }, { code: "SE", name: "Sweden", roles: 3, tech: 1 }], cities: [{ id: "berlin", label: "Berlin", country_code: "DE", lat: 1, lng: 1, roles: 4, tech: 2 }, { id: "bonn", label: "Bonn", country_code: "DE", lat: 1, lng: 1, roles: 5, tech: 0 }] };
  const tech = (more: object) => { const { cities, regional } = joinPlaces({ cities: [{ ...berlin, ...more }], regional: [{ id: "country:SE", country: "Sweden", country_code: "SE", roles: 5, ...more }] }, extra); return [...cities, ...regional].map((c) => [c.id, c.tech]); };
  expect(tech({ tech: 6 })).toEqual([["berlin", 8], ["bonn", 0], ["country:SE", 7]]);
  expect(tech({})).toEqual([["berlin", undefined], ["bonn", 0], ["country:SE", undefined]]);
});
