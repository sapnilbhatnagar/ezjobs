// Web Mercator, the projection every raster tile pyramid is cut to.
//
// Written out rather than pulled in with a mapping library, and that is a
// deliberate trade. GeoDiscovery needs pan, zoom, a tile layer and markers
// positioned over it, which is about two hundred lines of arithmetic. A map
// library brings its own canvas, its own event model, its own theme system and
// its own idea of what a marker looks like, and the module's whole point is
// that the surface is themed to the last pixel. It would also be the first
// runtime dependency added to this app in months, on a page that has to render
// on a deploy where nobody has set an access token.
//
// Pure functions only. The map component is a client component, so anything it
// imports is bundled and shipped: nothing here may read the environment or
// reach a server module (src/security.test.ts walks that graph and will say so).

/** Pixel size of the whole world at a zoom level. Tiles are 256px square and
 *  each zoom step doubles the grid, which is the entire tile scheme. */
export const TILE_SIZE = 256;

export function worldSize(zoom: number): number {
  return TILE_SIZE * Math.pow(2, zoom);
}

export interface LngLat {
  lat: number;
  lng: number;
}

export interface Point {
  x: number;
  y: number;
}

/** Mercator cannot represent the poles: tan(90 degrees) is infinite, so the
 *  projection is cut at the latitude where the world is square. Every tile
 *  scheme in use shares this number, which is why world maps stop short of
 *  Antarctica. */
export const MAX_LATITUDE = 85.051129;

export function clampLatitude(lat: number): number {
  return Math.min(MAX_LATITUDE, Math.max(-MAX_LATITUDE, lat));
}

/** Geographic coordinate to absolute world pixels at a zoom level. */
export function project({ lat, lng }: LngLat, zoom: number): Point {
  const size = worldSize(zoom);
  const rad = (clampLatitude(lat) * Math.PI) / 180;
  return {
    x: ((lng + 180) / 360) * size,
    // log(tan + sec) is the Mercator y integral. Written in this form rather
    // than as log(tan(pi/4 + rad/2)) because it stays accurate near the
    // equator, where the tangent form loses precision to cancellation.
    y: ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * size,
  };
}

/** World pixels back to a geographic coordinate. The exact inverse of
 *  project() at the same zoom, which the round-trip test pins. */
export function unproject({ x, y }: Point, zoom: number): LngLat {
  const size = worldSize(zoom);
  const lngDeg = (x / size) * 360 - 180;
  const n = Math.PI - 2 * Math.PI * (y / size);
  const latDeg =
    (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return { lat: latDeg, lng: lngDeg };
}

export interface Viewport {
  /** Centre of the visible area. */
  center: LngLat;
  zoom: number;
  width: number;
  height: number;
}

/** Where a coordinate lands inside the viewport, in CSS pixels from its
 *  top-left. Values outside 0..width / 0..height are simply off screen; the
 *  caller decides whether that is worth drawing. */
export function toScreen(at: LngLat, view: Viewport): Point {
  const c = project(view.center, view.zoom);
  const p = project(at, view.zoom);
  return {
    x: p.x - c.x + view.width / 2,
    y: p.y - c.y + view.height / 2,
  };
}

/** The inverse: a click at (x, y) in the viewport, as a coordinate. */
export function fromScreen(at: Point, view: Viewport): LngLat {
  const c = project(view.center, view.zoom);
  return unproject(
    { x: c.x + at.x - view.width / 2, y: c.y + at.y - view.height / 2 },
    view.zoom,
  );
}

export interface Bounds {
  north: number;
  south: number;
  east: number;
  west: number;
}

/** The geographic box a viewport currently shows. */
export function viewportBounds(view: Viewport): Bounds {
  const nw = fromScreen({ x: 0, y: 0 }, view);
  const se = fromScreen({ x: view.width, y: view.height }, view);
  return { north: nw.lat, west: nw.lng, south: se.lat, east: se.lng };
}

export function withinBounds(at: LngLat, b: Bounds): boolean {
  return (
    at.lat <= b.north &&
    at.lat >= b.south &&
    at.lng >= b.west &&
    at.lng <= b.east
  );
}

/** Hold the centre inside a box, so a drag cannot fling the map into the
 *  Atlantic and leave the reader on a grey field with no way back.
 *
 *  Clamping the CENTRE rather than the visible edges is deliberate. Clamping
 *  the edges fights the reader at high zoom, where the viewport is smaller than
 *  the box and every drag gets snapped back; clamping the centre lets them push
 *  the edge of the city off screen and still always have the city on screen. */
export function clampCenter(center: LngLat, b: Bounds): LngLat {
  return {
    lat: Math.min(b.north, Math.max(b.south, center.lat)),
    lng: Math.min(b.east, Math.max(b.west, center.lng)),
  };
}

/** The zoom at which a bounding box just fits a viewport, capped at max.
 *
 *  Used for fitting a market and for zooming into a cluster. Whole tile levels
 *  stay the default. A caller can retain the precise fractional fit when the
 *  available viewport is narrow enough that one whole step would hide labels
 *  or collapse distinct pins. */
export function zoomForBounds(
  b: Bounds,
  width: number,
  height: number,
  {
    min = 0,
    max = 18,
    padding = 48,
    fractional = false,
  }: {
    min?: number;
    max?: number;
    padding?: number;
    fractional?: boolean;
  } = {},
): number {
  const w = Math.max(1, width - padding * 2);
  const h = Math.max(1, height - padding * 2);
  // Measure the box in world pixels at zoom 0, then work out how many
  // doublings fit. Latitude has to go through the projection because Mercator
  // stretches it; longitude is linear.
  const nw = project({ lat: b.north, lng: b.west }, 0);
  const se = project({ lat: b.south, lng: b.east }, 0);
  const boxW = Math.max(1e-6, se.x - nw.x);
  const boxH = Math.max(1e-6, se.y - nw.y);
  const z = Math.min(Math.log2(w / boxW), Math.log2(h / boxH));
  return Math.max(min, Math.min(max, fractional ? z : Math.floor(z)));
}

/** Great-circle distance in kilometres. */
export function distanceKm(a: LngLat, b: LngLat) {
  const r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r,
    dLng = (b.lng - a.lng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}
/** Rough door-to-door times from a straight line: streets add about 30%, walking 5 km/h,
 *  cycling 15 km/h. Labelled as estimates wherever shown. */
export function travelEstimate(km: number) {
  const road = km * 1.3;
  return { walk: Math.max(1, Math.round((road / 5) * 60)), cycle: Math.max(1, Math.round((road / 15) * 60)) };
}
export const distanceLabel = (km: number) => (km < 1 ? `${Math.round(km * 1000 / 50) * 50} m` : `${km < 10 ? km.toFixed(1) : Math.round(km)} km`);
