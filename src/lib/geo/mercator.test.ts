import { describe, expect, it } from "vitest";
import {
  MAX_LATITUDE,
  clampCenter,
  fromScreen,
  project,
  toScreen,
  unproject,
  viewportBounds,
  worldSize,
  zoomForBounds,
} from "./mercator";

const CITY_CENTER = { lat: 51.5185, lng: -0.1065 };
const CITY_BOUNDS = { north: 51.72, south: 51.28, west: -0.52, east: 0.34 };
const MIN_ZOOM = 10,
  MAX_ZOOM = 17;
const VIEW = { center: CITY_CENTER, zoom: 13, width: 1200, height: 800 };

describe("web mercator", () => {
  it("puts the null island at the centre of the world", () => {
    const size = worldSize(3);
    const p = project({ lat: 0, lng: 0 }, 3);
    expect(p.x).toBeCloseTo(size / 2, 6);
    expect(p.y).toBeCloseTo(size / 2, 6);
  });

  it("doubles world pixels for every zoom level", () => {
    const a = project(CITY_CENTER, 10);
    const b = project(CITY_CENTER, 11);
    expect(b.x).toBeCloseTo(a.x * 2, 6);
    expect(b.y).toBeCloseTo(a.y * 2, 6);
  });

  it("round-trips a coordinate through the projection", () => {
    for (const at of [
      CITY_CENTER,
      { lat: 51.52104, lng: -0.08118 },
      { lat: -33.8688, lng: 151.2093 },
      { lat: 0, lng: 0 },
    ]) {
      const back = unproject(project(at, 14), 14);
      expect(back.lat).toBeCloseTo(at.lat, 9);
      expect(back.lng).toBeCloseTo(at.lng, 9);
    }
  });

  it("clamps beyond the mercator cut rather than returning infinity", () => {
    const p = project({ lat: 89.9, lng: 0 }, 5);
    expect(Number.isFinite(p.y)).toBe(true);
    expect(p.y).toBeCloseTo(project({ lat: MAX_LATITUDE, lng: 0 }, 5).y, 6);
  });
});

describe("viewport", () => {
  it("places the centre of the map at the centre of the screen", () => {
    const s = toScreen(CITY_CENTER, VIEW);
    expect(s.x).toBeCloseTo(VIEW.width / 2, 6);
    expect(s.y).toBeCloseTo(VIEW.height / 2, 6);
  });

  it("round-trips a screen position", () => {
    const at = { x: 337, y: 611 };
    const back = toScreen(fromScreen(at, VIEW), VIEW);
    expect(back.x).toBeCloseTo(at.x, 6);
    expect(back.y).toBeCloseTo(at.y, 6);
  });

  it("reports bounds with north above south and west left of east", () => {
    const b = viewportBounds(VIEW);
    expect(b.north).toBeGreaterThan(b.south);
    expect(b.east).toBeGreaterThan(b.west);
    // The city centre is in the middle of the box it is the centre of.
    expect(CITY_CENTER.lat).toBeLessThan(b.north);
    expect(CITY_CENTER.lat).toBeGreaterThan(b.south);
  });

  it("screens a pin north of centre above the middle", () => {
    // A latitude further north is a SMALLER y in every tile scheme, and
    // getting this backwards flips the whole map without failing to compile.
    const north = toScreen(
      { lat: CITY_CENTER.lat + 0.02, lng: CITY_CENTER.lng },
      VIEW,
    );
    expect(north.y).toBeLessThan(VIEW.height / 2);
  });
});

describe("city clamp", () => {
  it("holds a drag inside London", () => {
    const adrift = clampCenter({ lat: 40.7, lng: -74 }, CITY_BOUNDS);
    expect(adrift.lat).toBe(CITY_BOUNDS.south);
    expect(adrift.lng).toBe(CITY_BOUNDS.west);
  });

  it("leaves a centre already inside the city alone", () => {
    expect(clampCenter(CITY_CENTER, CITY_BOUNDS)).toEqual(CITY_CENTER);
  });

  it("fits London inside the zoom range the module allows", () => {
    const z = zoomForBounds(CITY_BOUNDS, 1200, 800, {
      min: MIN_ZOOM,
      max: MAX_ZOOM,
    });
    expect(z).toBeGreaterThanOrEqual(MIN_ZOOM);
    expect(z).toBeLessThanOrEqual(MAX_ZOOM);
  });

  it("returns a whole zoom level, because raster tiles only exist at those", () => {
    const z = zoomForBounds(
      { north: 51.53, south: 51.5, east: -0.08, west: -0.14 },
      1200,
      800,
    );
    expect(Number.isInteger(z)).toBe(true);
  });

  it("can preserve a precise fit when marker labels need the whole viewport", () => {
    const z = zoomForBounds(
      { north: 51.53, south: 51.5, east: -0.08, west: -0.14 },
      390,
      700,
      { fractional: true },
    );
    expect(Number.isInteger(z)).toBe(false);
  });
});

import { distanceKm, distanceLabel, travelEstimate } from "./mercator";
describe("distance from home", () => {
  it("measures and describes distances", () => {
    const km = distanceKm({ lat: 51.5074, lng: -0.1278 }, { lat: 51.5155, lng: -0.0922 });
    expect(km).toBeGreaterThan(2.4);
    expect(km).toBeLessThan(2.7);
    expect(distanceLabel(0.42)).toBe("400 m");
    expect(distanceLabel(3.456)).toBe("3.5 km");
    expect(travelEstimate(2)).toEqual({ walk: 31, cycle: 10 });
  });
});
