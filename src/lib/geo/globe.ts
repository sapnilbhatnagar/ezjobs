// Vector globe engine helpers (19 October 2026).
//
// Reverse engineered from nextdoor.company's Discover map, which runs Mapbox GL JS 3.14 on a custom
// Mapbox Studio style ("v1 - Greener": Streets v8 + terrain + bathymetry) with globe projection,
// fog and star intensity. EzJobs uses MapLibre GL (the open-source fork with the same API and a
// globe projection) on keyless OpenFreeMap vector tiles, so there is no paid token, and restyles
// the ground at runtime into its own white-and-sage look rather than copying their palette.
//
// Everything here is pure or works on a passed-in map, so it can be tested without WebGL.
import type { LngLat } from "./mercator";

export const OPENFREEMAP_STYLE = "https://tiles.openfreemap.org/styles/liberty";
const ESRI_IMAGERY =
  "https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";

/** EzJobs zoom is counted in 256px tiles; MapLibre counts 512px tiles, one level shallower. */
export const toEngineZoom = (zoom: number) => zoom - 1;
export const fromEngineZoom = (zoom: number) => zoom + 1;
/** Below this EzJobs zoom the globe is shown and pins on its far side are hidden. */
export const GLOBE_ZOOM = 6;
export const MIN_ZOOM = 1.6;
export const MAX_ZOOM = 18;

/** Central angle in degrees between two points on the sphere. */
export function angularDistance(a: LngLat, b: LngLat): number {
  const r = Math.PI / 180;
  const h =
    Math.sin(((b.lat - a.lat) * r) / 2) ** 2 +
    Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2;
  return (2 * Math.asin(Math.min(1, Math.sqrt(h)))) / r;
}
/** Whether a point faces the viewer on the globe. A small margin keeps limb pins from flickering. */
export const facesViewer = (point: LngLat, center: LngLat, zoom: number) =>
  zoom >= GLOBE_ZOOM || angularDistance(point, center) < 82;

/** One step of a gentle eastward spin: 360 degrees every `secondsPerRevolution` at the globe,
 * slowing to a stop as the view zooms towards a city. Returns null when the spin should rest. */
export function spinStep(
  center: LngLat,
  zoom: number,
  secondsPerRevolution = 120,
): LngLat | null {
  if (zoom >= 5) return null;
  const slow = zoom > 3.5 ? (5 - zoom) / 1.5 : 1;
  return { lat: center.lat, lng: center.lng - (360 / secondsPerRevolution) * slow };
}

/* --- Ground styling -------------------------------------------------------
 * A neutral warm-white ground, sage parks and a calm sky-blue sea, so company
 * marks stay the most saturated thing on screen. Road shields and transit
 * icons are hidden; labels are a quiet charcoal on white halos. */
type Layer = {
  id: string;
  type: string;
  "source-layer"?: string;
  paint?: Record<string, unknown>;
  layout?: Record<string, unknown>;
};
export const groundPalette = {
  land: "#f5f4f0",
  park: "#dcebd4",
  wood: "#d3e6ca",
  water: "#b4dcf2",
  waterway: "#a6d3ec",
  building: "#e8e6e0",
  buildingTop: "#efede8",
  road: "#ffffff",
  roadMajor: "#fbfaf7",
  casing: "#e3e1da",
  rail: "#d6d4ce",
  boundary: "#c9c6bf",
  label: "#55534f",
  labelMinor: "#7a7873",
  halo: "#ffffff",
};
export function groundPaint(layer: Layer): {
  paint: Record<string, unknown>;
  hide?: boolean;
} {
  const p = groundPalette,
    id = layer.id,
    src = layer["source-layer"] ?? "";
  if (layer.type === "background") return { paint: { "background-color": p.land } };
  if (layer.type === "symbol") {
    // One-way arrows are hidden too: the product shows no arrow glyphs anywhere.
    if (/shield|transit|poi|aeroway|airport|ferry|arrow|highway-name-minor/.test(id))
      return { paint: {}, hide: true };
    return {
      paint: {
        "text-color": /water|ocean|sea|lake|river/.test(id) ? "#5f8fa8" : /place|city|town|country|state/.test(id) ? p.label : p.labelMinor,
        "text-halo-color": p.halo,
        "text-halo-width": 1.4,
      },
    };
  }
  if (layer.type === "fill") {
    if (src === "water" || /water/.test(id)) return { paint: { "fill-color": p.water } };
    if (/wood|forest/.test(id)) return { paint: { "fill-color": p.wood } };
    if (/park|grass|cemetery|pitch|golf|landcover|national/.test(id)) return { paint: { "fill-color": p.park } };
    if (/building/.test(id)) return { paint: { "fill-color": p.building, "fill-outline-color": p.casing } };
    if (/landuse|residential|industrial|commercial/.test(id)) return { paint: { "fill-color": p.land } };
    return { paint: {} };
  }
  // 3D buildings appear only when the person turns on the tilted view.
  if (layer.type === "fill-extrusion")
    return { paint: { "fill-extrusion-color": p.buildingTop, "fill-extrusion-opacity": 0.9 }, hide: true };
  if (layer.type === "line") {
    if (src === "waterway" || /waterway|river/.test(id)) return { paint: { "line-color": p.waterway } };
    if (/boundary|admin/.test(id)) return { paint: { "line-color": p.boundary } };
    if (/rail|transit/.test(id)) return { paint: { "line-color": p.rail } };
    if (/casing|outline/.test(id)) return { paint: { "line-color": p.casing } };
    if (/motorway|trunk|primary/.test(id)) return { paint: { "line-color": p.roadMajor } };
    if (/road|highway|street|bridge|tunnel|path|minor|secondary|tertiary|service|track/.test(id)) return { paint: { "line-color": p.road } };
  }
  return { paint: {} };
}
/** Apply the EzJobs ground to a loaded MapLibre map. Tolerates style changes between versions. */
export function applyGround(map: {
  getStyle: () => { layers?: Layer[] } | undefined;
  setPaintProperty: (id: string, key: string, value: unknown) => void;
  setLayoutProperty: (id: string, key: string, value: unknown) => void;
}) {
  for (const layer of map.getStyle()?.layers ?? []) {
    const { paint, hide } = groundPaint(layer);
    try {
      if (hide) map.setLayoutProperty(layer.id, "visibility", "none");
      for (const [key, value] of Object.entries(paint)) map.setPaintProperty(layer.id, key, value);
    } catch {
      /* A property that does not apply to this layer is left as the style made it. */
    }
  }
}
/** Sky and atmosphere: a white halo on the globe, fading out as the view reaches a city. */
export const globeSky = {
  "sky-color": "#cfe8fb",
  "horizon-color": "#ffffff",
  "fog-color": "#eef6fc",
  "sky-horizon-blend": 0.55,
  "horizon-fog-blend": 0.7,
  "fog-ground-blend": 0.85,
  "atmosphere-blend": ["interpolate", ["linear"], ["zoom"], 0, 1, 4, 0.9, 6, 0],
};
export const satelliteStyle = {
  version: 8 as const,
  sources: {
    imagery: {
      type: "raster" as const,
      tiles: [ESRI_IMAGERY],
      tileSize: 256,
      maxzoom: 19,
      attribution: "Esri, Maxar, Earthstar Geographics",
    },
  },
  layers: [{ id: "imagery", type: "raster" as const, source: "imagery" }],
};

/* --- Saved start view ----------------------------------------------------- */
export interface SavedView {
  center: LngLat;
  zoom: number;
}
const SAVED_KEY = "ezjobs.saved-view";
export function readSavedView(): SavedView | null {
  try {
    const v = JSON.parse(localStorage.getItem(SAVED_KEY) || "null");
    if (
      v &&
      Number.isFinite(v.center?.lat) &&
      Number.isFinite(v.center?.lng) &&
      Math.abs(v.center.lat) <= 85 &&
      Math.abs(v.center.lng) <= 180 &&
      Number.isFinite(v.zoom) &&
      v.zoom >= MIN_ZOOM &&
      v.zoom <= MAX_ZOOM
    )
      return { center: { lat: v.center.lat, lng: v.center.lng }, zoom: v.zoom };
  } catch {
    /* Unreadable storage behaves like no saved view. */
  }
  return null;
}
export function writeSavedView(view: SavedView | null) {
  try {
    if (view) localStorage.setItem(SAVED_KEY, JSON.stringify(view));
    else localStorage.removeItem(SAVED_KEY);
    return true;
  } catch {
    return false;
  }
}
export const sameView = (a: SavedView | null, b: SavedView | null) =>
  !!a &&
  !!b &&
  Math.abs(a.center.lat - b.center.lat) < 0.002 &&
  Math.abs(a.center.lng - b.center.lng) < 0.002 &&
  Math.abs(a.zoom - b.zoom) < 0.15;

/* --- Mapbox engine (20 October 2026) ----------------------------------------
 * When /api/map-config grants a Mapbox map load (under a monthly cap kept below the free
 * tier), the map runs on Mapbox GL with these styles; otherwise MapLibre and the keyless
 * styles above. Satellite is the default look; light and street maps stay in Map layers. */
export const MAPBOX_STYLES = {
  satellite: "mapbox://styles/mapbox/satellite-streets-v12",
  clean: "mapbox://styles/mapbox/light-v11",
  detailed: "mapbox://styles/mapbox/streets-v12",
} as const;
/** Atmosphere and stars around the globe, warm white at the horizon. */
export const mapboxFog = {
  range: [0.8, 8],
  color: "#f4f6f8",
  "horizon-blend": 0.06,
  "high-color": "#cfd8e3",
  "space-color": "#0b0d12",
  "star-intensity": 0.55,
};
type StyledMap = {
  getStyle: () => { layers?: Layer[] } | undefined;
  getLayer: (id: string) => unknown;
  getSource: (id: string) => unknown;
  addLayer: (layer: Record<string, unknown>) => void;
  setLayoutProperty: (id: string, key: string, value: unknown) => void;
};
/** The product shows no arrow glyphs: hide one-way arrows, route shields and junction markers. */
export function hideArrows(map: StyledMap) {
  for (const layer of map.getStyle()?.layers ?? [])
    if (layer.type === "symbol" && /arrow|oneway|shield|junction|motorway-exit/.test(layer.id))
      try {
        map.setLayoutProperty(layer.id, "visibility", "none");
      } catch {
        /* Leave layers the style does not let us change. */
      }
}
/** Extruded buildings from Mapbox Streets, hidden until the person turns on 3D. */
export function addBuildings3D(map: StyledMap, visible: boolean) {
  if (map.getLayer("building-3d") || !map.getSource("composite")) return;
  try {
    map.addLayer({
      id: "building-3d",
      source: "composite",
      "source-layer": "building",
      filter: ["==", ["get", "extrude"], "true"],
      type: "fill-extrusion",
      minzoom: 14,
      layout: { visibility: visible ? "visible" : "none" },
      paint: {
        "fill-extrusion-color": "#efede8",
        "fill-extrusion-height": ["get", "height"],
        "fill-extrusion-base": ["get", "min_height"],
        "fill-extrusion-opacity": 0.85,
      },
    });
  } catch {
    /* Styles without building data keep the flat map. */
  }
}
