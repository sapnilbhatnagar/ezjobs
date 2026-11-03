// The map for the prototype (3 November 2026). One MapLibre globe, keyless:
// - From space it is satellite imagery with an atmosphere and stars.
// - Zooming in, the imagery fades out between zoom 3.6 and 6.8 and a clean light map
//   (OpenFreeMap Positron, recoloured) takes over, so by the city it is light and calm.
// - Pins are DOM buttons over the canvas, clustered by pixel distance, as in the product.
import { escapeHtml, logoTile, lockIcon, hoursSince } from "./data.js";

const POSITRON = "https://tiles.openfreemap.org/styles/positron";
const ESRI = "https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
export const LONDON = { lng: -0.1185, lat: 51.509 };
export const CITY_ZOOM = 8.6; // below this the city marker stands in for the pins
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

const P = {
  background: "#f3f4f6",
  residential: "#eef0f2",
  park: "#dcecd5",
  wood: "#d6e8cf",
  water: "#c4e2ee",
  waterway: "#b5d9e7",
  building: "#e6e8ec",
  roadMinor: "#ffffff",
  roadMajor: "#ffffff",
  casing: "#dfe1e6",
  rail: "#d8dadf",
  boundary: "#c6c8ce",
  label: "#3f4045",
  labelMinor: "#6b6c72",
  waterLabel: "#3f7f97",
};

function recolour(layer) {
  const id = layer.id;
  const paint = (layer.paint ??= {});
  if (layer.type === "background") paint["background-color"] = P.background;
  else if (layer.type === "fill") {
    if (id === "water") paint["fill-color"] = P.water;
    else if (id === "park") paint["fill-color"] = P.park;
    else if (id.includes("wood")) paint["fill-color"] = P.wood;
    else if (id.includes("residential")) paint["fill-color"] = P.residential;
    else if (id === "building") {
      paint["fill-color"] = P.building;
      paint["fill-outline-color"] = P.casing;
    }
  } else if (layer.type === "line") {
    if (id === "waterway") paint["line-color"] = P.waterway;
    else if (id.includes("casing")) paint["line-color"] = P.casing;
    else if (id.includes("railway") && !id.includes("dash")) paint["line-color"] = P.rail;
    else if (id.startsWith("boundary")) paint["line-color"] = P.boundary;
    else if (id === "highway_minor" || id === "highway_path") paint["line-color"] = P.roadMinor;
    else if (id.includes("inner")) paint["line-color"] = P.roadMajor;
  } else if (layer.type === "symbol") {
    // No shields, no airport icons: the product shows no arrow-like road furniture.
    if (/shield|airport/.test(id)) (layer.layout ??= {}).visibility = "none";
    paint["text-color"] = id.startsWith("water") ? P.waterLabel : /label_(city|country|state|town)/.test(id) ? P.label : P.labelMinor;
    paint["text-halo-color"] = "#ffffff";
    paint["text-halo-width"] = 1.4;
    // The globe is pure imagery: labels wait for the light map.
    layer.minzoom = Math.max(layer.minzoom ?? 0, 7.4);
  }
}

let styleCache = null;
export async function lightStyle() {
  if (!styleCache)
    styleCache = fetch(POSITRON)
      .then((r) => r.json())
      .then((style) => {
        for (const layer of style.layers) recolour(layer);
        style.sources.satellite = {
          type: "raster",
          tiles: [ESRI],
          tileSize: 256,
          maxzoom: 18,
          attribution: "Imagery © Esri, Maxar, Earthstar Geographics",
        };
        const firstSymbol = style.layers.findIndex((l) => l.type === "symbol");
        style.layers.splice(firstSymbol, 0, {
          id: "satellite",
          type: "raster",
          source: "satellite",
          maxzoom: 7.2,
          paint: {
            "raster-opacity": ["interpolate", ["linear"], ["zoom"], 3.6, 1, 6.8, 0],
            "raster-fade-duration": 0,
            "raster-saturation": 0.06,
            "raster-contrast": 0.04,
          },
        });
        style.projection = { type: "globe" };
        style.sky = {
          "sky-color": "#000000",
          "horizon-color": "#9fd6ff",
          "fog-color": "#e9f2f8",
          "sky-horizon-blend": 0.5,
          "horizon-fog-blend": 0.6,
          "fog-ground-blend": 0.9,
          "atmosphere-blend": ["interpolate", ["linear"], ["zoom"], 0, 1, 4.5, 0.85, 7, 0],
        };
        return style;
      });
  return structuredClone(await styleCache);
}

/** The zoom at which the globe's radius is `share` of the smaller side of a box. */
export function globeZoom(width, height, share = 0.46) {
  const r = share * Math.min(width, height);
  return Math.log2((2 * Math.PI * r) / 512);
}

/** Degrees between two points on the sphere. */
export function arc(a, b) {
  const r = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2;
  return (2 * Math.asin(Math.min(1, Math.sqrt(h)))) / r;
}

/** Bounds around where the city's roles are densest (15th to 85th percentile, weighted by
 *  roles), so the dive lands close to the work rather than on a far-out view of the city. */
export function rolesBounds(places, spread = 0.15) {
  const weighted = places.flatMap((p) => Array(Math.min(12, Math.max(1, Math.round(Math.sqrt(p.roles))))).fill(p));
  places = weighted.length ? weighted : places;
  const q = (list, f) => {
    const s = [...list].sort((a, b) => a - b);
    return s[Math.min(s.length - 1, Math.max(0, Math.round(f * (s.length - 1))))];
  };
  const lngs = places.map((p) => p.lng),
    lats = places.map((p) => p.lat);
  return [
    [q(lngs, spread), q(lats, spread)],
    [q(lngs, 1 - spread), q(lats, 1 - spread)],
  ];
}

/** The camera that fits `bounds` inside a padded viewport, from Web Mercator directly, so it does
 *  not depend on whatever padding the map is currently using. 512px tiles, as MapLibre counts. */
export function fitCamera(bounds, width, height, padding, maxZoom = 14.2) {
  const mx = (lng) => (lng + 180) / 360;
  const my = (lat) => {
    const s = Math.sin((lat * Math.PI) / 180);
    return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI);
  };
  const [[w, s], [e, n]] = bounds;
  const availW = Math.max(120, width - padding.left - padding.right);
  const availH = Math.max(120, height - padding.top - padding.bottom);
  const dx = Math.max(1e-9, mx(e) - mx(w)),
    dy = Math.max(1e-9, my(s) - my(n));
  const zoom = Math.min(maxZoom, Math.log2(availW / (dx * 512)), Math.log2(availH / (dy * 512)));
  const world = 512 * 2 ** zoom;
  const cx = (mx(w) + mx(e)) / 2 - (padding.left - padding.right) / 2 / world;
  const cy = (my(n) + my(s)) / 2 - (padding.top - padding.bottom) / 2 / world;
  const lng = cx * 360 - 180;
  const lat = (Math.atan(Math.sinh(Math.PI * (1 - 2 * cy))) * 180) / Math.PI;
  return { center: [lng, lat], zoom };
}

function drawStars(canvas) {
  const dpr = Math.min(2, devicePixelRatio || 1);
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  if (!w || !h) return;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  const ctx = canvas.getContext("2d");
  ctx.scale(dpr, dpr);
  ctx.fillStyle = "#03050a";
  ctx.fillRect(0, 0, w, h);
  const glow = ctx.createRadialGradient(w * 0.5, h * 0.55, 0, w * 0.5, h * 0.55, Math.max(w, h) * 0.7);
  glow.addColorStop(0, "rgba(40,70,110,0.35)");
  glow.addColorStop(1, "rgba(3,5,10,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const count = Math.round((w * h) / 2600);
  for (let i = 0; i < count; i++) {
    const x = rand() * w,
      y = rand() * h,
      big = rand() > 0.985,
      r = big ? 1.1 + rand() * 0.9 : 0.25 + rand() * 0.75;
    ctx.globalAlpha = big ? 0.95 : 0.25 + rand() * 0.6;
    ctx.fillStyle = rand() > 0.85 ? "#cfe8ff" : "#ffffff";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    if (big) {
      ctx.globalAlpha = 0.18;
      ctx.beginPath();
      ctx.arc(x, y, r * 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

/**
 * Create the globe in `host`. Returns { map, host, ready, setPins, pins }.
 * options: center, zoom, interactive, onZoom(zoom)
 */
export async function createEarth(host, options = {}) {
  host.classList.add("earth");
  host.innerHTML = `
    <canvas class="earth-stars" aria-hidden="true"></canvas>
    <div class="earth-map"></div>
    <div class="earth-overlay"></div>
    <p class="earth-credit label" aria-label="Map credits">
      <span class="credit-sat">Imagery © Esri, Maxar, Earthstar Geographics · </span>OpenFreeMap © OpenMapTiles © OpenStreetMap
    </p>`;
  const stars = host.querySelector(".earth-stars");
  const sized = () => drawStars(stars);
  new ResizeObserver(sized).observe(stars);
  sized();
  const style = await lightStyle();
  const map = new maplibregl.Map({
    container: host.querySelector(".earth-map"),
    style,
    center: options.center ?? [LONDON.lng - 38, 30],
    zoom: options.zoom ?? 1.6,
    pitch: options.pitch ?? 0,
    minZoom: 0.6,
    maxZoom: 18.5,
    interactive: options.interactive !== false,
    attributionControl: false,
    dragRotate: false,
    pitchWithRotate: false,
    touchPitch: false,
    keyboard: options.interactive !== false,
    maxPitch: 60,
    fadeDuration: 140,
  });
  if (options.interactive !== false) map.touchZoomRotate.disableRotation();
  const overlay = host.querySelector(".earth-overlay");
  const setZoomState = () => {
    const z = map.getZoom();
    // Stars and imagery credit belong to space; both leave as the light map arrives.
    host.style.setProperty("--space", String(Math.max(0, Math.min(1, (6.2 - z) / 2.4))));
    host.dataset.globe = z < CITY_ZOOM ? "true" : "false";
    host.classList.toggle("is-space", z < 6.8);
    options.onZoom?.(z);
  };
  map.on("move", setZoomState);
  const ready = new Promise((resolve) => map.once("load", resolve));
  await ready;
  setZoomState();
  return { map, host, overlay, ready };
}

/* ---------- Pins ---------- */
/** Greedy pixel clustering that keeps the order stable and the chosen place on its own. */
function cluster(points, radius, alone) {
  const groups = [];
  for (const p of points) {
    if (alone.has(p.place.key)) {
      groups.push({ x: p.x, y: p.y, members: [p.place], single: true });
      continue;
    }
    let home = null;
    for (const g of groups)
      if (!g.single && Math.abs(g.x - p.x) < radius && Math.abs(g.y - p.y) < radius) {
        home = g;
        break;
      }
    if (home) home.members.push(p.place);
    else groups.push({ x: p.x, y: p.y, members: [p.place] });
  }
  return groups;
}

export class Pins {
  /** earth: from createEarth. handlers: { onPlace(place, el), onGroup(group, el) } */
  constructor(earth, handlers = {}) {
    this.earth = earth;
    this.map = earth.map;
    this.handlers = handlers;
    this.places = [];
    this.selected = null;
    this.badges = new Map();
    this.layer = document.createElement("div");
    this.layer.className = "pin-layer";
    earth.overlay.append(this.layer);
    this.cityMarker = null;
    this.groups = [];
    this.lastZoom = -1;
    this.pulse = true;
    this.map.on("move", () => this.position());
    this.map.on("moveend", () => this.rebuild());
    this.map.on("resize", () => this.rebuild());
  }
  setPlaces(places) {
    this.places = [...places].sort((a, b) => b.roles - a.roles);
    this.rebuild();
  }
  select(key) {
    this.selected = key;
    this.rebuild();
  }
  setBadges(entries) {
    this.badges = new Map(entries);
    this.rebuild();
  }
  /** A city marker for the globe view. */
  setCity(city, label, onClick) {
    this.cityMarker?.remove();
    const el = document.createElement("button");
    el.type = "button";
    el.className = "city-marker";
    el.innerHTML = `<i class="city-ring" aria-hidden="true"></i><i class="city-dot" aria-hidden="true"></i><span class="city-label glass"><strong>${escapeHtml(city.name)}</strong><span class="label">${escapeHtml(label)}</span></span>`;
    el.setAttribute("aria-label", `${city.name}, ${label}. Dive in`);
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      onClick?.();
    });
    this.city = city;
    this.cityMarker = el;
    this.earth.overlay.append(el);
    this.position();
  }
  rebuild() {
    const map = this.map;
    const z = map.getZoom();
    this.lastZoom = z;
    const { width, height } = map.getContainer().getBoundingClientRect();
    const visible = z >= CITY_ZOOM;
    this.layer.hidden = !visible;
    if (!visible) {
      this.layer.replaceChildren();
      this.groups = [];
      this.position();
      return;
    }
    // Companies open on the plan cluster as logos; locked ones are quiet dots that never group,
    // so the logos you can act on are what the eye finds first.
    const pts = [],
      dots = [];
    for (const place of this.places) {
      const p = map.project([place.lng, place.lat]);
      if (p.x < -120 || p.y < -120 || p.x > width + 120 || p.y > height + 120) continue;
      (place.locked && z < 15.5 ? dots : pts).push({ place, x: p.x, y: p.y });
    }
    const radius = z >= 17 ? 0 : z >= 14.5 ? 40 : z >= 13 ? 48 : 54;
    // The chosen company and any with a tracker badge always stand on their own.
    const alone = new Set([this.selected, ...this.badges.keys()].filter(Boolean));
    const groups = radius ? cluster(pts, radius, alone) : pts.map((p) => ({ x: p.x, y: p.y, members: [p.place] }));
    for (const d of dots) groups.push({ x: d.x, y: d.y, members: [d.place], dot: true });
    const html = [];
    groups.forEach((g, i) => {
      const lead = g.members[0];
      g.lat = g.members.reduce((t, m) => t + m.lat, 0) / g.members.length;
      g.lng = g.members.reduce((t, m) => t + m.lng, 0) / g.members.length;
      if (g.members.length === 1) {
        g.lat = lead.lat;
        g.lng = lead.lng;
      }
      const roles = g.members.reduce((t, m) => t + m.roles, 0);
      const fresh = g.members.some((m) => hoursSince(m.newest.posted ?? m.newest.seen) < 72);
      const delay = `style="--i:${Math.min(i, 24)}"`;
      if (g.dot) {
        html.push(`<button type="button" class="pin pin-dot" data-g="${i}" aria-label="${escapeHtml(`${lead.name}, locked on Free, ${lead.roles} roles. See plans`)}"><i aria-hidden="true"></i></button>`);
      } else if (g.members.length === 1 && lead.locked) {
        // Locked on Free: a quiet marker, so the companies you can open stand out.
        html.push(`<button type="button" class="pin pin-locked" data-g="${i}" ${delay} aria-label="${escapeHtml(`${lead.name}, locked on Free, ${lead.roles} roles. See plans`)}">${lockIcon(13)}<span class="pin-name">${escapeHtml(lead.name)} · ${lead.roles} roles</span></button>`);
      } else if (g.members.length === 1) {
        const m = lead;
        const badge = this.badges.get(m.key);
        html.push(`<button type="button" class="pin ${m.key === this.selected ? "is-selected" : ""} ${m.locked ? "is-locked" : ""} ${badge ? "has-badge" : ""}" data-g="${i}" ${delay}
          aria-label="${escapeHtml(m.locked ? `${m.name}, locked on Free, ${m.roles} roles` : `${m.name}, ${m.roles} live roles`)}">
          ${this.pulse && fresh ? '<i class="pin-pulse" aria-hidden="true"></i>' : ""}
          ${logoTile(m, 40)}
          <b class="pin-count" aria-hidden="true">${m.roles}</b>
          ${badge ? `<span class="pin-badge label">${escapeHtml(badge)}</span>` : `<span class="pin-name">${escapeHtml(m.name)}</span>`}
        </button>`);
      } else if (g.members.length <= 4 && g.members.some((m) => !m.locked)) {
        html.push(`<button type="button" class="pin pin-stack" data-g="${i}" ${delay} aria-label="${g.members.length} companies with ${roles} roles. Show them">
          ${this.pulse && fresh ? '<i class="pin-pulse" aria-hidden="true"></i>' : ""}
          <span class="stack-tiles" aria-hidden="true">${g.members
            .sort((a, b) => Number(a.locked) - Number(b.locked))
            .slice(0, 4)
            .map((m, k) => `<span class="stack-tile" style="--k:${k};--n:${Math.min(4, g.members.length)}">${logoTile(m, 30)}</span>`)
            .join("")}</span>
          <span class="pin-name">${g.members.length} companies · ${roles} roles</span>
        </button>`);
      } else {
        const open = g.members.filter((m) => !m.locked).slice(0, 3);
        html.push(`<button type="button" class="pin pin-cluster" data-g="${i}" ${delay} aria-label="${g.members.length} companies with ${roles} roles. Zoom in">
          ${this.pulse && fresh ? '<i class="pin-pulse round" aria-hidden="true"></i>' : ""}
          ${open.length ? `<span class="cluster-logos" aria-hidden="true">${open.map((m) => logoTile(m, 18)).join("")}</span>` : ""}
          <strong>${g.members.length}</strong>
          <span class="pin-name">${g.members.length} companies · ${roles} roles</span>
        </button>`);
      }
    });
    this.groups = groups;
    this.layer.innerHTML = html.join("");
    this.layer.querySelectorAll("button.pin").forEach((el) => {
      const g = groups[Number(el.dataset.g)];
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        if (g.members.length === 1) this.handlers.onPlace?.(g.members[0], el);
        else this.handlers.onGroup?.(g, el);
      });
    });
    this.position();
  }
  position() {
    const map = this.map;
    const z = map.getZoom();
    if (Math.abs(z - this.lastZoom) > 0.45 && z >= CITY_ZOOM - 0.5) {
      this.rebuild();
      return;
    }
    const els = this.layer.children;
    for (let i = 0; i < els.length; i++) {
      const g = this.groups[Number(els[i].dataset.g)];
      if (!g) continue;
      const p = map.project([g.lng, g.lat]);
      els[i].style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0)`;
    }
    if (this.cityMarker && this.city) {
      const c = map.getCenter();
      const facing = arc({ lng: c.lng, lat: c.lat }, this.city) < 78;
      const show = z < CITY_ZOOM && facing;
      this.cityMarker.hidden = !show;
      if (show) {
        const p = map.project([this.city.lng, this.city.lat]);
        this.cityMarker.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0)`;
      }
    }
  }
  /** Screen position of a place, for anything that follows it. */
  point(place) {
    return this.map.project([place.lng, place.lat]);
  }
}

/** A slow eastward turn of the globe while idle. Returns stop(). */
export function spin(map, { secondsPerTurn = 140, isPaused = () => false } = {}) {
  if (reduced()) return () => {};
  let frame = 0,
    last = performance.now(),
    stopped = false;
  const step = (now) => {
    if (stopped) return;
    const dt = Math.min(64, now - last);
    last = now;
    if (!isPaused() && !document.hidden && map.getZoom() < 4 && !map.isMoving()) {
      const c = map.getCenter();
      map.jumpTo({ center: [c.lng + (360 / secondsPerTurn) * (dt / 1000), c.lat] });
    }
    frame = requestAnimationFrame(step);
  };
  frame = requestAnimationFrame(step);
  return () => {
    stopped = true;
    cancelAnimationFrame(frame);
  };
}

export { lockIcon };
