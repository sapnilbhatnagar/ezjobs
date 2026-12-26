import { expect, it } from "vitest";
import { build, type CatalogueRow } from "../../scripts/index/build.ts";
import { decode } from "../../shared/jobIndex/codec.ts";
import { JobIndex } from "../../shared/jobIndex/engine.ts";
import { atlasCounts, roleList, searchFilter } from "./api.ts";

const now = Date.parse("2026-12-25T12:00:00Z");
const live = (id: string, title: string): CatalogueRow =>
  [id, title, "greenhouse-oak", "Oak", "Engineering", "Hybrid", new Date(now - 2 * 86400_000).toISOString(), "exact", "city", null, null, null, true, ["london"]];
const { file } = build({
  catalogue: [live("oak-1", "Software Engineer"), live("oak-2", "Data Analyst")],
  cities: [{ id: "london", label: "London", country: "United Kingdom", country_code: "GB" }],
  registered: new Set(["lever:oak"]), now,
  feeds: new Map([["lever:oak", { names: ["Oak"], lights: [
    { id: "a", title: "Project Manager", label: "London, UK", work: 1, url: "https://example.test/a", posted: now / 1000 - 600, text: "Local test.", body: "", flags: 0 },
  ] }]]),
});
const ix = new JobIndex(await decode(file));
const list = (p: URLSearchParams) => roleList(ix, searchFilter(ix, p)!, p, async () => new Map(), false, now / 1000);

it("applies exclusions to titles, employers and locations in search, counts and emails", async () => {
  for (const [query, n] of [['"data analyst"', 1], ['oak -"project manager"', 2], ['london -analyst', 2],
    ['oak -london', 0], ['london -oak', 0], ['-analyst', 2], ['"project manager" -oak', 0]] as const) {
    const params = new URLSearchParams({ query, all: "true", facets: "true" });
    const page = await list(params);
    expect(page?.total, query).toBe(n);
    expect(page?.items.length).toBe(n);
  }
  const p = new URLSearchParams({ roles: '["manager"]', query: "-project" });
  expect((await list(p))?.total).toBe(0);
  expect(atlasCounts(ix, p, now / 1000)?.total).toBe(0);
});

it("uses the internship classification, including when a role family is selected", () => {
  expect(searchFilter(ix, new URLSearchParams({ query: '"internship"' }))).toEqual({ wide: true, words: ["internship"] });
  expect(searchFilter(ix, new URLSearchParams({ query: "internship", roles: '["analyst"]' })))
    .toMatchObject({ level: 1, prefixes: ["analyst"], words: [] });
  expect(searchFilter(ix, new URLSearchParams({ roles: '["intern"]' }))).toMatchObject({ level: 1 });
});

it("only subtracts employers the catalogue matches for the same workplace and date", async () => {
  for (const query of ["", "workplace=Remote", "posted_days=1", "facets=true&posted_days=1&workplace=Remote"]) {
    const p = new URLSearchParams(query), expected = { total: 1, companies: query ? 1 : 0 };
    expect(await list(p), query).toMatchObject(expected);
    expect(atlasCounts(ix, p, now / 1000), query).toMatchObject(expected);
  }
  expect(await list(new URLSearchParams("query=project+management"))).toMatchObject({ total: 1 });
});

it("continues through equal posting times when a combined page ends on a catalogue job", async () => {
  const p = new URLSearchParams("all=true&limit=2");
  const first = await list(p);
  expect(first?.total).toBe(3);
  p.set("cursor", JSON.stringify(first!.next_cursor));
  const next = await list(p);
  expect(next!.items).toHaveLength(1);
  expect(first!.items).not.toContainEqual(next!.items[0]);
});
