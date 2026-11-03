// Daylight map (4 November 2026, from the approved prototype in design-prototypes/2026-11-03).
// One look for the landing page, login and workspace:
// - From space the globe is satellite imagery with an atmosphere and stars.
// - Coming down, the imagery fades out between zoom 3.6 and 6.8 (engine zoom) and a clean light
//   map takes over, so the city reads light and calm and company logos are the colour on it.
// - Arrival frames where the roles are densest, not a far-out view of the city.
// MapLibre draws OpenFreeMap Positron, recoloured; Mapbox draws its own light style. Both get the
// same imagery fade. Everything here is pure, or works on a passed-in map, so it can be tested.

export const POSITRON_STYLE = "https://tiles.openfreemap.org/styles/positron";
const ESRI_IMAGERY = "https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
/** Engine zooms (512px tiles) over which satellite imagery gives way to the light map. */
export const IMAGERY_FADE: [from: number, to: number] = [3.6, 6.8];
/** Place labels wait for the light map: the globe is pure imagery. */
export const LABELS_FROM_ZOOM = 7.4;

export const daylightPalette = {
  background: "#f3f4f6",
  residential: "#eef0f2",
  park: "#dcecd5",
  wood: "#d6e8cf",
  water: "#c4e2ee",
  waterway: "#b5d9e7",
  building: "#e6e8ec",
  road: "#ffffff",
  casing: "#dfe1e6",
  rail: "#d8dadf",
  boundary: "#c6c8ce",
  label: "#3f4045",
  labelMinor: "#6b6c72",
  waterLabel: "#3f7f97",
} as const;

/** Space around the globe: black, with a pale blue rim of atmosphere. */
export const daylightSky = {
  "sky-color": "#000000",
  "horizon-color": "#9fd6ff",
  "fog-color": "#e9f2f8",
  "sky-horizon-blend": 0.5,
  "horizon-fog-blend": 0.6,
  "fog-ground-blend": 0.9,
  "atmosphere-blend": ["interpolate", ["linear"], ["zoom"], 0, 1, 4.5, 0.85, 7, 0],
};

type Layer = { id: string; type: string; "source-layer"?: string; minzoom?: number; maxzoom?: number };
/** Paint for one Positron layer, or hide it. Pure, for tests. */
export function daylightPaint(layer: Layer): { paint: Record<string, unknown>; hide?: boolean; minzoom?: number } {
  const p = daylightPalette;
  const id = layer.id;
  if (layer.type === "background") return { paint: { "background-color": p.background } };
  if (layer.type === "fill") {
    if (id === "water") return { paint: { "fill-color": p.water } };
    if (id === "park") return { paint: { "fill-color": p.park } };
    if (id.includes("wood")) return { paint: { "fill-color": p.wood } };
    if (id.includes("residential")) return { paint: { "fill-color": p.residential } };
    if (id === "building") return { paint: { "fill-color": p.building, "fill-outline-color": p.casing } };
    return { paint: {} };
  }
  if (layer.type === "line") {
    if (id === "waterway") return { paint: { "line-color": p.waterway } };
    if (id.includes("casing")) return { paint: { "line-color": p.casing } };
    if (id.includes("railway") && !id.includes("dash")) return { paint: { "line-color": p.rail } };
    if (id.startsWith("boundary")) return { paint: { "line-color": p.boundary } };
    if (id === "highway_minor" || id === "highway_path" || id.includes("inner")) return { paint: { "line-color": p.road } };
    return { paint: {} };
  }
  if (layer.type === "symbol") {
    // No shields, no airport icons: the product shows no arrow-like road furniture.
    if (/shield|airport|oneway|arrow/.test(id)) return { paint: {}, hide: true };
    return {
      paint: {
        "text-color": id.startsWith("water") ? p.waterLabel : /label_(city|country|state|town)/.test(id) ? p.label : p.labelMinor,
        "text-halo-color": "#ffffff",
        "text-halo-width": 1.4,
      },
      minzoom: Math.max(layer.minzoom ?? 0, LABELS_FROM_ZOOM),
    };
  }
  return { paint: {} };
}

type EngineMap = {
  getStyle: () => { layers?: Layer[] } | undefined;
  getLayer: (id: string) => unknown;
  getSource: (id: string) => unknown;
  addSource: (id: string, source: Record<string, unknown>) => void;
  addLayer: (layer: Record<string, unknown>, before?: string) => void;
  setPaintProperty: (id: string, key: string, value: unknown) => void;
  setLayoutProperty: (id: string, key: string, value: unknown) => void;
  setLayerZoomRange?: (id: string, min: number, max: number) => void;
};

/** Satellite imagery under the labels, fading out as the camera comes down. */
export function addImageryFade(map: EngineMap, engine: "maplibre" | "mapbox", alwaysOn = false) {
  try {
    if (!map.getSource("daylight-imagery"))
      map.addSource(
        "daylight-imagery",
        engine === "mapbox"
          ? { type: "raster", url: "mapbox://mapbox.satellite", tileSize: 256 }
          : { type: "raster", tiles: [ESRI_IMAGERY], tileSize: 256, maxzoom: 18, attribution: "Imagery © Esri, Maxar, Earthstar Geographics" },
      );
    if (!map.getLayer("daylight-imagery")) {
      const firstSymbol = map.getStyle()?.layers?.find((l) => l.type === "symbol")?.id;
      map.addLayer(
        {
          id: "daylight-imagery",
          type: "raster",
          source: "daylight-imagery",
          paint: { "raster-opacity": imageryOpacity(alwaysOn), "raster-fade-duration": 0 },
        },
        firstSymbol,
      );
    } else map.setPaintProperty("daylight-imagery", "raster-opacity", imageryOpacity(alwaysOn));
  } catch {
    /* Without imagery the light map still draws. */
  }
}
export const imageryOpacity = (alwaysOn = false) =>
  alwaysOn ? 1 : ["interpolate", ["linear"], ["zoom"], IMAGERY_FADE[0], 1, IMAGERY_FADE[1], 0];

/** Recolour a loaded Positron style into the Daylight map and add the imagery fade. */
export function applyDaylight(map: EngineMap, engine: "maplibre" | "mapbox") {
  if (engine === "maplibre")
    for (const layer of map.getStyle()?.layers ?? []) {
      const { paint, hide, minzoom } = daylightPaint(layer);
      try {
        if (hide) map.setLayoutProperty(layer.id, "visibility", "none");
        for (const [key, value] of Object.entries(paint)) map.setPaintProperty(layer.id, key, value);
        if (minzoom !== undefined && map.setLayerZoomRange) map.setLayerZoomRange(layer.id, minzoom, layer.maxzoom ?? 24);
      } catch {
        /* A property that does not apply to this layer is left as the style made it. */
      }
    }
  addImageryFade(map, engine);
}

/** Buildings stand up on the light map when 3D is on (Positron has no extrusion layer). */
export function addDaylightBuildings(map: EngineMap, visible: boolean) {
  try {
    if (map.getLayer("building-3d") || !map.getSource("openmaptiles")) return;
    const firstSymbol = map.getStyle()?.layers?.find((l) => l.type === "symbol")?.id;
    map.addLayer(
      {
        id: "building-3d",
        type: "fill-extrusion",
        source: "openmaptiles",
        "source-layer": "building",
        minzoom: 14,
        layout: { visibility: visible ? "visible" : "none" },
        paint: {
          "fill-extrusion-color": "#e8eaee",
          "fill-extrusion-height": ["coalesce", ["get", "render_height"], 10],
          "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0],
          "fill-extrusion-opacity": 0.86,
        },
      },
      firstSymbol,
    );
  } catch {
    /* The map stays flat. */
  }
}

/* ---------- Camera maths (engine zoom, 512px tiles) ---------- */
const mercX = (lng: number) => (lng + 180) / 360;
const mercY = (lat: number) => {
  const s = Math.sin((lat * Math.PI) / 180);
  return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI);
};
/** The engine zoom at which the globe's radius is `share` of the smaller side of a box. */
export function globeZoom(width: number, height: number, share = 0.45) {
  const r = share * Math.max(1, Math.min(width, height));
  return Math.log2((2 * Math.PI * r) / 512);
}
export interface Padding {
  top: number;
  right: number;
  bottom: number;
  left: number;
}
/** The camera that fits `bounds` inside a padded box, from Web Mercator directly. */
export function fitCamera(bounds: [[number, number], [number, number]], width: number, height: number, padding: Padding, maxZoom = 13.4) {
  const [[w, s], [e, n]] = bounds;
  const availW = Math.max(120, width - padding.left - padding.right);
  const availH = Math.max(120, height - padding.top - padding.bottom);
  const dx = Math.max(1e-9, mercX(e) - mercX(w)),
    dy = Math.max(1e-9, mercY(s) - mercY(n));
  const zoom = Math.min(maxZoom, Math.log2(availW / (dx * 512)), Math.log2(availH / (dy * 512)));
  const world = 512 * 2 ** zoom;
  const cx = (mercX(w) + mercX(e)) / 2 - (padding.left - padding.right) / 2 / world;
  const cy = (mercY(n) + mercY(s)) / 2 - (padding.top - padding.bottom) / 2 / world;
  return { center: [cx * 360 - 180, (Math.atan(Math.sinh(Math.PI * (1 - 2 * cy))) * 180) / Math.PI] as [number, number], zoom };
}
/** Bounds around where roles are densest: a role-weighted spread from `spread` to 1 - `spread`. */
export function rolesBounds(places: { lat: number; lng: number; roles?: number }[], spread = 0.1): [[number, number], [number, number]] {
  // Nothing loaded yet: central London, where the catalogue starts.
  if (!places.length)
    return [
      [-0.19, 51.48],
      [-0.05, 51.54],
    ];
  const weighted = places.flatMap((p) => Array(Math.min(12, Math.max(1, Math.round(Math.sqrt(p.roles ?? 1))))).fill(p));
  const list = weighted.length ? weighted : places;
  const q = (values: number[], f: number) => {
    const sorted = [...values].sort((a, b) => a - b);
    return sorted[Math.min(sorted.length - 1, Math.max(0, Math.round(f * (sorted.length - 1))))]!;
  };
  const lngs = list.map((p) => p.lng),
    lats = list.map((p) => p.lat);
  return [
    [q(lngs, spread), q(lats, spread)],
    [q(lngs, 1 - spread), q(lats, 1 - spread)],
  ];
}

/**
 * A flight between two cameras, as MapLibre's flyTo draws it (van Wijk and Nuij's optimal path):
 * it zooms out a little while travelling and comes back down on arrival. Returns a function of
 * progress (0 to 1) giving the camera, so a scroll position can drive it.
 */
export function flightPath(
  from: { center: [number, number]; zoom: number },
  to: { center: [number, number]; zoom: number },
  viewport: { width: number; height: number },
  curve = 1.42,
) {
  const rho = curve;
  const scaleOf = (z: number) => 2 ** z;
  const startWorld = 512 * scaleOf(from.zoom);
  const p0 = [mercX(from.center[0]) * startWorld, mercY(from.center[1]) * startWorld];
  // Travel the short way round the world.
  let toLng = to.center[0];
  while (toLng - from.center[0] > 180) toLng -= 360;
  while (toLng - from.center[0] < -180) toLng += 360;
  const p1 = [mercX(toLng) * startWorld, mercY(to.center[1]) * startWorld];
  const w0 = Math.max(viewport.width, viewport.height);
  const w1 = w0 / scaleOf(to.zoom - from.zoom);
  const u1 = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
  if (u1 < 1e-6 || !Number.isFinite(u1)) {
    return (k: number) => ({ center: [toLng, to.center[1]] as [number, number], zoom: from.zoom + (to.zoom - from.zoom) * k });
  }
  const b = (i: number) => (w1 * w1 - w0 * w0 + (i ? -1 : 1) * rho ** 4 * u1 * u1) / (2 * (i ? w1 : w0) * rho * rho * u1);
  const r = (i: number) => Math.log(Math.sqrt(b(i) ** 2 + 1) - b(i));
  const r0 = r(0);
  const S = (r(1) - r0) / rho;
  const w = (s: number) => Math.cosh(r0) / Math.cosh(r0 + rho * s);
  const u = (s: number) => (w0 * ((Math.cosh(r0) * Math.tanh(r0 + rho * s) - Math.sinh(r0)) / (rho * rho))) / u1;
  return (k: number) => {
    const t = Math.min(1, Math.max(0, k));
    if (t >= 1) return { center: [toLng, to.center[1]] as [number, number], zoom: to.zoom };
    const s = t * S;
    const zoom = from.zoom + Math.log2(1 / w(s));
    const f = Math.min(1, u(s));
    const x = p0[0] + (p1[0] - p0[0]) * f,
      y = p0[1] + (p1[1] - p0[1]) * f;
    const lng = (x / startWorld) * 360 - 180;
    const lat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / startWorld))) * 180) / Math.PI;
    return { center: [lng, lat] as [number, number], zoom };
  };
}

/** A starfield for the space around the globe, drawn once per size. */
export function drawStars(canvas: HTMLCanvasElement) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  if (!w || !h) return;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = "#03050a";
  ctx.fillRect(0, 0, w, h);
  const glow = ctx.createRadialGradient(w * 0.5, h * 0.55, 0, w * 0.5, h * 0.55, Math.max(w, h) * 0.7);
  glow.addColorStop(0, "rgba(40,70,110,0.35)");
  glow.addColorStop(1, "rgba(3,5,10,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const count = Math.round((w * h) / 2600);
  for (let i = 0; i < count; i++) {
    const x = rand() * w,
      y = rand() * h,
      big = rand() > 0.985,
      radius = big ? 1.1 + rand() * 0.9 : 0.25 + rand() * 0.75;
    ctx.globalAlpha = big ? 0.95 : 0.25 + rand() * 0.6;
    ctx.fillStyle = rand() > 0.85 ? "#cfe8ff" : "#ffffff";
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
    if (big) {
      ctx.globalAlpha = 0.18;
      ctx.beginPath();
      ctx.arc(x, y, radius * 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

/**
 * The workspace's first frame (landing hand-off, login arrival and the map's own opening): where
 * the roles are densest, beside the results panel on wide screens and above the sheet on narrow
 * ones. Engine zoom, never closer than 13.4.
 */
export function arrivalCamera(places: { lat: number; lng: number; roles?: number }[], width: number, height: number) {
  return fitCamera(
    rolesBounds(places, 0.1),
    width,
    height,
    width > 1100 ? { top: 104, bottom: 96, left: 444, right: 96 } : { top: 90, bottom: Math.round(height * 0.46), left: 24, right: 24 },
    13.4,
  );
}
