// The landing page's and login's map (4 November 2026, from the approved prototype). One MapLibre
// globe on the Daylight style (satellite from space, the light map in the city) with a starfield,
// and DOM pins: open companies as logo pins, stacks and count circles, locked companies as quiet
// dots, a city marker on the globe. Keyless, so it never spends the workspace's Mapbox budget.
import type { Map as EngineMap } from "maplibre-gl";
import { logoSource } from "../../components/BrandMark";
import type { LivePlace } from "../livePlaces";
import { hoursSince } from "../livePlaces";
import { applyDaylight, daylightSky, drawStars, POSITRON_STYLE } from "./daylight";

export const LONDON = { lng: -0.1185, lat: 51.509 };
/** Engine zoom below which the city marker stands in for the pins. */
export const PINS_FROM_ZOOM = 8.6;
const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
export const lockSvg = (s = 16) =>
  `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>`;

/** A logo tile: the company's real icon over its initial; locked companies get a lock. */
export function logoTileHtml(place: Pick<LivePlace, "locked" | "name" | "company"> | null, size = 40) {
  const radius = Math.round(size * 0.28);
  if (!place || place.locked || !place.company)
    return `<span class="dl-logo is-locked" style="width:${size}px;height:${size}px;border-radius:${radius}px" aria-hidden="true">${lockSvg(Math.round(size * 0.42))}</span>`;
  const src = logoSource(place.company.website ?? "", place.company.name);
  return `<span class="dl-logo" style="width:${size}px;height:${size}px;border-radius:${radius}px;font-size:${Math.round(size * 0.4)}px" aria-hidden="true">${esc(place.name[0] ?? "#")}${
    src ? `<img src="${src}" alt="" loading="lazy" decoding="async" onload="if(this.naturalWidth<32)this.remove();else this.parentNode.classList.add('has-img')" onerror="this.remove()">` : ""
  }</span>`;
}

export interface StoryMap {
  map: EngineMap;
  host: HTMLElement;
  overlay: HTMLElement;
  destroy: () => void;
}
export async function createStoryMap(host: HTMLElement, options: { center: [number, number]; zoom: number; interactive?: boolean }): Promise<StoryMap> {
  const [lib] = await Promise.all([import("maplibre-gl"), import("maplibre-gl/dist/maplibre-gl.css")]);
  const gl = ((lib as { default?: unknown }).default ?? lib) as typeof import("maplibre-gl");
  // Each map gets its own layer, removed with it, so a remount never shares an element with a
  // map that is being torn down.
  const root = document.createElement("div");
  root.className = "dl-earth";
  root.innerHTML = `<canvas class="dl-stars" aria-hidden="true"></canvas><div class="dl-engine"></div><div class="dl-overlay"></div>
    <p class="dl-credit"><span class="dl-credit-sat">Imagery © Esri, Maxar, Earthstar Geographics · </span>OpenFreeMap © OpenMapTiles © OpenStreetMap</p>`;
  host.append(root);
  const stars = root.querySelector<HTMLCanvasElement>(".dl-stars")!;
  const sized = () => drawStars(stars);
  const ro = new ResizeObserver(sized);
  ro.observe(stars);
  sized();
  const map = new gl.Map({
    container: root.querySelector<HTMLElement>(".dl-engine")!,
    style: POSITRON_STYLE,
    center: options.center,
    zoom: options.zoom,
    minZoom: 0.6,
    maxZoom: 18.5,
    interactive: options.interactive ?? false,
    attributionControl: false,
    dragRotate: false,
    pitchWithRotate: false,
    keyboard: false,
    maxPitch: 60,
    fadeDuration: 140,
  });
  map.on("style.load", () => {
    applyDaylight(map as never, "maplibre");
    try {
      map.setProjection({ type: "globe" });
      map.setSky(daylightSky as never);
    } catch {
      /* Older engines keep the flat map. */
    }
  });
  const setSpace = () => {
    const z = map.getZoom();
    root.style.setProperty("--space", String(Math.max(0, Math.min(1, (6.2 - z) / 2.4))));
    root.classList.toggle("is-space", z < 6.8);
  };
  map.on("move", setSpace);
  // The globe is a picture with pins on it; it never takes keyboard focus itself.
  map.getCanvas().tabIndex = -1;
  await new Promise<void>((resolve) => map.once("load", () => resolve()));
  setSpace();
  return {
    map,
    host: root,
    overlay: root.querySelector<HTMLElement>(".dl-overlay")!,
    destroy() {
      ro.disconnect();
      map.remove();
      root.remove();
    },
  };
}

/* ---------- Pins ---------- */
export interface CityMark {
  id: string;
  name: string;
  lat: number;
  lng: number;
  roles: number;
}
type Group = { x: number; y: number; lat: number; lng: number; members: LivePlace[]; dot?: boolean };
function cluster(points: { place: LivePlace; x: number; y: number }[], radius: number, alone: Set<string>): Group[] {
  const groups: Group[] = [];
  for (const p of points) {
    if (alone.has(p.place.key)) {
      groups.push({ x: p.x, y: p.y, lat: p.place.lat, lng: p.place.lng, members: [p.place] });
      continue;
    }
    let home: Group | null = null;
    for (const g of groups)
      if (!alone.has(g.members[0]!.key) && Math.abs(g.x - p.x) < radius && Math.abs(g.y - p.y) < radius) {
        home = g;
        break;
      }
    if (home) home.members.push(p.place);
    else groups.push({ x: p.x, y: p.y, lat: p.place.lat, lng: p.place.lng, members: [p.place] });
  }
  for (const g of groups)
    if (g.members.length > 1) {
      g.lat = g.members.reduce((t, m) => t + m.lat, 0) / g.members.length;
      g.lng = g.members.reduce((t, m) => t + m.lng, 0) / g.members.length;
    }
  return groups;
}

export class StoryPins {
  private map: EngineMap;
  private layer: HTMLDivElement;
  private places: LivePlace[] = [];
  private groups: Group[] = [];
  private lastZoom = -1;
  private cityLayer: HTMLDivElement;
  private cities: CityMark[] = [];
  private cityClick: (id: string) => void = () => undefined;
  private citySignature = "";
  private cityGroups: { lat: number; lng: number; el: HTMLButtonElement }[] = [];
  private fromZoom: number;
  selected: string | null = null;
  badges = new Map<string, string>();
  /** Places to light up (the search beat); everything else steps back. */
  highlight: Set<string> | null = null;
  pulse = true;
  constructor(
    private story: StoryMap,
    private handlers: {
      onPlace?: (p: LivePlace) => void;
      /** Keep pins out of the tab order (a story map). */
      focusable?: boolean;
      /** A calm map for storytelling: no stacks or count circles. The busiest open companies get
       *  a logo pin each where there is room; the rest are quiet dots, thinned where they crowd. */
      declutter?: boolean;
      /** Engine zoom from which pins show (below it the city markers stand in). */
      fromZoom?: number;
    } = {},
  ) {
    this.map = story.map;
    this.fromZoom = handlers.fromZoom ?? PINS_FROM_ZOOM;
    this.cityLayer = document.createElement("div");
    this.cityLayer.className = "dl-cities";
    story.overlay.append(this.cityLayer);
    this.layer = document.createElement("div");
    this.layer.className = "dl-pins";
    story.overlay.append(this.layer);
    this.map.on("move", () => this.position());
    this.map.on("moveend", () => this.rebuild());
    this.map.on("resize", () => this.rebuild());
  }
  setPlaces(places: LivePlace[]) {
    this.places = [...places].sort((a, b) => b.roles - a.roles);
    this.rebuild();
  }
  select(key: string | null) {
    if (this.selected === key) return;
    this.selected = key;
    this.rebuild();
  }
  setBadges(entries: [string, string][]) {
    this.badges = new Map(entries);
    this.rebuild();
  }
  setHighlight(keys: string[] | null) {
    this.highlight = keys ? new Set(keys) : null;
    this.rebuild();
  }
  /** One city on the globe (kept for callers with a single city). */
  setCity(city: { lat: number; lng: number; name: string }, label: string, onClick: () => void) {
    const roles = Number(label.replace(/[^0-9]/g, "")) || 0;
    this.setCities([{ id: "city", name: city.name, lat: city.lat, lng: city.lng, roles }], () => onClick());
  }
  /** Every live city on the globe. Cities too close to tell apart at the current zoom share one
   *  marker ("London and Manchester"), and part as the camera comes down. */
  setCities(cities: CityMark[], onClick: (id: string) => void) {
    this.cities = [...cities].sort((a, b) => b.roles - a.roles);
    this.cityClick = onClick;
    this.citySignature = "";
    this.position();
  }
  private placeCities(show: boolean) {
    const map = this.map;
    const c = map.getCenter();
    const r = Math.PI / 180;
    const facing = (p: { lat: number; lng: number }) => {
      const h = Math.sin(((p.lat - c.lat) * r) / 2) ** 2 + Math.cos(c.lat * r) * Math.cos(p.lat * r) * Math.sin(((p.lng - c.lng) * r) / 2) ** 2;
      return (2 * Math.asin(Math.min(1, Math.sqrt(h)))) / r < 78;
    };
    const groups: { members: CityMark[]; x: number; y: number }[] = [];
    if (show)
      for (const city of this.cities) {
        if (!facing(city)) continue;
        const p = map.project([city.lng, city.lat]);
        const home = groups.find((g) => Math.hypot(g.x - p.x, g.y - p.y) < 96);
        if (home) home.members.push(city);
        else groups.push({ members: [city], x: p.x, y: p.y });
      }
    const signature = groups.map((g) => g.members.map((m) => `${m.id}:${m.roles}`).join("+")).join("|");
    if (signature !== this.citySignature) {
      this.citySignature = signature;
      this.cityLayer.replaceChildren();
      this.cityGroups = groups.map((g) => {
        const lead = g.members[0]!;
        const names = g.members.map((m) => m.name);
        const name = names.length <= 2 ? names.join(" and ") : `${names[0]} and ${names.length - 1} more`;
        const roles = g.members.reduce((t, m) => t + m.roles, 0);
        const label = roles ? `${roles.toLocaleString("en-GB")} live roles` : "Live roles";
        const el = document.createElement("button");
        el.type = "button";
        el.className = "dl-city";
        el.innerHTML = `<i class="dl-city-ring" aria-hidden="true"></i><i class="dl-city-dot" aria-hidden="true"></i><span class="dl-city-label"><strong>${esc(name)}</strong><span>${esc(label)}</span></span>`;
        el.setAttribute("aria-label", `${name}, ${label}`);
        if (this.handlers.focusable === false) el.tabIndex = -1;
        el.addEventListener("click", (e) => {
          e.stopPropagation();
          this.cityClick(lead.id);
        });
        this.cityLayer.append(el);
        // The marker sits on the biggest city of its group.
        return { lat: lead.lat, lng: lead.lng, el };
      });
    }
    for (const g of this.cityGroups) {
      const p = map.project([g.lng, g.lat]);
      g.el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0)`;
      // Near the right edge the label sits to the left of its dot, so it is never cut off.
      const w = map.getContainer().clientWidth;
      const right = p.x < w - 250,
        leftSide = p.x > 250;
      g.el.classList.toggle("is-left", !right && leftSide);
      g.el.classList.toggle("is-above", !right && !leftSide);
    }
  }
  point(place: { lat: number; lng: number }) {
    return this.map.project([place.lng, place.lat]);
  }
  rebuild() {
    const map = this.map;
    const z = map.getZoom();
    this.lastZoom = z;
    const { width, height } = map.getContainer().getBoundingClientRect();
    const visible = z >= this.fromZoom;
    this.layer.hidden = !visible;
    if (!visible) {
      this.layer.replaceChildren();
      this.groups = [];
      this.position();
      return;
    }
    const pts: { place: LivePlace; x: number; y: number }[] = [],
      dots: Group[] = [];
    for (const place of this.places) {
      const p = map.project([place.lng, place.lat]);
      if (p.x < -120 || p.y < -120 || p.x > width + 120 || p.y > height + 120) continue;
      if (place.locked && (z < 15.5 || this.handlers.declutter) && !this.badges.has(place.key)) dots.push({ x: p.x, y: p.y, lat: place.lat, lng: place.lng, members: [place], dot: true });
      else pts.push({ place, x: p.x, y: p.y });
    }
    const radius = z >= 17 ? 0 : z >= 14.5 ? 40 : z >= 13 ? 48 : 54;
    const alone = new Set([this.selected, ...this.badges.keys(), ...(this.highlight ?? [])].filter(Boolean) as string[]);
    let groups: Group[];
    if (this.handlers.declutter) {
      // Chosen, badged and matching places first, then the busiest: a pin wherever it has room.
      const single = (p: { place: LivePlace; x: number; y: number }, dot = false): Group => ({ x: p.x, y: p.y, lat: p.place.lat, lng: p.place.lng, members: [p.place], dot });
      const ordered = [...pts].sort((a, b) => Number(alone.has(b.place.key)) - Number(alone.has(a.place.key)));
      const pinned: Group[] = [], quiet: Group[] = [];
      const room = (x: number, y: number, list: Group[], dx: number, dy: number) => list.every((g) => Math.abs(g.x - x) > dx || Math.abs(g.y - y) > dy);
      for (const p of ordered) {
        if (alone.has(p.place.key) || room(p.x, p.y, pinned, 58, 62)) pinned.push(single(p));
        else quiet.push(single(p, true));
      }
      // Quiet dots keep clear of the pins and of each other.
      const kept: Group[] = [];
      for (const d of [...quiet, ...dots]) if (room(d.x, d.y, pinned, 34, 36) && room(d.x, d.y, kept, 16, 16)) kept.push(d);
      groups = [...pinned, ...kept];
    } else {
      groups = radius ? cluster(pts, radius, alone) : pts.map((p) => ({ x: p.x, y: p.y, lat: p.place.lat, lng: p.place.lng, members: [p.place] }));
      groups.push(...dots);
    }
    const html: string[] = [];
    groups.forEach((g, i) => {
      const lead = g.members[0]!;
      const roles = g.members.reduce((t, m) => t + m.roles, 0);
      const fresh = g.members.some((m) => hoursSince(m.newest.posted ?? m.newest.seen) < 72);
      const dim = this.highlight && !g.members.some((m) => this.highlight!.has(m.key)) ? " is-dim" : "";
      const lit = this.highlight && g.members.some((m) => this.highlight!.has(m.key)) ? " is-lit" : "";
      const delay = `style="--i:${Math.min(i, 24)}"${this.handlers.focusable === false ? ' tabindex="-1"' : ""}`;
      if (g.dot) {
        html.push(`<button type="button" class="dl-pin dl-dot${dim}${lit}" data-g="${i}" tabindex="-1" aria-label="${esc(lead.locked ? `${lead.name}, locked on Free, ${lead.roles} roles` : `${lead.name}, ${lead.roles} live roles`)}"><i></i></button>`);
      } else if (g.members.length === 1) {
        const badge = this.badges.get(lead.key);
        html.push(`<button type="button" class="dl-pin${lead.key === this.selected ? " is-selected" : ""}${lead.locked ? " is-locked" : ""}${badge ? " has-badge" : ""}${dim}${lit}" data-g="${i}" ${delay}
          aria-label="${esc(lead.locked ? `${lead.name}, locked on Free, ${lead.roles} roles` : `${lead.name}, ${lead.roles} live roles`)}">
          ${this.pulse && fresh ? '<i class="dl-pulse" aria-hidden="true"></i>' : ""}${logoTileHtml(lead, 40)}<b class="dl-count" aria-hidden="true">${lead.roles}</b>
          ${badge ? `<span class="dl-badge">${esc(badge)}</span>` : `<span class="dl-name">${esc(lead.name)}</span>`}</button>`);
      } else if (g.members.length <= 4 && g.members.some((m) => !m.locked)) {
        const tiles = [...g.members].sort((a, b) => Number(a.locked) - Number(b.locked)).slice(0, 4);
        html.push(`<button type="button" class="dl-pin dl-stack${dim}${lit}" data-g="${i}" ${delay} aria-label="${g.members.length} companies with ${roles} roles">
          ${this.pulse && fresh ? '<i class="dl-pulse" aria-hidden="true"></i>' : ""}<span class="dl-stack-tiles" aria-hidden="true">${tiles
            .map((m, k) => `<span class="dl-stack-tile" style="--k:${k};--n:${tiles.length}">${logoTileHtml(m, 30)}</span>`)
            .join("")}</span><span class="dl-name">${g.members.length} companies · ${roles} roles</span></button>`);
      } else {
        const open = g.members.filter((m) => !m.locked).slice(0, 3);
        html.push(`<button type="button" class="dl-pin dl-cluster${dim}${lit}" data-g="${i}" ${delay} aria-label="${g.members.length} companies with ${roles} roles">
          ${this.pulse && fresh ? '<i class="dl-pulse round" aria-hidden="true"></i>' : ""}${
            open.length ? `<span class="dl-cluster-logos" aria-hidden="true">${open.map((m) => logoTileHtml(m, 18)).join("")}</span>` : ""
          }<strong>${g.members.length}</strong><span class="dl-name">${g.members.length} companies · ${roles} roles</span></button>`);
      }
    });
    this.groups = groups;
    this.layer.innerHTML = html.join("");
    this.layer.querySelectorAll<HTMLButtonElement>("button.dl-pin").forEach((el) => {
      const g = groups[Number(el.dataset.g)]!;
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        if (g.members.length === 1) this.handlers.onPlace?.(g.members[0]!);
      });
    });
    this.position();
  }
  position() {
    const map = this.map;
    const z = map.getZoom();
    if (Math.abs(z - this.lastZoom) > 0.45 && z >= this.fromZoom - 0.5) return this.rebuild();
    const els = this.layer.children;
    for (let i = 0; i < els.length; i++) {
      const el = els[i] as HTMLElement;
      const g = this.groups[Number(el.dataset.g)];
      if (!g) continue;
      const p = map.project([g.lng, g.lat]);
      el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0)`;
    }
    if (this.cities.length) this.placeCities(z < this.fromZoom);
  }
}
