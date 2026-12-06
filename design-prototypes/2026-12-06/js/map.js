// The light map for "straight to roles" (6 December 2026). Keyless MapLibre on OpenFreeMap
// Positron, recoloured light, flat (no globe opening: the person came for roles). Pins follow the
// product: logo pins for open companies, fanned logo stacks, count circles for crowds, quiet dots
// for companies locked on Free. Pins are DOM buttons, so they stay keyboard reachable.
import { escapeHtml, logoTile, icon, plural } from "./data.js";

const POSITRON = "https://tiles.openfreemap.org/styles/positron";
const P = {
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
    else if (id === "highway_minor" || id === "highway_path" || id.includes("inner")) paint["line-color"] = P.road;
  } else if (layer.type === "symbol") {
    // No shields, no airport icons, no one-way arrows: no arrow-like road furniture.
    if (/shield|airport|oneway|arrow/.test(id)) (layer.layout ??= {}).visibility = "none";
    paint["text-color"] = id.startsWith("water") ? P.waterLabel : /label_(city|country|state|town)/.test(id) ? P.label : P.labelMinor;
    paint["text-halo-color"] = "#ffffff";
    paint["text-halo-width"] = 1.4;
  }
}
let styleCache = null;
async function lightStyle() {
  styleCache ??= fetch(POSITRON)
    .then((r) => r.json())
    .then((style) => {
      for (const layer of style.layers) recolour(layer);
      return style;
    });
  return structuredClone(await styleCache);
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

export async function createMap(host, { center, zoom, onMove } = {}) {
  host.classList.add("lmap");
  host.innerHTML = `
    <div class="lmap-canvas"></div>
    <div class="lmap-overlay"></div>
    <div class="lmap-zoom glass" role="group" aria-label="Zoom">
      <button type="button" class="icon-btn" data-zoom="in" aria-label="Zoom in">${icon.plus(18)}</button>
      <button type="button" class="icon-btn" data-zoom="out" aria-label="Zoom out">${icon.minus(18)}</button>
    </div>
    <p class="lmap-credit" aria-label="Map credits">OpenFreeMap © OpenMapTiles © OpenStreetMap</p>`;
  const map = new maplibregl.Map({
    container: host.querySelector(".lmap-canvas"),
    style: await lightStyle(),
    center,
    zoom,
    minZoom: 9,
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
  if (onMove) map.on("moveend", () => onMove(map));
  await new Promise((resolve) => map.once("load", resolve));
  return { map, host, overlay: host.querySelector(".lmap-overlay") };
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
    this.selected = null;
    this.hot = null;
    this.layer = document.createElement("div");
    this.layer.className = "pin-layer";
    lmap.overlay.append(this.layer);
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
            { padding: 80, maxZoom: Math.min(18, map.getZoom() + 2.2), duration: matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 700 },
          );
        }
      });
    });
    this.position();
  }
  position() {
    const z = this.map.getZoom();
    if (Math.abs(z - this.lastZoom) > 0.45) return this.rebuild();
    const els = this.layer.children;
    for (let i = 0; i < els.length; i++) {
      const g = this.groups[Number(els[i].dataset.g)];
      if (!g) continue;
      const p = this.map.project([g.lng, g.lat]);
      els[i].style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0)`;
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
