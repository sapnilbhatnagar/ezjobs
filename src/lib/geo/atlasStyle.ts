import type { Map as Atlas } from "maplibre-gl";

// A geographic grid is independent of the job layer. Draw it once, at low zoom.
export function addGraticule(map: Atlas) {
  const lines: number[][][] = [];
  for (let lon = -180; lon < 180; lon += 30)
    lines.push(Array.from({ length: 81 }, (_, i) => [lon, i * 2 - 80]));
  for (let lat = -60; lat <= 60; lat += 30)
    lines.push(Array.from({ length: 181 }, (_, i) => [i * 2 - 180, lat]));
  map.addSource("coordinates", {
    type: "geojson",
    data: {
      type: "Feature",
      properties: {},
      geometry: { type: "MultiLineString", coordinates: lines },
    },
  });
  map.addLayer({
    id: "graticule",
    type: "line",
    source: "coordinates",
    maxzoom: 5,
    paint: {
      "line-color": "#c1a678",
      "line-width": 0.8,
      "line-opacity": ["interpolate", ["linear"], ["zoom"], 1, 0.35, 5, 0],
    },
  });
}

export function colourAtlas(map: Atlas, paper: boolean) {
  const land = paper ? "#efe6d6" : "#393b35";
  const water = paper ? "#c8dbd9" : "#181e20";
  const line = paper ? "#998263" : "#a79a80";
  for (const { id, type } of map.getStyle().layers) {
    if (type === "background")
      map.setPaintProperty(id, "background-color", id === "ocean" ? water : land);
    if (id === "continents")
      map.setPaintProperty(id, "raster-opacity", paper ? 1 : 0.18);
    if (type === "fill")
      map.setPaintProperty(
        id,
        "fill-color",
        id === "water"
          ? water
          : /park|wood/.test(id)
            ? paper
              ? "#d5dfc9"
              : "#34493e"
            : id === "building"
              ? paper
                ? "#dfd4c3"
                : "#54554c"
              : land,
      );
    if (type === "line" && id !== "graticule")
      map.setPaintProperty(
        id,
        "line-color",
        id.startsWith("boundary")
          ? line
          : id.startsWith("water")
            ? water
            : /casing|railway/.test(id)
              ? paper
                ? "#c7bba8"
                : "#30322d"
              : paper
                ? "#fffdf6"
                : "#666557",
      );
    if (type === "symbol") {
      map.setPaintProperty(id, "text-color", paper ? "#645c4f" : "#ddd7c6");
      map.setPaintProperty(
        id,
        "text-halo-color",
        paper ? "#fffaf0" : "#232522",
      );
      map.setPaintProperty(id, "text-opacity", [
        "interpolate",
        ["linear"],
        ["zoom"],
        1,
        0.36,
        4,
        0.72,
        8,
        1,
      ]);
    }
  }
}
