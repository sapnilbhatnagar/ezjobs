import type { Map as Atlas } from "maplibre-gl";
import { expect, it, vi } from "vitest";
import { addGraticule, colourAtlas } from "./atlasStyle";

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
