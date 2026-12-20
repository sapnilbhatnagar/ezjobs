import type { Map as Atlas, StyleSpecification } from "maplibre-gl";
import { POSITRON_STYLE } from "./daylight";
import world from "./world.webp";

// Natural Earth 1:110m land, public domain, projected to a single 1536px
// Web Mercator tile. Never use the simplified shoreline to locate an employer.
// https://www.naturalearthdata.com/downloads/110m-physical-vectors/110m-land/
export const worldStyle: StyleSpecification = {
  version: 8,
  sources: {
    earth: {
      type: "raster",
      tiles: [new URL(world, location.href).href],
      tileSize: 512,
      minzoom: 0,
      maxzoom: 0,
      attribution: "Natural Earth",
    },
  },
  layers: [
    {
      id: "ocean",
      type: "background",
      paint: { "background-color": "#181e20" },
    },
    {
      id: "continents",
      type: "raster",
      source: "earth",
      maxzoom: 6,
      paint: { "raster-opacity": 0.18, "raster-fade-duration": 0 },
    },
  ],
};

// Install the existing street style on top of the local overview only when
// someone zooms in. The map, pins and controls survive a tile provider outage.
export const detailZoom = 3.5;
export async function addDetail(map: Atlas, signal: AbortSignal) {
  const result = await fetch(POSITRON_STYLE, { signal, credentials: "omit" });
  if (!result.ok) throw Error("Map details unavailable");
  const style: StyleSpecification = await result.json();
  signal.throwIfAborted();
  if (!style.sources.openmaptiles) throw Error("No street source");
  map.addSource("openmaptiles", style.sources.openmaptiles);
  map.setGlyphs(style.glyphs);
  if (typeof style.sprite === "string") map.setSprite(style.sprite);
  for (const layer of style.layers) {
    if (
      layer.type === "background" ||
      ("source" in layer && layer.source === "openmaptiles")
    )
      map.addLayer({
        ...layer,
        minzoom: Math.max(detailZoom, layer.minzoom ?? 0),
      });
  }
}
