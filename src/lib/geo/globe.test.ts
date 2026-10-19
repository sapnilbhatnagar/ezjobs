import { afterEach, describe, expect, it, vi } from "vitest";
import {
  angularDistance,
  facesViewer,
  fromEngineZoom,
  groundPaint,
  readSavedView,
  sameView,
  spinStep,
  toEngineZoom,
  writeSavedView,
} from "./globe";
afterEach(() => vi.unstubAllGlobals());
const london = { lat: 51.5, lng: -0.12 };
describe("globe geometry", () => {
  it("measures central angles and hides pins on the far side of the globe only", () => {
    expect(angularDistance(london, london)).toBeCloseTo(0);
    expect(angularDistance({ lat: 0, lng: 0 }, { lat: 0, lng: 180 })).toBeCloseTo(180);
    const sydney = { lat: -33.9, lng: 151.2 };
    expect(facesViewer(sydney, london, 2)).toBe(false);
    expect(facesViewer({ lat: 48.8, lng: 2.35 }, london, 2)).toBe(true);
    expect(facesViewer(sydney, london, 12)).toBe(true);
  });
  it("converts between EzJobs and engine zoom levels", () => {
    expect(toEngineZoom(12)).toBe(11);
    expect(fromEngineZoom(toEngineZoom(13.4))).toBeCloseTo(13.4);
  });
  it("spins at the globe, slows near a city and rests when zoomed in", () => {
    expect(spinStep({ lat: 20, lng: 10 }, 2)!.lng).toBeCloseTo(7);
    expect(spinStep({ lat: 20, lng: 10 }, 4.25)!.lng).toBeCloseTo(8.5);
    expect(spinStep({ lat: 20, lng: 10 }, 5)).toBeNull();
  });
});
describe("ground styling", () => {
  it("keeps the ground neutral, hides shields and quietens labels", () => {
    expect(groundPaint({ id: "background", type: "background" }).paint["background-color"]).toBe("#f5f4f0");
    expect(groundPaint({ id: "road_shield", type: "symbol" }).hide).toBe(true);
    expect(groundPaint({ id: "road_one_way_arrow", type: "symbol" }).hide).toBe(true);
    expect(groundPaint({ id: "building-3d", type: "fill-extrusion" }).hide).toBe(true);
    expect(groundPaint({ id: "water", type: "fill", "source-layer": "water" }).paint["fill-color"]).toBe("#b4dcf2");
    expect(groundPaint({ id: "highway_primary", type: "line" }).paint["line-color"]).toBe("#fbfaf7");
    expect(groundPaint({ id: "place_city", type: "symbol" }).paint["text-color"]).toBe("#55534f");
  });
});
describe("saved start view", () => {
  it("round-trips a valid view and rejects invalid or blocked storage", () => {
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    });
    expect(readSavedView()).toBeNull();
    expect(writeSavedView({ center: london, zoom: 13 })).toBe(true);
    expect(sameView(readSavedView(), { center: london, zoom: 13.05 })).toBe(true);
    store.set("ezjobs.saved-view", JSON.stringify({ center: { lat: 99, lng: 0 }, zoom: 13 }));
    expect(readSavedView()).toBeNull();
    writeSavedView(null);
    expect(readSavedView()).toBeNull();
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("blocked");
      },
    });
    expect(readSavedView()).toBeNull();
  });
});
