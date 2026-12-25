import { describe, it, expect } from "vitest";
import { aggregate, indexTowns, mapLabels, rolePin, emptyFilters, withIndex, type AtlasData } from "./atlasData";
import { isWorldMap } from "./cityAtlas";
import { LAST_HOUR, POSTED_WINDOWS } from "../../shared/postingWindows";
const data: AtlasData = {
  cities: ["london", "manchester", "paris"].map((id) => ({
    id,
    label: id,
    lat: 1,
    lng: 2,
    country: id === "paris" ? "France" : "UK",
    country_code: id === "paris" ? "FR" : "GB",
  })),
  firms: ["stripe-com", "local"].map((id) => ({
    id,
    name: id,
    website: "",
    mark: "",
    color: "",
    sectors: id === "local" ? ["health"] : ["finance"],
  })),
  groups: [
    [
      "stripe-com",
      "Design",
      "Hybrid",
      false,
      ["london", "manchester", "paris"],
      2,
    ],
    ["local", "Product", "Remote", true, ["london", "manchester"], 3],
  ],
  points: ["stripe-com", "local"].map((company_id) => ({
    company_id,
    city_id: "london",
    lat: 1,
    lng: 2,
    accuracy: "city",
  })),
};
it("keeps multi-city jobs unique globally and within each country", () => {
  expect(aggregate(data, emptyFilters, "").total).toBe(5);
  const uk = aggregate(data, { ...emptyFilters, country: "GB" }, "");
  expect(uk.total).toBe(5);
  expect(uk.markets.map((c) => c.roles)).toEqual([5, 5]);
  expect(isWorldMap("/map", "?focus=london", "")).toBe(true);
});
it("separates country-wide roles from employer pins", () => {
  const london = aggregate(data, emptyFilters, "london");
  expect(london.broadCount).toBe(3);
  expect(london.points.map((p) => p.id)).toEqual(["stripe-com"]);
  expect(
    aggregate(data, { ...emptyFilters, workplace: "Remote" }, "london").points,
  ).toEqual([]);
});

it("narrows one map snapshot cumulatively from 45 days to the last hour", () => {
  const snapshot: AtlasData = {
    ...data,
    groups: [0, 1, 3, 7, 14, 21, 30, 45].map((bucket) => [
      "stripe-com", "Design", "Hybrid", false, ["london", "paris"], 1, bucket,
    ]),
  };
  const own = POSTED_WINDOWS.filter((option) => option.days <= 45);
  // The live catalogue holds nothing older, so six months adds nothing here. The index brings those.
  expect(aggregate(snapshot, emptyFilters, "", 180).total).toBe(own.length);
  for (const [i, option] of own.entries()) {
    const result = aggregate(snapshot, emptyFilters, "", option.days);
    const expected = own.length - i;
    expect(result.total).toBe(expected);
    expect(result.employers[0].roles).toBe(expected);
    expect(result.markets.map((c) => c.roles)).toEqual([expected, expected]);
    expect(aggregate(snapshot, emptyFilters, "london", option.days).points[0].roles).toBe(expected);
  }
});

it("does not create city pins for older or regional jobs outside a short window", () => {
  const snapshot: AtlasData = {
    ...data,
    groups: [
      ["stripe-com", "Design", "Hybrid", false, ["london"], 3, 30],
      ["stripe-com", "Design", "Remote", true, ["country:GB"], 2, 0],
    ],
  };
  expect(aggregate(snapshot, emptyFilters, "london", 21)).toMatchObject({
    total: 0, markets: [], points: [], employers: [],
  });
  expect(aggregate(snapshot, { ...emptyFilters, country: "GB" }, "", LAST_HOUR))
    .toMatchObject({ total: 2, markets: [], points: [], broadCount: 2 });
  expect(aggregate(snapshot, emptyFilters, "london", 30).total).toBe(3);
});

it("does not report legacy cached counts as recent postings", () => {
  expect(aggregate(data, emptyFilters, "", LAST_HOUR).total).toBe(0);
  expect(aggregate(data, emptyFilters, "", 21).total).toBe(5);
});
it("opens on technology and shows every industry when asked", () => {
  const mixed: AtlasData = { ...data, groups: [["stripe-com", "Design", "Hybrid", false, ["london"], 4, 7, 1], ["local", "Design", "Hybrid", false, ["london"], 3, 7, 0], ["local", "Engineering", "Hybrid", false, ["london", "paris"], 2, 7, 1]] };
  const total = (industry: string, city = "") => aggregate(mixed, { ...emptyFilters, industry }, city).total;
  expect([total(""), total("all"), total("health")]).toEqual([6, 9, 5]);
  expect([total("", "paris"), total("all", "paris")]).toEqual([2, 2]);
  // A copy from before technology was counted shows everything.
  expect(aggregate(data, emptyFilters, "").total).toBe(aggregate(data, { ...emptyFilters, industry: "all" }, "").total);
});
it("intersects industry, team, YC and city constraints", () => {
  const yc = { ...emptyFilters, yc: true, industry: "finance", team: "Design" };
  expect(aggregate(data, yc, "paris").total).toBe(2);
  expect(aggregate(data, { ...yc, team: "Product" }, "london").total).toBe(0);
  expect(
    aggregate(data, { ...emptyFilters, industry: "health" }, "paris").total,
  ).toBe(0);
});

it("counts regional listings without inflating a city or creating a point", () => {
  const a: AtlasData = { ...data, groups: [["local", "Sales", "Hybrid", true, ["country:GB"], 3]] };
  expect(aggregate(a, emptyFilters, "")).toMatchObject({ total: 3, markets: [], points: [] });
  expect(aggregate(a, { ...emptyFilters, country: "GB" }, "").total).toBe(3);
  expect(aggregate(a, { ...emptyFilters, country: "FR" }, "").total).toBe(0);
  expect(aggregate(a, emptyFilters, "london").total).toBe(0);
});

it("counts active countries even when none of their roles has a city", () => {
  const a: AtlasData = { ...data, groups: [...data.groups, ["local", "Sales", "Remote", true, ["country:NZ"], 2]] };
  const result = aggregate(a, { ...emptyFilters, country: "NZ" }, "");
  expect([...result.lands.keys()]).toEqual(["NZ"]);
  expect(result).toMatchObject({ total: 2, markets: [], points: [], broadCount: 2 });
  expect([...aggregate(a, emptyFilters, "").lands.keys()]).toEqual(["GB", "FR", "NZ"]);
});

it("focuses only the selected role's matching mapped city", () => {
  const office = {id: "a", city_id: "paris", area:"", lat:48.85, lng:2.35, location_precision:"city"};
  const role = {
    title: "Test", company: {id:"local", name:"Local"}, location_scope: "city" as const,
    offices: [office, {...office, id:"b", city_id:"london", lat:51.5, lng:-.11, location_precision:"approximate"}],
  };
  expect(rolePin(role, data.cities, "world")).toMatchObject({city:"paris", approximate:true, alternatives:1});
  for (const scope of ["london", "country:GB"]) {
    expect(rolePin(role, data.cities, scope)).toMatchObject({lat:51.5, lng:-.11, city:"london", title:"Test", approximate:true, alternatives:0});
  }
  for (const scope of ["manchester", "country:DE"]) expect(rolePin(role, data.cities, scope)).toBeUndefined();
  for (const location_scope of ["regional", "country", undefined] as const)
    expect(rolePin({...role, location_scope}, data.cities, "world")).toBeUndefined();
  for (const invalid of [{lat:91}, {lng:NaN}, {location_precision:"regional"}])
    expect(rolePin({...role, offices:[{...office, ...invalid}]}, data.cities, "world")).toBeUndefined();
});

describe("with the job index", () => {
  const places = { countries: [], cities: [
    { id: "leeds", label: "Leeds", country_code: "GB", lat: 53.8, lng: -1.5, roles: 6 },
    { id: "paris", label: "Paris, TX", country_code: "US", lat: 33.7, lng: -95.6, roles: 5 },
  ] };
  const cities = [...data.cities, ...indexTowns(data.cities, places)];
  const extra = {
    total: 20, companies: 3,
    cities: [["london", "GB", 9, 1], ["leeds", "GB", 6, 2], ["paris", "US", 5, 1]] as [string, string, number, number][],
    countries: [["GB", 53.8, -1.5, 15, 2], ["PL", 52.2, 21, 5, 1]] as [string, number, number, number, number][],
    employers: [["local", "Local", "", 4], ["acme", "Acme", "https://acme.example", 2]] as [string, string, string, number][],
  };
  const joined = withIndex(aggregate(data, emptyFilters, ""), cities, extra);
  it("adds the index to each city, country and employer once", () => {
    expect(joined).toMatchObject({ total: 25, companies: 5 });
    expect(joined.markets.map((c) => [c.id, c.roles, c.companies])).toEqual([["london", 14, 3], ["leeds", 6, 2], ["manchester", 5, 2], ["paris", 2, 1]]);
    expect(joined.lands.map((l) => [l.code, l.roles, l.companies])).toEqual([["GB", 20, 4], ["FR", 2, 1], ["PL", 5, 1]]);
    expect(joined.employers.map((f) => [f.id, f.roles])).toEqual([["local", 7], ["stripe-com", 2], ["acme", 2]]);
    expect(withIndex(aggregate(data, emptyFilters, ""), cities, null)).toMatchObject({ total: 5, companies: 2 });
  });
  it("names large cities, and the country where its cities are small", () => {
    const market = (id: string, label: string, country_code: string, roles: number) => ({ id, label, country: "", country_code, lat: 1, lng: 1, roles, companies: 1 });
    const markets = [market("new-york", "New York", "US", 800), market("austin", "Austin, TX", "US", 100), market("omaha", "Omaha, NE", "US", 20), market("warsaw", "Warsaw", "PL", 40), market("krakow", "Kraków", "PL", 30)];
    const lands = [{ code: "US", name: "United States", lat: 1, lng: 1, roles: 950, companies: 9 }, { code: "PL", name: "Poland", lat: 1, lng: 1, roles: 90, companies: 4 }];
    const far = mapLabels(markets, lands, "roles", false);
    expect(mapLabels([], lands, "roles", false).map(l => l.label)).toEqual(["United States", "Poland"]);
    expect(mapLabels([], [{ ...lands[0], lng: NaN }], "roles", false)).toEqual([]);
    expect(far.filter((l) => !l.small).map((l) => l.label)).toEqual(["New York", "Austin", "Poland"]);
    expect(far.filter((l) => l.small).map((l) => l.label)).toEqual(["Warsaw", "Kraków", "Omaha"]);
    expect(mapLabels(markets, lands, "roles", true).map((l) => l.label)).toEqual(["New York", "Austin", "Warsaw", "Kraków", "Omaha"]);
  });
});
