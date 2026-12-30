import { describe, it, expect } from "vitest";
import {
  countryMatch,
  isWorldMap,
  mapHref,
  pinLayout,
  placeKey,
  visibleCities,
} from "./cityAtlas";
import type { Geography } from "./useCatalogue";
import { DEFAULT_POSTED, LAST_HOUR } from "../../shared/postingWindows";

describe("Worldwide job map", () => {
  it("opens the worldwide map on plain or campaign landings and preserves list links", () => {
    for (const search of ["", "?utm_source=bing", "?ref=google&gclid=abc", "?theme=sunset"])
      expect(isWorldMap("/", search, "")).toBe(true);
    for (const search of ["?list=1", "?city=london", "?job=abc", "?posted=7", "?q=design", "?industry=all"])
      expect(isWorldMap("/", search, "")).toBe(false);
    expect(isWorldMap("/", "", "#shortlist")).toBe(false);
  });

  it("preserves the date on location changes without switching map modes", () => {
    const city = mapHref("focus=berlin", LAST_HOUR);
    expect(city).toBe("/map?focus=berlin&posted=hour");
    expect(isWorldMap("/map", city.slice(4), "")).toBe(true);
    expect(isWorldMap("/map", "?market=DE&posted=7", "")).toBe(true);
    expect(isWorldMap("/map", "?posted=hour", "")).toBe(true);
    expect(isWorldMap("/map", "?city=berlin&posted=hour", "")).toBe(false);
    expect(mapHref("?market=DE&posted=7", 30)).toBe("/map?market=DE&posted=30");
    expect(mapHref("?market=DE&posted=7", DEFAULT_POSTED)).toBe("/map?market=DE");
    expect(mapHref("?posted=hour", DEFAULT_POSTED)).toBe("/map");
    expect(mapHref("focus=berlin", DEFAULT_POSTED, true)).toBe("/map?focus=berlin&industry=all");
    expect(mapHref("?market=DE&industry=all", 7)).toBe("/map?market=DE&industry=all&posted=7");
    expect(mapHref("?market=DE&industry=all", DEFAULT_POSTED, false)).toBe("/map?market=DE");
  });
  it("opens the atlas only for a general map visit", () => {
    expect(isWorldMap("/map", "", "")).toBe(true);
    expect(isWorldMap("/map", "?market=NZ", "")).toBe(true);
    expect(isWorldMap("/map", "?market=GB&city=london", "")).toBe(false);
    expect(isWorldMap("/map", "?world=1&theme=sunset", "")).toBe(true);
    expect(isWorldMap("/map", "?market=NZ&industry=all", "")).toBe(true);
    for (const search of [
      "?saved=1",
      "?city=london",
      "?q=design",
      "?company=abc",
      "?team=Design",
    ])
      expect(isWorldMap("/map", search, "")).toBe(false);
    expect(isWorldMap("/map", "", "#shortlist")).toBe(false);
    expect(isWorldMap("/tracker", "", "")).toBe(false);
  });
  it("filters active cities by country and accent-insensitive search without reordering the cache", () => {
    const cities = [
      {
        label: "São Paulo",
        country: "Brazil",
        country_code: "BR",
        roles: 10,
        companies: 9,
      },
      {
        label: "London",
        country: "United Kingdom",
        country_code: "GB",
        roles: 14,
        companies: 4,
      },
      {
        label: "Manchester",
        country: "United Kingdom",
        country_code: "GB",
        roles: 0,
        companies: 0,
      },
    ] as Geography[];
    expect(visibleCities(cities, "", "", "roles")).toEqual([
      cities[1],
      cities[0],
    ]);
    expect(visibleCities(cities, "", "", "companies")).toEqual(
      cities.slice(0, 2),
    );
    expect(visibleCities(cities, "sao br", "", "roles")).toEqual([cities[0]]);
    expect(visibleCities(cities, "united", "BR", "roles")).toEqual([]);
  });
  it("uses the same keyboard country aliases on both search screens", () => {
    expect(countryMatch("GB", "United Kingdom", placeKey(" UK "))).toBe(true);
    expect(countryMatch("NZ", "New Zealand", placeKey("new zea"))).toBe(true);
    expect(countryMatch("NZ", "New Zealand", placeKey("NZ"))).toBe(true);
    expect(countryMatch("US", "United States", placeKey("UK"))).toBe(false);
    const cities = [
      {
        label: "Chicago",
        country: "United States",
        country_code: "US",
        roles: 12,
        companies: 4,
      },
      {
        label: "London",
        country: "United Kingdom",
        country_code: "GB",
        roles: 11,
        companies: 5,
      },
    ];
    expect(visibleCities(cities, "USA", "", "roles")).toEqual([cities[0]]);
    expect(visibleCities(cities, "UK", "", "roles")).toEqual([cities[1]]);
  });

  it("keeps labels inside the viewport and prevents overlap", () => {
    expect(
      pinLayout(
        [
          { x: 100, y: 80 },
          { x: 190, y: 80 },
          { x: 190, y: 85 },
          { x: -1, y: 88 },
        ],
        400,
        200,
      ).map((p) => p.kind),
    ).toEqual(["label", "dot", "hidden", "hidden"]);
  });
  it("labels every country in a crowded Europe without covering a neighbour", () => {
    // The live markets as the world view projects them on a laptop, largest first.
    const europe: [string, number, number][] = [["GB", 459, 208], ["DE", 500, 202], ["ES", 448, 263], ["NL", 475, 203], ["FR", 467, 222], ["IE", 440, 198], ["PT", 432, 270], ["GB", 452, 197], ["DE", 495, 223]];
    const points = europe.map(([land, x, y]) => ({ land, x, y, width: 120 })), places = pinLayout(points, 1100, 700);
    expect(places.slice(0, 7).map((p) => p.kind)).toEqual(Array(7).fill("label"));
    const boxes = places.slice(0, 7).map((p, i) => ({ x: points[i].x + p.dx, y: points[i].y + p.dy }));
    boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => expect(Math.abs(a.x - b.x) >= 120 || Math.abs(a.y - b.y) >= 30).toBe(true)));
    boxes.forEach((a, i) => points.slice(0, 7).forEach((p, n) => { if (n !== i) expect(Math.abs(a.x - p.x) < 60 && Math.abs(a.y - p.y) < 15).toBe(false); }));
  });
});
