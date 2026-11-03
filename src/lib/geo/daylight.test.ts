import { describe, expect, it } from "vitest";
import { daylightPaint, fitCamera, flightPath, globeZoom, imageryOpacity, LABELS_FROM_ZOOM, rolesBounds } from "./daylight";

describe("the Daylight map", () => {
  it("hides shields, airports and arrows, and keeps labels off the globe", () => {
    for (const id of ["highway-shield-non-us", "road_shield_us", "airport", "oneway_arrow"])
      expect(daylightPaint({ id, type: "symbol" }).hide).toBe(true);
    const city = daylightPaint({ id: "label_city", type: "symbol", minzoom: 3 });
    expect(city.hide).toBeUndefined();
    expect(city.minzoom).toBe(LABELS_FROM_ZOOM);
    expect(daylightPaint({ id: "label_village", type: "symbol", minzoom: 9 }).minzoom).toBe(9);
  });

  it("paints water, parks and roads in the light palette", () => {
    expect(daylightPaint({ id: "water", type: "fill" }).paint["fill-color"]).toBe("#c4e2ee");
    expect(daylightPaint({ id: "park", type: "fill" }).paint["fill-color"]).toBe("#dcecd5");
    expect(daylightPaint({ id: "highway_major_inner", type: "line" }).paint["line-color"]).toBe("#ffffff");
    expect(daylightPaint({ id: "background", type: "background" }).paint["background-color"]).toBe("#f3f4f6");
  });

  it("fades imagery out on the way down, or keeps it when satellite is chosen", () => {
    expect(imageryOpacity(true)).toBe(1);
    expect(imageryOpacity()).toEqual(["interpolate", ["linear"], ["zoom"], 3.6, 1, 6.8, 0]);
  });

  it("frames the globe at a share of the smaller side", () => {
    // Radius = 2^z * 512 / (2 pi): at share 0.5 of a 1000px box the radius is 500px.
    const z = globeZoom(1600, 1000, 0.5);
    expect((2 ** z * 512) / (2 * Math.PI)).toBeCloseTo(500, 6);
  });

  it("fits bounds inside the padded box, centred in the open space", () => {
    const bounds: [[number, number], [number, number]] = [
      [-0.2, 51.48],
      [-0.05, 51.54],
    ];
    const even = fitCamera(bounds, 1400, 900, { top: 0, right: 0, bottom: 0, left: 0 }, 20);
    expect(even.center[0]).toBeCloseTo(-0.125, 3);
    const padded = fitCamera(bounds, 1400, 900, { top: 0, right: 0, bottom: 0, left: 500 }, 20);
    // Space on the left moves the camera centre west, so the bounds sit right of the panel.
    expect(padded.center[0]).toBeLessThan(even.center[0]);
    expect(padded.zoom).toBeLessThan(even.zoom);
    expect(fitCamera(bounds, 1400, 900, { top: 0, right: 0, bottom: 0, left: 0 }, 11).zoom).toBe(11);
  });

  it("frames where roles are densest", () => {
    const places = [
      ...Array.from({ length: 40 }, (_, i) => ({ lng: -0.12 + (i % 5) * 0.002, lat: 51.51 + Math.floor(i / 5) * 0.001, roles: 9 })),
      { lng: -0.6, lat: 51.3, roles: 1 },
      { lng: 0.4, lat: 51.8, roles: 1 },
    ];
    const [[w, s], [e, n]] = rolesBounds(places, 0.1);
    expect(w).toBeGreaterThan(-0.13);
    expect(e).toBeLessThan(-0.1);
    expect(s).toBeGreaterThan(51.5);
    expect(n).toBeLessThan(51.52);
  });

  it("frames central London before anything has loaded", () => {
    const [[w, s], [e, n]] = rolesBounds([]);
    expect(w).toBeLessThan(e);
    expect(s).toBeLessThan(n);
    expect((w + e) / 2).toBeCloseTo(-0.12, 1);
  });

  it("flies from the globe to the city and lands exactly", () => {
    const fly = flightPath({ center: [-30, 27], zoom: 1.8 }, { center: [-0.12, 51.51], zoom: 13 }, { width: 1440, height: 900 });
    expect(fly(0).zoom).toBeCloseTo(1.8, 6);
    expect(fly(0).center[0]).toBeCloseTo(-30, 6);
    const end = fly(1);
    expect(end.zoom).toBe(13);
    expect(end.center).toEqual([-0.12, 51.51]);
    // Halfway the camera is well on its way and higher than the end.
    const mid = fly(0.5);
    expect(mid.zoom).toBeGreaterThan(1.8);
    expect(mid.zoom).toBeLessThan(13);
    expect(Math.abs(mid.center[0] - -0.12)).toBeLessThan(30);
  });

  it("travels the short way round the world", () => {
    const fly = flightPath({ center: [170, 0], zoom: 2 }, { center: [-170, 0], zoom: 2 }, { width: 1000, height: 800 });
    const mid = fly(0.5).center[0];
    expect(Math.abs(mid) > 170 || Math.abs(mid - 180) < 10).toBe(true);
  });
});
