// The map for "straight to roles" (6 December 2026, second revision). One keyless MapLibre globe:
// from space it is satellite imagery with an atmosphere and stars, as the current product opens;
// coming down, the imagery fades out (engine zoom 3.6 to 6.8) and the chosen basemap takes over
// (Light by default, Streets, Satellite, or the Night look). Never Mapbox.
// Pins follow the product: logo pins for open companies, fanned logo stacks, count circles for
// crowds, quiet dots for companies locked on Free. From far out, every city with live roles is a
// glass bubble that flies you there. Pins and bubbles are DOM buttons, so they stay keyboard reachable.
import { escapeHtml, logoTile, icon, plural, n } from "./data.js";

const POSITRON = "https://tiles.openfreemap.org/styles/positron";
const LIBERTY = "https://tiles.openfreemap.org/styles/liberty";
const ESRI = "https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
export const CITY_ZOOM = 7.6; // below this, city bubbles stand in for company pins
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

const PALETTES = {
  light: { background: "#f3f4f6", residential: "#eef0f2", park: "#dcecd5", wood: "#d6e8cf", water: "#c4e2ee", waterway: "#b5d9e7", building: "#e6e8ec", road: "#ffffff", casing: "#dfe1e6", rail: "#d8dadf", boundary: "#c6c8ce", label: "#3f4045", labelMinor: "#6b6c72", waterLabel: "#3f7f97", halo: "#ffffff" },
  night: { background: "#15171c", residential: "#191b21", park: "#17241d", wood: "#16221b", water: "#0d2030", waterway: "#12293a", building: "#22252c", road: "#2c3038", casing: "#1c1f25", rail: "#2a2d34", boundary: "#3a3d45", label: "#e6e7ea", labelMinor: "#a3a6ad", waterLabel: "#7fb6cf", halo: "#111317" },
};
function recolour(layer, P) {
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
    else if (id === "highway_minor" || id === "highway_path" || id.includes("inner") || id.startsWith("highway_major") || id.startsWith("highway_motorway")) paint["line-color"] = P.road;
  } else if (layer.type === "symbol") {
    paint["text-color"] = id.startsWith("water") ? P.waterLabel : /label_(city|country|state|town)/.test(id) ? P.label : P.labelMinor;
    paint["text-halo-color"] = P.halo;
    paint["text-halo-width"] = 1.4;
  }
}
/** No shields, no airport icons, no one-way arrows: no arrow-like road furniture anywhere. */
function calm(layer) {
  if (layer.type === "symbol" && /shield|airport|oneway|arrow|aerialway|poi_transit|road_.*_ref/.test(layer.id)) (layer.layout ??= {}).visibility = "none";
}
const cache = new Map();
const fetchStyle = (url) => {
  if (!cache.has(url)) cache.set(url, fetch(url).then((r) => r.json()));
  return cache.get(url).then((s) => structuredClone(s));
};

/** A full style for a basemap: globe projection, atmosphere, and imagery that hands over to the map. */
export async function styleFor(basemap = "light", look = "daylight") {
  const night = look === "night";
  const style = await fetchStyle(basemap === "streets" && !night ? LIBERTY : POSITRON);
  for (const layer of style.layers) {
    if (basemap !== "streets" || night) recolour(layer, night ? PALETTES.night : PALETTES.light);
    calm(layer);
    // The globe is imagery; labels wait for the map.
    if (layer.type === "symbol") layer.minzoom = Math.max(layer.minzoom ?? 0, 5.2);
  }
  style.sources.satellite = { type: "raster", tiles: [ESRI], tileSize: 256, maxzoom: 18, attribution: "Imagery © Esri, Maxar, Earthstar Geographics" };
  const firstSymbol = style.layers.findIndex((l) => l.type === "symbol");
  const full = basemap === "satellite";
  style.layers.splice(firstSymbol, 0, {
    id: "satellite",
    type: "raster",
    source: "satellite",
    ...(full ? {} : { maxzoom: 7.2 }),
    paint: {
      "raster-opacity": full ? 1 : ["interpolate", ["linear"], ["zoom"], 3.6, 1, 6.8, 0],
      "raster-fade-duration": 0,
      "raster-saturation": full ? 0 : 0.06,
      "raster-contrast": 0.04,
    },
  });
  if (full)
    for (const layer of style.layers)
      if (layer.type === "symbol") {
        layer.paint["text-color"] = "#ffffff";
        layer.paint["text-halo-color"] = "rgba(0,0,0,0.65)";
      }
  style.projection = { type: "globe" };
  style.sky = {
    "sky-color": "#000000",
    "horizon-color": night ? "#2a4a66" : "#9fd6ff",
    "fog-color": night ? "#15171c" : "#e9f2f8",
    "sky-horizon-blend": 0.5,
    "horizon-fog-blend": 0.6,
    "fog-ground-blend": 0.9,
    "atmosphere-blend": ["interpolate", ["linear"], ["zoom"], 0, 1, 4.5, 0.85, 7, 0],
  };
  return style;
}

/** Degrees between two points on the sphere. */
export function arc(a, b) {
  const r = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2;
  return (2 * Math.asin(Math.min(1, Math.sqrt(h)))) / r;
}
/** The zoom at which the globe's radius is `share` of the smaller side of a box. */
export function globeZoom(width, height, share = 0.36) {
  return Math.log2((2 * Math.PI * share * Math.min(width, height)) / 512);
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
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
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
  }
  ctx.globalAlpha = 1;
}

/** Places on the map from a list of roles: one per company office. */
export function placesOf(roles) {
  const map = new Map();
  for (const r of roles) {
    if (!r.office || !Number.isFinite(r.office.lat)) continue;
    const key = `${r.company.id}|${r.office.id}`;
    let p = map.get(key);
    if (!p) {
      p = { key, id: r.company.id, company: r.company, name: r.company.name, locked: r.company.locked, lat: r.office.lat, lng: r.office.lng, roles: 0, newest: r, open: 0 };
      map.set(key, p);
    }
    p.roles++;
    if (!r.locked) p.open++;
    if (r.ageH < p.newest.ageH) p.newest = r;
  }
  return [...map.values()];
}

export async function createMap(host, { center, zoom, basemap = "light", look = "daylight", onMove } = {}) {
  host.classList.add("lmap");
  host.innerHTML = `
    <canvas class="lmap-stars" aria-hidden="true"></canvas>
    <div class="lmap-canvas"></div>
    <div class="lmap-overlay"></div>
    <div class="lmap-zoom glass lens" role="group" aria-label="Zoom">
      <button type="button" class="icon-btn" data-zoom="in" aria-label="Zoom in">${icon.plus(18)}</button>
      <button type="button" class="icon-btn" data-zoom="out" aria-label="Zoom out">${icon.minus(18)}</button>
    </div>
    <p class="lmap-credit" aria-label="Map credits"><span class="credit-sat">Imagery © Esri, Maxar, Earthstar Geographics · </span>OpenFreeMap © OpenMapTiles © OpenStreetMap</p>`;
  const stars = host.querySelector(".lmap-stars");
  new ResizeObserver(() => drawStars(stars)).observe(stars);
  const map = new maplibregl.Map({
    container: host.querySelector(".lmap-canvas"),
    style: await styleFor(basemap, look),
    center,
    zoom,
    minZoom: 0.8,
    maxZoom: 18,
    attributionControl: false,
    dragRotate: false,
    pitchWithRotate: false,
    touchPitch: false,
    fadeDuration: 120,
  });
  map.touchZoomRotate.disableRotation();
  host.querySelector('[data-zoom="in"]').addEventListener("click", () => map.zoomIn());
  host.querySelector('[data-zoom="out"]').addEventListener("click", () => map.zoomOut());
  const space = () => {
    const z = map.getZoom();
    host.style.setProperty("--space", String(Math.max(0, Math.min(1, (6.2 - z) / 2.4))));
    host.classList.toggle("is-space", z < 6.8);
    host.classList.toggle("is-sat", basemapNow === "satellite");
  };
  let basemapNow = basemap;
  map.on("move", space);
  if (onMove) map.on("moveend", () => onMove(map));
  await new Promise((resolve) => map.once("load", resolve));
  space();
  return {
    map,
    host,
    overlay: host.querySelector(".lmap-overlay"),
    async setLook(nextBasemap, nextLook) {
      basemapNow = nextBasemap;
      map.setStyle(await styleFor(nextBasemap, nextLook), { diff: false });
      space();
    },
  };
}

function cluster(points, radius, alone) {
  const groups = [];
  for (const p of points) {
    if (alone.has(p.place.id)) {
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
  constructor(lmap, handlers = {}) {
    this.map = lmap.map;
    this.handlers = handlers;
    this.places = [];
    this.cities = [];
    this.cityId = null;
    this.selected = null;
    this.hot = null;
    this.layer = document.createElement("div");
    this.layer.className = "pin-layer";
    this.bubbles = document.createElement("div");
    this.bubbles.className = "city-layer";
    lmap.overlay.append(this.bubbles, this.layer);
    this.groups = [];
    this.lastZoom = -1;
    this.map.on("move", () => this.position());
    this.map.on("moveend", () => this.rebuild());
    this.map.on("resize", () => this.rebuild());
  }
  setPlaces(places) {
    this.places = [...places].sort((a, b) => b.roles - a.roles);
    this.rebuild();
  }
  /** Every city with live roles, as bubbles for the globe. */
  setCities(cities, currentId) {
    this.cities = cities;
    this.cityId = currentId;
    this.bubbles.innerHTML = cities
      .map(
        (c) => `<button type="button" class="city-bubble glass lens ${c.id === currentId ? "is-current" : ""}" data-city="${escapeHtml(c.id)}" tabindex="-1"
          aria-label="${escapeHtml(`${c.label}: ${plural(c.roles ?? 0, "role")} at ${plural(c.companies ?? 0, "company", "companies")}. Go there`)}">
          <span class="cb-dot" aria-hidden="true"></span><strong>${escapeHtml(c.short ?? c.label)}</strong><span>${n(c.roles ?? 0)} roles</span></button>`,
      )
      .join("");
    for (const el of this.bubbles.children) el.addEventListener("click", (e) => (e.stopPropagation(), this.handlers.onCity?.(el.dataset.city)));
    this.position();
  }
  select(id) {
    this.selected = id;
    this.rebuild();
  }
  /** Lift the pin of the company under the reader's pointer in the list. */
  highlight(id) {
    if (this.hot === id) return;
    this.hot = id;
    for (const el of this.layer.children) {
      const g = this.groups[Number(el.dataset.g)];
      el.classList.toggle("is-hot", !!id && !!g?.members.some((m) => m.id === id));
    }
  }
  rebuild() {
    const map = this.map;
    const z = map.getZoom();
    this.lastZoom = z;
    const far = z < CITY_ZOOM;
    this.layer.hidden = far;
    if (far) {
      this.groups = [];
      this.layer.innerHTML = "";
      return this.position();
    }
    const { width, height } = map.getContainer().getBoundingClientRect();
    const pts = [],
      dots = [];
    for (const place of this.places) {
      const p = map.project([place.lng, place.lat]);
      if (p.x < -80 || p.y < -80 || p.x > width + 80 || p.y > height + 80) continue;
      (place.locked && z < 15.5 ? dots : pts).push({ place, x: p.x, y: p.y });
    }
    const radius = z >= 17 ? 0 : z >= 14.5 ? 40 : z >= 13 ? 48 : 54;
    const alone = new Set([this.selected].filter(Boolean));
    const groups = radius ? cluster(pts, radius, alone) : pts.map((p) => ({ x: p.x, y: p.y, members: [p.place] }));
    for (const d of dots) groups.push({ x: d.x, y: d.y, members: [d.place], dot: true });
    const html = [];
    groups.forEach((g, i) => {
      const lead = g.members[0];
      g.lat = g.members.length === 1 ? lead.lat : g.members.reduce((t, m) => t + m.lat, 0) / g.members.length;
      g.lng = g.members.length === 1 ? lead.lng : g.members.reduce((t, m) => t + m.lng, 0) / g.members.length;
      const roles = g.members.reduce((t, m) => t + m.roles, 0);
      const hot = this.hot && g.members.some((m) => m.id === this.hot) ? "is-hot" : "";
      const delay = `style="--i:${Math.min(i, 24)}"`;
      if (g.dot) {
        html.push(`<button type="button" class="pin pin-dot ${hot}" data-g="${i}" aria-label="${escapeHtml(`${lead.name}, locked on Free, ${plural(lead.roles, "role")}. See passes`)}"><i aria-hidden="true"></i></button>`);
      } else if (g.members.length === 1) {
        const m = lead;
        html.push(`<button type="button" class="pin ${m.id === this.selected ? "is-selected" : ""} ${m.locked ? "is-locked" : ""} ${hot}" data-g="${i}" ${delay}
          aria-label="${escapeHtml(`${m.name}, ${plural(m.roles, "role")}`)}">
          ${logoTile(m.company, 40)}
          <b class="pin-count" aria-hidden="true">${m.roles}</b>
          <span class="pin-name">${escapeHtml(m.name)}</span>
        </button>`);
      } else if (g.members.length <= 9 && g.members.some((m) => !m.locked)) {
        const shown = [...g.members].sort((a, b) => Number(a.locked) - Number(b.locked)).slice(0, 4);
        html.push(`<button type="button" class="pin pin-stack ${hot}" data-g="${i}" ${delay} aria-label="${g.members.length} companies with ${plural(roles, "role")}. Zoom in">
          <span class="stack-tiles" aria-hidden="true">${shown.map((m, k) => `<span class="stack-tile" style="--k:${k};--n:${shown.length}">${logoTile(m.company, 30)}</span>`).join("")}</span>
          <span class="pin-name">${g.members.length} companies · ${plural(roles, "role")}</span>
        </button>`);
      } else {
        const open = g.members.filter((m) => !m.locked).slice(0, 3);
        html.push(`<button type="button" class="pin pin-cluster ${hot}" data-g="${i}" ${delay} aria-label="${g.members.length} companies with ${plural(roles, "role")}. Zoom in">
          ${open.length ? `<span class="cluster-logos" aria-hidden="true">${open.map((m) => logoTile(m.company, 18)).join("")}</span>` : ""}
          <strong>${g.members.length}</strong>
          <span class="pin-name">${g.members.length} companies · ${plural(roles, "role")}</span>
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
        else {
          const lngs = g.members.map((m) => m.lng),
            lats = g.members.map((m) => m.lat);
          this.map.fitBounds(
            [
              [Math.min(...lngs), Math.min(...lats)],
              [Math.max(...lngs), Math.max(...lats)],
            ],
            { padding: 80, maxZoom: Math.min(18, map.getZoom() + 2.2), duration: reduced() ? 0 : 700 },
          );
        }
      });
    });
    this.position();
  }
  position() {
    const map = this.map;
    const z = map.getZoom();
    if (Math.abs(z - this.lastZoom) > 0.45 || z >= CITY_ZOOM !== this.lastZoom >= CITY_ZOOM) return this.rebuild();
    const els = this.layer.children;
    for (let i = 0; i < els.length; i++) {
      const g = this.groups[Number(els[i].dataset.g)];
      if (!g) continue;
      const p = map.project([g.lng, g.lat]);
      els[i].style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0)`;
    }
    // City bubbles: from far out only, and only on the side of the globe that faces us.
    const c = map.getCenter();
    const far = z < CITY_ZOOM;
    this.bubbles.hidden = !far;
    if (!far) return;
    // 56 cities in nine countries crowd each other far out: the bigger city keeps its label, a
    // smaller neighbour shrinks to a dot (still a button), and a dot under a label steps away.
    const kept = [];
    const W = 58,
      H = 18; // half the size of a labelled bubble
    const order = [...this.bubbles.children].sort((a, b) => (this.cities.find((x) => x.id === b.dataset.city)?.roles ?? 0) - (this.cities.find((x) => x.id === a.dataset.city)?.roles ?? 0));
    for (const el of order) {
      const city = this.cities.find((x) => x.id === el.dataset.city);
      const facing = city && arc({ lng: c.lng, lat: c.lat }, city) < 75;
      if (!facing) {
        el.hidden = true;
        el.tabIndex = -1;
        continue;
      }
      const p = map.project([city.lng, city.lat]);
      // A label's real half size, measured once (labels differ with the city's name and count).
      if (!el.dataset.hw) {
        el.classList.remove("is-dot");
        el.hidden = false;
        el.dataset.hw = String(Math.ceil(el.offsetWidth / 2) + 4 || W);
        el.dataset.hh = String(Math.ceil(el.offsetHeight / 2) + 2 || H);
      }
      const hw = Number(el.dataset.hw),
        hh = Number(el.dataset.hh);
      // Off the edge of the map: it neither shows nor crowds anyone out.
      const box = map.getContainer();
      if (p.x < -8 || p.y < -8 || p.x > box.clientWidth + 8 || p.y > box.clientHeight + 8) {
        el.hidden = true;
        el.tabIndex = -1;
        continue;
      }
      const hit = (k, w, h) => Math.abs(k.x - p.x) < k.w + w && Math.abs(k.y - p.y) < k.h + h;
      const asLabel = el.classList.contains("is-current") || !kept.some((k) => hit(k, hw, hh));
      const asDot = !asLabel && !kept.some((k) => k.label && hit(k, 4, 4)) && !kept.some((k) => !k.label && hit(k, 5, 5));
      el.hidden = !asLabel && !asDot;
      el.tabIndex = el.hidden ? -1 : 0;
      el.classList.toggle("is-dot", asDot);
      if (el.hidden) continue;
      kept.push({ x: p.x, y: p.y, w: asLabel ? hw : 7, h: asLabel ? hh : 7, label: asLabel });
      el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0)`;
    }
  }
}

/** Fit the camera to where roles are densest (10th to 90th percentile, weighted by roles). */
export function denseBounds(places, spread = 0.1) {
  const weighted = places.flatMap((p) => Array(Math.min(12, Math.max(1, Math.round(Math.sqrt(p.roles))))).fill(p));
  const list = weighted.length ? weighted : places;
  const q = (values, f) => {
    const s = [...values].sort((a, b) => a - b);
    return s[Math.min(s.length - 1, Math.max(0, Math.round(f * (s.length - 1))))];
  };
  const lngs = list.map((p) => p.lng),
    lats = list.map((p) => p.lat);
  return [
    [q(lngs, spread), q(lats, spread)],
    [q(lngs, 1 - spread), q(lats, 1 - spread)],
  ];
}

/** A slow eastward turn of the globe while idle (opening only). Returns stop(). */
export function spin(map, { secondsPerTurn = 90, isPaused = () => false } = {}) {
  if (reduced()) return () => {};
  let frame = 0,
    last = performance.now(),
    stopped = false;
  const step = (t) => {
    if (stopped) return;
    const dt = Math.min(64, t - last);
    last = t;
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
