import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { placeCityOffice, londonLayout } from "./cityMapLayout";
import { clusterByPixel } from "../src/lib/geo/cluster";
import { toScreen } from "../src/lib/geo/mercator";
const registry = JSON.parse(
  readFileSync(new URL("./londonRegistry.json", import.meta.url), "utf8"),
);
describe("city-wide geographic browsing layout", () => {
  it("preserves located offices and all role/company identities", () => {
    for (const office of registry.offices) {
      const placed = placeCityOffice(office);
      if (office.location_precision !== "city") expect(placed).toEqual(office);
      expect(placed.id).toBe(office.id);
      expect(placed.company_id).toBe(office.company_id);
      expect(placed.location_precision).toBe(office.location_precision);
      expect(placed.area).toBe(office.area);
      expect(placed.address).toBe(office.address);
    }
  });
  it("gives every city-level location its own reproducible point within reviewed London land areas", () => {
    const offices = registry.offices.filter(
      (o: { location_precision: string }) => o.location_precision === "city",
    );
    const positions = offices.map(placeCityOffice);
    expect(
      new Set(
        positions.map((p: { lat: number; lng: number }) => `${p.lat},${p.lng}`),
      ).size,
    ).toBe(offices.length);
    for (const point of positions)
      expect(
        londonLayout.some(
          ([s, n, w, e]) =>
            point.lat >= s &&
            point.lat <= n &&
            point.lng >= w &&
            point.lng <= e,
        ),
      ).toBe(true);
    expect([...offices].reverse().map(placeCityOffice).reverse()).toEqual(
      positions,
    );
    expect(placeCityOffice(offices[10])).toEqual(positions[10]);
    expect(positions.map(placeCityOffice)).toEqual(positions);
  });
  it("unpacks the real London registry rather than leaving a giant central cluster", () => {
    const points = registry.offices
      .map(placeCityOffice)
      .map((item: { lat: number; lng: number }) => ({
        item,
        ...toScreen(item, {
          center: { lat: 51.518, lng: -0.135 },
          zoom: 13.6,
          width: 1440,
          height: 1000,
        }),
      }));
    const clusters = clusterByPixel(points, 34);
    expect(clusters.length).toBeGreaterThan(90);
    expect(Math.max(...clusters.map((c) => c.members.length))).toBeLessThan(20);
  });
  it("does not use London layout for a future geography", () => {
    const office = {
      ...registry.offices[0],
      city_id: "berlin",
      location_precision: "city",
    };
    expect(placeCityOffice(office)).toEqual(office);
  });
});

describe("other cities", () => {
  it("places city-wide employers stably near their own city centre", async () => {
    const { placeInCity } = await import("./cityMapLayout");
    const dublin = { id: "dublin", lat: 53.3498, lng: -6.2603 };
    const a = placeInCity("dublin-acme", dublin);
    expect(placeInCity("dublin-acme", dublin)).toEqual(a);
    expect(Math.abs(a.lat - dublin.lat)).toBeLessThan(0.02);
    expect(Math.abs(a.lng - dublin.lng)).toBeLessThan(0.04);
    expect(placeInCity("dublin-other", dublin)).not.toEqual(a);
  });
});
