import type { Map as Atlas } from "maplibre-gl";
import { expect, it, vi } from "vitest";
import { addGraticule, colourAtlas, detailGrid } from "./atlasStyle";

it("draws a low-zoom grid once and changes paint in place when switching maps", () => {
  const addSource = vi.fn(),
    addLayer = vi.fn(),
    setPaintProperty = vi.fn();
  const layers = [
    { id: "water", type: "fill" },
    { id: "graticule", type: "line" },
  ];
  const map = {
    addSource,
    addLayer,
    getStyle: () => ({ layers }),
    setPaintProperty,
  } as unknown as Atlas;
  addGraticule(map);
  colourAtlas(map, false);
  colourAtlas(map, true);
  expect(addSource).toHaveBeenCalledTimes(1);
  expect(addSource.mock.calls[0][1].data.geometry.coordinates).toHaveLength(17);
  expect(addLayer.mock.calls[0][0]).toMatchObject({
    id: "graticule",
    maxzoom: 5,
  });
  expect(setPaintProperty.mock.calls).toEqual([
    ["water", "fill-color", "#181e20"],
    ["water", "fill-color", "#c8dbd9"],
  ]);
});

it("keeps the world grid and draws geographically anchored subdivisions at street zoom", () => {
  const path = (zoom: number, west: number, span: number) =>
    detailGrid(
      {
        getZoom: () => zoom,
        getBounds: () => ({
          getWest: () => west,
          getEast: () => west + span,
          getSouth: () => 51,
          getNorth: () => 51 + span / 2,
        }),
        project: ([lng, lat]: number[]) => ({
          x: ((lng - west) * 1000) / span,
          y: ((lat - 51) * 1000) / span,
        }),
      } as unknown as Atlas,
      1000,
      500,
    );
  expect(path(2, 0, 180)).toBe("");
  expect(path(11, 0, 1)).toContain("M200 500L200 0");
  expect(path(11, 0.05, 1)).toContain("M150 500L150 0");
  expect(path(20, 0, 0.001)).toContain("M200 500L200 0");
  expect(path(20, 0, 0)).toBe("");
});
