import { it, expect } from "vitest";
import { aggregate, emptyFilters, type AtlasData } from "./atlasData";
import { isWorldMap } from "./cityAtlas";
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
  expect(result.activeCountries).toEqual(new Set(["NZ"]));
  expect(result).toMatchObject({ total: 2, markets: [], points: [], broadCount: 2 });
  expect(aggregate(a, emptyFilters, "").activeCountries).toEqual(new Set(["GB", "FR", "NZ"]));
});
