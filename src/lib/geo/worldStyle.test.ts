import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Map as Atlas } from "maplibre-gl";

beforeEach(() =>
  vi.stubGlobal("location", new URL("https://www.ezjobs.company/map")),
);
afterEach(() => vi.unstubAllGlobals());

it("draws the world overview using only a same-origin asset", async () => {
  const { worldStyle } = await import("./worldStyle");
  expect(Object.keys(worldStyle.sources)).toEqual(["earth"]);
  expect(worldStyle.sources.earth).toMatchObject({
    type: "raster",
    maxzoom: 0,
    tiles: [
      expect.stringMatching(/^https:\/\/www\.ezjobs\.company\/.+\.webp$/),
    ],
  });
  expect(worldStyle.sprite).toBeUndefined();
  expect(worldStyle.glyphs).toBeUndefined();
});

it("adds streets at close zoom only and preserves the local overview", async () => {
  const { addDetail, detailZoom } = await import("./worldStyle");
  const map = { addLayer: vi.fn(), addSource: vi.fn(), setGlyphs: vi.fn() };
  vi.stubGlobal("fetch", async () =>
    Response.json({
      sources: { openmaptiles: { type: "vector" }, shade: { type: "raster" } },
      layers: [
        { id: "hill", type: "raster", source: "shade" },
        { id: "water", type: "fill", source: "openmaptiles" },
        { id: "streets", type: "line", source: "openmaptiles", minzoom: 10 },
      ],
    }),
  );
  await addDetail(map as unknown as Atlas, new AbortController().signal);
  expect(map.addSource).toHaveBeenCalledTimes(1);
  expect(
    map.addLayer.mock.calls.map(([layer]) => [layer.id, layer.minzoom]),
  ).toEqual([
    ["water", detailZoom],
    ["streets", 10],
  ]);
});

it("does not mutate the map after navigation or a provider failure", async () => {
  const { addDetail } = await import("./worldStyle");
  const map = { addSource: vi.fn() };
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce(Response.json({ sources: { openmaptiles: {} } }))
      .mockResolvedValueOnce(new Response("", { status: 503 })),
  );
  for (const signal of [AbortSignal.abort(), new AbortController().signal])
    await expect(addDetail(map as unknown as Atlas, signal)).rejects.toThrow();
  expect(map.addSource).not.toHaveBeenCalled();
});
