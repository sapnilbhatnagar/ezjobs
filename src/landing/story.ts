// The landing page's map story (reworked 10 November 2026 after user review: "the map traversing
// is a bit off"). One sticky stage holds the opening and the story. The live map shows through a
// window under the headline; scrolling grows the window to fill the stage. From there the story is
// a set of scenes, one per stretch of scroll:
//   1. the globe, with every live city marked,
//   2. a dive to the biggest city, where new roles pop up,
//   3. a search that types itself and lights the companies with a match (live catalogue),
//   4. one company at street level with its newest roles fanned out,
//   5. three example applications on the map,
//   6. a hop to the next live city, when there is one.
// Scroll chooses the scene; the camera then flies there in its own time, so stopping anywhere
// shows a finished picture, never a half-way frame. A new scene interrupts a flight from where the
// camera is. Pins are decluttered (StoryPins `declutter`). Autonomous motion (the swaying globe,
// pop-ups, typing) stops when paused, off screen, in a hidden tab and under reduced motion, where
// the camera jumps straight to each scene.
import { ago } from "../lib/freshness";
import { fitCamera, flightPath, globeZoom, rolesBounds, type Padding } from "../lib/geo/daylight";
import { createStoryMap, logoTileHtml, StoryPins, type StoryMap } from "../lib/geo/storyMap";
import { clamp, easeInOut, lerp, maskSwap, reducedMotion } from "../lib/daylightMotion";
import { hoursSince, loadCompanyRoles, loadMatches, rolePay, roleWorkplace, type LiveCity, type LiveGeo, type LivePlace, type LiveRole } from "../lib/livePlaces";

export interface StoryElements {
  root: HTMLElement;
  story: HTMLElement;
  stage: HTMLElement;
  copy: HTMLElement;
  slot: HTMLElement;
  win: HTMLElement;
  winLine: HTMLElement;
  liveCard: HTMLElement;
  liveList: HTMLElement;
  liveCount: HTMLElement;
  earth: HTMLElement;
  stepN: HTMLElement;
  stepTitle: HTMLElement;
  stepText: HTMLElement;
  hudAlt: HTMLElement;
  hudPos: HTMLElement;
  search: HTMLElement;
  searchText: HTMLElement;
  searchCount: HTMLElement;
  apps: HTMLElement;
  appsList: HTMLElement;
  rail: HTMLButtonElement[];
}
export interface StoryHandle {
  setCity: (city: LiveCity) => void;
  /** Every live city, for the globe's markers. */
  setCities: (cities: LiveGeo[]) => void;
  /** The second city, for the last scene; null when there is only one. */
  setNext: (city: LiveCity | null) => void;
  goTo: (step: number) => void;
  /** The camera now, for a seamless hand-off to the workspace map. */
  camera: () => { center: [number, number]; zoom: number } | null;
  destroy: () => void;
}
interface Cam {
  center: [number, number];
  zoom: number;
  pitch: number;
  bearing: number;
  pad: Padding;
}

const ZERO: Padding = { top: 0, right: 0, bottom: 0, left: 0 };
// The first 60% of a screen of scroll grows the window; each scene then gets an equal stretch.
const EXPAND_SCREENS = 0.6;
/** Pins show from this engine zoom; below it the city markers stand in. */
const PINS_FROM = 10.6;
const STAGES: [string, string][] = [
  ["Top pick", "top"],
  ["Applied", "applied"],
  ["Interview", "interview"],
];
const SEARCHES = ["Product designer", "Data scientist", "Software engineer"];
const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerpPad = (a: Padding, b: Padding, t: number): Padding => ({
  top: lerp(a.top, b.top, t),
  right: lerp(a.right, b.right, t),
  bottom: lerp(a.bottom, b.bottom, t),
  left: lerp(a.left, b.left, t),
});
/** Camera height above the ground, in words, from the engine's zoom (512px tiles). */
export function altitude(zoom: number, lat: number, height: number, pitch = 0) {
  const metresPerPixel = (40075016.686 * Math.cos((lat * Math.PI) / 180)) / (512 * 2 ** zoom);
  const metres = 1.5 * height * metresPerPixel * Math.cos((pitch * Math.PI) / 180);
  if (metres >= 10000) return `${Math.round(metres / 1000).toLocaleString("en-GB")} km`;
  if (metres >= 1000) return `${(metres / 1000).toFixed(1)} km`;
  return `${Math.round(metres / 10) * 10} m`;
}
const coords = (lng: number, lat: number) =>
  `${Math.abs(lat).toFixed(2)}° ${lat >= 0 ? "N" : "S"} · ${Math.abs(lng).toFixed(2)}° ${lng >= 0 ? "E" : "W"}`;
const since = (p: LivePlace) => hoursSince(p.newest.posted ?? p.newest.seen);

export async function startStory(
  el: StoryElements,
  initial: LiveCity,
  opts: { isPaused: () => boolean; onOpenCompany: (place: LivePlace) => void; onStep?: (step: number) => void; signal?: AbortSignal },
): Promise<StoryHandle | null> {
  let city = initial;
  let next: LiveCity | null = null;
  let geos: LiveGeo[] = [];
  const vw = () => innerWidth,
    vh = () => innerHeight;
  const wide = () => innerWidth > 900;
  const still = () => reducedMotion();

  /* ---------- The window under the headline ---------- */
  function layoutStage() {
    const stageH = el.stage.clientHeight || vh();
    const copyBottom = el.copy.offsetTop + el.copy.offsetHeight;
    const small = vw() < 560;
    const top = copyBottom + (small ? 18 : 26);
    const h = Math.max(220, Math.min(520, stageH - top - (small ? 14 : 24)));
    el.slot.style.setProperty("--slot-top", `${top}px`);
    el.slot.style.setProperty("--slot-h", `${h}px`);
    el.liveCard.hidden = !(el.slot.clientWidth >= 760 && h >= 290) || !el.liveList.childElementCount;
  }
  layoutStage();
  void document.fonts?.ready.then(layoutStage);
  addEventListener("resize", layoutStage);
  if (!still()) {
    // The window opens from a hairline into a slit, a circle, then the wide stadium.
    const w = el.slot.clientWidth,
      h = el.slot.clientHeight;
    el.win.animate(
      [
        { width: "2px", height: "0px", offset: 0 },
        { width: "2px", height: `${h}px`, offset: 0.14, easing: "cubic-bezier(.5,0,.3,1)" },
        { width: `${Math.max(24, h * 0.09)}px`, height: `${h}px`, offset: 0.3, easing: "cubic-bezier(.45,0,.3,1)" },
        { width: `${h}px`, height: `${h}px`, offset: 0.58, easing: "cubic-bezier(.4,0,.2,1)" },
        { width: `${w}px`, height: `${h}px`, offset: 1 },
      ],
      { duration: 2100, delay: 450, fill: "backwards" },
    );
    el.winLine.animate(
      [
        { opacity: 1, offset: 0 },
        { opacity: 1, offset: 0.14 },
        { opacity: 0, offset: 0.3 },
      ],
      { duration: 2100, delay: 450, fill: "both" },
    );
  }

  /* ---------- The map ---------- */
  // The globe sways gently around the live cities instead of turning them out of sight.
  let phase = 0;
  const swayLng = () => city.lng - 8 + 20 * Math.sin(phase);
  const GLOBE_LAT = 36;
  const story: StoryMap = await createStoryMap(el.earth, { center: [swayLng(), GLOBE_LAT], zoom: 1.2, interactive: false });
  if (opts.signal?.aborted) {
    removeEventListener("resize", layoutStage);
    story.destroy();
    return null;
  }
  const map = story.map;
  const pins = new StoryPins(story, { onPlace: (p) => !p.locked && opts.onOpenCompany(p), focusable: false, declutter: true, fromZoom: PINS_FROM });

  /* ---------- What the story needs from the cities ---------- */
  let open: LivePlace[] = [];
  let featured: LivePlace | undefined;
  let trackPlaces: LivePlace[] = [];
  let orbitRoles: LiveRole[] | null = null;
  let match: { query: string; label: string; keys: string[]; roles: number; companies: number } | null = null;
  let version = 0;
  type Scene = "globe" | "city" | "search" | "company" | "track" | "next";
  const scenes = (): Scene[] => ["globe", "city", "search", "company", "track", ...(next?.places.length ? (["next"] as Scene[]) : [])];
  const num = (v: number) => v.toLocaleString("en-GB");
  const STEPS = (): Record<Scene, [string, string, string]> => {
    const all = geos.length ? geos : [{ label: city.label, roles: city.roles }];
    const total = all.reduce((t, c) => t + c.roles, 0);
    const where = all.length === 1 ? all[0]!.label : all.length === 2 ? `${all[0]!.label} and ${all[1]!.label}` : `${all.length} cities`;
    return {
      globe: ["World", "Jobs live on a map.", `${num(total)} fresh roles across ${where}, each pinned where the company works.`],
      city: [city.label, "See who is hiring around you.", `${num(city.roles)} roles at ${num(city.companies)} companies in ${city.label}, all posted in the last 21 days.`],
      search: ["Search", "Search the way you talk.", "Type a role. Every company with a match lights up, typos and all."],
      company: ["Company", "Open a company. Apply at the source.", "Its newest roles fan out. Apply opens the employer’s own posting."],
      track: ["Tracker", "Keep every next step.", "Top picks land in your tracker, on the same map. These three are examples."],
      next: [next?.label ?? "Next city", "Then hop to the next city.", next ? `${next.label} is live with ${num(next.roles)} roles at ${num(next.companies)} companies. More cities are on the way.` : ""],
    };
  };

  function target(scene: Scene): Cam {
    const W = vw(),
      H = vh(),
      w = wide();
    const side = { top: 120, bottom: w ? 70 : Math.round(H * 0.36), left: w ? 540 : 24, right: w ? 70 : 24 };
    const flat = (f: { center: [number, number]; zoom: number }): Cam => ({ center: f.center, zoom: f.zoom, pitch: 0, bearing: 0, pad: ZERO });
    if (scene === "globe")
      return {
        center: [swayLng(), GLOBE_LAT],
        zoom: globeZoom(w ? W - 460 : W, w ? H : H * 0.62, w ? 0.4 : 0.42),
        pitch: 0,
        bearing: 0,
        pad: { top: w ? 40 : 70, bottom: w ? 0 : Math.round(H * 0.34), left: w ? 460 : 0, right: 0 },
      };
    if (scene === "city") return flat(fitCamera(rolesBounds(city.places, 0.08), W, H, side, 13.6));
    if (scene === "search") return flat(fitCamera(rolesBounds(city.places, 0.06), W, H, { ...side, top: 190 }, 13.3));
    if (scene === "next" && next) return flat(fitCamera(rolesBounds(next.places, 0.04), W, H, side, 13.4));
    if (scene === "company" && featured)
      return {
        center: [featured.lng, featured.lat],
        zoom: featured.precision === "city" ? 15.2 : 15.8,
        pitch: w ? 48 : 30,
        bearing: -16,
        pad: w
          ? { top: Math.round(H * 0.1), bottom: 0, left: Math.round(W * 0.3), right: 0 }
          : { top: 0, bottom: Math.round(H * 0.5), left: 0, right: 0 },
      };
    if (scene === "track" && trackPlaces.length)
      return flat(
        fitCamera(
          [
            [Math.min(...trackPlaces.map((p) => p.lng)), Math.min(...trackPlaces.map((p) => p.lat))],
            [Math.max(...trackPlaces.map((p) => p.lng)), Math.max(...trackPlaces.map((p) => p.lat))],
          ],
          W,
          H,
          { top: 170, bottom: w ? 150 : Math.round(H * 0.42), left: w ? 560 : 60, right: W > 1100 ? 540 : 60 },
          14.4,
        ),
      );
    return target("city");
  }

  function applyPlaces() {
    pins.setPlaces(next ? [...city.places, ...next.places] : city.places);
    const marks = (geos.length ? geos : [{ id: city.id, label: city.label, lat: city.lat, lng: city.lng, roles: city.roles }]).map((g) => ({ id: g.id, name: g.label, lat: g.lat, lng: g.lng, roles: g.roles }));
    pins.setCities(marks, (id) => goTo(next && id === next.id ? scenes().indexOf("next") : 1));
    const list = scenes();
    el.story.style.setProperty("--scenes", String(list.length));
    el.rail.forEach((b, i) => (b.hidden = i >= list.length));
    if (step >= 0 && step < list.length) {
      const s = STEPS()[list[step]!];
      const line = el.stepText.querySelector(".dl-line");
      if (line) line.textContent = s[2];
    }
    refly();
  }

  function applyCity(nextCity: LiveCity) {
    city = nextCity;
    version++;
    const v = version;
    open = city.places.filter((p) => !p.locked && !p.newest.locked);
    featured =
      open.filter((p) => p.precision !== "city").sort((a, b) => b.roles - a.roles)[0] ?? [...open].sort((a, b) => b.roles - a.roles)[0];
    // Three open companies near the middle of the roles carry the example stages.
    const mid = rolesBounds(city.places, 0.1);
    const midLng = (mid[0][0] + mid[1][0]) / 2,
      midLat = (mid[0][1] + mid[1][1]) / 2;
    const near = (p: LivePlace) => (p.lng - midLng) ** 2 * 0.39 + (p.lat - midLat) ** 2;
    trackPlaces = [];
    for (const p of open.filter((p) => p !== featured).sort((a, b) => near(a) - near(b))) {
      if (trackPlaces.length >= 3) break;
      if (trackPlaces.every((q) => Math.hypot((q.lng - p.lng) * 0.62, q.lat - p.lat) > 0.012)) trackPlaces.push(p);
    }
    el.appsList.innerHTML = trackPlaces
      .map(
        (p, i) =>
          `<li>${logoTileHtml(p, 36)}<div><strong>${esc(p.name)}</strong><span>${esc(p.newest.title)}</span></div><span class="dlx-stage-chip ${STAGES[i]![1]}">${STAGES[i]![0]}</span></li>`,
      )
      .join("");
    // Newest roles open on Free, for the card in the window.
    const newest = [...open].sort((a, b) => since(a) - since(b)).slice(0, 3);
    el.liveList.innerHTML = newest
      .map(
        (p) =>
          `<li>${logoTileHtml(p, 32)}<div><strong>${esc(p.newest.title)}</strong><span>${esc(p.name)}${
            ago(p.newest.posted ?? p.newest.seen) ? ` · ${esc(ago(p.newest.posted ?? p.newest.seen))}` : ""
          }</span></div></li>`,
      )
      .join("");
    el.liveCount.textContent = city.postedToday ? `${num(city.postedToday)} today` : "";
    layoutStage();
    applyPlaces();
    orbitRoles = null;
    if (featured && city.live) {
      const id = featured.id;
      loadCompanyRoles(id, undefined, city.id)
        .then((roles) => {
          if (v === version) orbitRoles = roles.sort((a, b) => Number(a.locked) - Number(b.locked)).slice(0, 4);
        })
        .catch(() => (orbitRoles = []));
    }
    match = null;
    if (city.live)
      (async () => {
        for (const q of SEARCHES) {
          const found = await loadMatches(q, undefined, city.id).catch(() => null);
          if (v !== version) return;
          if (found && found.keys.length >= 5) {
            match = found;
            return;
          }
        }
      })();
  }

  /* ---------- Steps ---------- */
  let step = -1;
  let typed = 0;
  let typedAt = 0;
  const masks = [el.stepN, el.stepTitle, el.stepText];
  function setStep(nextStep: number) {
    if (nextStep === step) return;
    const list = scenes();
    const dir = nextStep > step ? 1 : -1;
    const first = step === -1;
    step = nextStep;
    const scene = list[nextStep]!;
    const s = STEPS()[scene];
    const html = [`<span class="dl-label">${String(nextStep + 1).padStart(2, "0")} / ${String(list.length).padStart(2, "0")} · ${esc(s[0])}</span>`, esc(s[1]), esc(s[2])];
    masks.forEach((m, i) => (first ? (m.innerHTML = `<span class="dl-line">${html[i]}</span>`) : maskSwap(m, html[i]!, dir)));
    el.rail.forEach((b, i) => b.setAttribute("aria-current", i === nextStep ? "step" : "false"));
    el.root.dataset.step = String(nextStep);
    el.root.dataset.scene = scene;
    pins.select(scene === "company" && featured ? featured.key : null);
    pins.setBadges(scene === "track" ? trackPlaces.map((p, i) => [p.key, STAGES[i]![0]]) : []);
    el.earth.classList.toggle("is-tracking", scene === "track");
    el.apps.hidden = scene !== "track" || !trackPlaces.length;
    el.search.hidden = scene !== "search";
    if (scene === "search") {
      typed = 0;
      typedAt = performance.now();
      el.searchText.textContent = "";
      el.searchCount.textContent = "";
      delete el.search.dataset.done;
    } else pins.setHighlight(null);
    if (scene !== "company") hideOrbit();
    if (scene !== "city") clearPops();
    opts.onStep?.(nextStep);
  }
  const expandPx = () => EXPAND_SCREENS * vh();
  function goTo(i: number) {
    const n = scenes().length;
    const range = el.story.offsetHeight - vh() - expandPx();
    scrollTo({ top: el.story.offsetTop + expandPx() + ((Math.max(0, Math.min(n - 1, i)) + 0.5) / n) * range, behavior: still() ? "auto" : "smooth" });
  }
  el.rail.forEach((b, i) => b.addEventListener("click", () => goTo(i)));

  /* ---------- Search: the query types itself, then its matches light up ---------- */
  function tickSearch(now: number) {
    if (scenes()[step] !== "search" || flight) return;
    const query = match?.query ?? SEARCHES[0]!;
    const full = still() || opts.isPaused();
    const want = full ? query.length : Math.min(query.length, Math.floor((now - typedAt - 250) / 55));
    if (want > typed) {
      typed = want;
      el.searchText.textContent = query.slice(0, Math.max(0, typed));
    }
    if (typed >= query.length && match && !pins.highlight) {
      pins.setHighlight(match.keys);
      el.searchCount.textContent = `${num(match.roles)} ${match.roles === 1 ? "role" : "roles"} at ${num(match.companies)} ${match.companies === 1 ? "company" : "companies"}`;
      el.search.dataset.done = "";
    }
  }

  /* ---------- City: new roles pop up over their pins ---------- */
  type Pop = { node: HTMLElement; place: LivePlace; until: number };
  let pops: Pop[] = [];
  let lastPop = 0;
  const popped = new Set<string>();
  function clearPops() {
    pops.forEach((p) => p.node.remove());
    pops = [];
  }
  function tickPops(now: number) {
    pops = pops.filter((p) => {
      if (now < p.until) return true;
      p.node.remove();
      return false;
    });
    if (scenes()[step] !== "city" || flight || opts.isPaused() || still() || document.hidden) return;
    if (now - lastPop < 1700 || pops.length >= 2) return;
    const { width, height } = el.earth.getBoundingClientRect();
    const left = wide() ? 540 : 20;
    const candidates = open
      .filter((p) => !popped.has(p.key))
      .map((p) => ({ p, pt: map.project([p.lng, p.lat]) }))
      .filter(({ pt }) => pt.x > left + 130 && pt.x < width - 150 && pt.y > 190 && pt.y < height - (wide() ? 60 : height * 0.4))
      .filter(({ pt }) => pops.every((q) => Math.hypot(map.project([q.place.lng, q.place.lat]).x - pt.x, map.project([q.place.lng, q.place.lat]).y - pt.y) > 300))
      .sort((a, b) => since(a.p) - since(b.p))
      .slice(0, 12);
    if (!candidates.length) {
      popped.clear();
      return;
    }
    const { p } = candidates[Math.floor(Math.random() * Math.min(5, candidates.length))]!;
    popped.add(p.key);
    lastPop = now;
    const node = document.createElement("div");
    node.className = "dl-pop";
    node.setAttribute("aria-hidden", "true");
    const when = ago(p.newest.posted ?? p.newest.seen);
    const fresh = since(p) < 24;
    node.innerHTML = `${logoTileHtml(p, 36)}<div>${fresh ? '<span class="dl-new">New today</span>' : ""}<strong>${esc(p.newest.title)}</strong><span>${esc(p.name)}${
      when ? ` · ${esc(when)}` : ""
    }</span></div>`;
    story.overlay.append(node);
    pops.push({ node, place: p, until: now + 3400 });
  }

  /* ---------- Company: its newest roles fan out beside the pin (beneath it on phones) ---------- */
  let orbit: HTMLElement | null = null;
  function showOrbit() {
    if (orbit || !featured || !orbitRoles?.length) return;
    const w = wide();
    const roles = orbitRoles.slice(0, w ? 4 : 2);
    const ROW = 68;
    orbit = document.createElement("div");
    orbit.className = "dl-orbit";
    orbit.style.setProperty("--w", w ? "260px" : "min(280px, 78vw)");
    const card = (r: LiveRole, i: number, left: string, y: number, fx: string) => {
      const line = [r.team, rolePay(r) ?? roleWorkplace(r), ago(r.posted ?? r.seen)].filter(Boolean).join(" · ");
      return `<a class="dl-card" href="/map?company=${encodeURIComponent(featured!.id)}" tabindex="-1" style="left:${left};top:${y}px;--i:${i};--fx:${fx};--fy:${-y}px">
            <strong class="${r.locked ? "dl-blurred" : ""}">${esc(r.locked ? "Role open with a pass" : r.title)}</strong><span>${esc(line)}</span></a>`;
    };
    orbit.innerHTML = w
      ? `<svg width="1" height="1" aria-hidden="true">${roles
          .map((_, i) => {
            const y = (i - (roles.length - 1) / 2) * ROW;
            return `<path d="M0 0 C 34 0, 28 ${y}, 62 ${y}"/>`;
          })
          .join("")}</svg>` + roles.map((r, i) => card(r, i, "62px", (i - (roles.length - 1) / 2) * ROW, "-190px")).join("")
      : roles.map((r, i) => card(r, i, "calc(min(280px, 78vw) / -2)", 84 + i * ROW, "0px")).join("");
    orbit.addEventListener("click", (e) => {
      if ((e.target as HTMLElement).closest("a")) {
        e.preventDefault();
        opts.onOpenCompany(featured!);
      }
    });
    story.overlay.append(orbit);
  }
  function hideOrbit() {
    orbit?.remove();
    orbit = null;
  }

  /* ---------- The camera: scroll picks the scene, the camera flies there in its own time ---------- */
  let cam: Cam | null = null;
  let camScene: Scene | null = null;
  let flight: { from: Cam; to: Cam; path: (k: number) => { center: [number, number]; zoom: number }; start: number; dur: number; swoop: boolean } | null = null;
  function flyTo(scene: Scene, now: number) {
    const to = target(scene);
    const prev = camScene;
    camScene = scene;
    if (!cam || still()) {
      cam = to;
      flight = null;
      return;
    }
    const from = cam;
    const dz = Math.abs(to.zoom - from.zoom);
    const far = Math.hypot(to.center[0] - from.center[0], to.center[1] - from.center[1]) > 0.5;
    const dur = scene === "next" || prev === "next" ? 3000 : dz > 6 ? 2800 : dz > 1.5 ? 1900 : far ? 2200 : 1000;
    flight = { from, to, path: flightPath(from, to, { width: vw(), height: vh() }), start: now, dur, swoop: from.zoom < 5 && to.zoom > 10 };
  }
  /** After data or the viewport changes: fly again to the scene the camera is in. */
  function refly() {
    if (camScene && camScene !== "globe") flyTo(scenes().includes(camScene) ? camScene : "city", performance.now());
  }
  function globeIn(R: { left: number; top: number; width: number; height: number }): Cam {
    const cap = (v: number, room: number) => Math.min(Math.max(0, v), Math.max(0, room));
    const cx = R.left + R.width / 2 - vw() / 2,
      cy = R.top + R.height / 2 - vh() / 2;
    const fullH = el.slot.clientHeight || 340;
    return {
      center: [swayLng(), GLOBE_LAT],
      zoom: Math.max(0.6, globeZoom(Math.max(R.width, fullH), Math.max(R.height, fullH * 0.7), 0.42)),
      pitch: 0,
      bearing: 0,
      pad: { top: cap(2 * cy, vh() - 80), bottom: cap(-2 * cy, vh() - 80), left: cap(2 * cx, vw() - 80), right: cap(-2 * cx, vw() - 80) },
    };
  }

  applyCity(initial);
  addEventListener("resize", refly);
  const onFocus = () => {
    if (scrollY > 4) scrollTo({ top: 0, behavior: still() ? "auto" : "smooth" });
  };
  el.copy.addEventListener("focusin", onFocus);

  let last = performance.now();
  let lastCam = "";
  let frame = 0;
  function tick(now: number) {
    frame = requestAnimationFrame(tick);
    const dt = Math.min(64, now - last);
    last = now;
    const st = el.story.getBoundingClientRect();
    const S = el.stage.getBoundingClientRect();
    const scrolled = Math.max(0, -st.top);
    const e = clamp(scrolled / expandPx());
    const list = scenes();
    const q = clamp((scrolled - expandPx()) / Math.max(1, st.height - vh() - expandPx()));
    const index = Math.min(list.length - 1, Math.floor(q * list.length));
    const ee = easeInOut(e);

    // The opening steps aside as the window grows.
    el.copy.style.transform = `translate3d(0, ${(-ee * 80).toFixed(1)}px, 0)`;
    el.copy.style.opacity = String(clamp(1 - e * 1.8));
    const gone = e > 0.55;
    if (gone !== el.copy.hasAttribute("data-gone")) {
      el.copy.toggleAttribute("data-gone", gone);
      el.copy.toggleAttribute("inert", gone);
    }
    el.slot.style.opacity = String(clamp(1 - e * 2.4));
    el.slot.style.visibility = e > 0.45 ? "hidden" : "visible";

    // The window: from the slot to the whole stage, and never outside the stage.
    const w0 = el.win.getBoundingClientRect();
    const R = {
      left: lerp(w0.left, S.left, ee),
      top: lerp(w0.top, S.top, ee),
      width: lerp(w0.width, S.width, ee),
      height: lerp(w0.height, S.height, ee),
    };
    const radius = lerp(Math.min(w0.width, w0.height) / 2, 0, ee);
    const top = Math.max(R.top, S.top, 0),
      bottom = Math.min(R.top + R.height, S.bottom),
      left = Math.max(R.left, 0),
      right = Math.min(R.left + R.width, vw());
    const visible = bottom > 1 && S.bottom > 1;
    el.earth.style.visibility = visible ? "visible" : "hidden";
    if (visible)
      el.earth.style.clipPath = `inset(${top.toFixed(1)}px ${(vw() - right).toFixed(1)}px ${(vh() - bottom).toFixed(1)}px ${left.toFixed(1)}px round ${radius.toFixed(1)}px)`;
    el.root.classList.toggle("in-story", e >= 1 && S.bottom > vh() * 0.55);
    if (!visible) return;

    const moving = !opts.isPaused() && !document.hidden && !still();
    if (e < 1) {
      // The window is still growing: the globe sways in it, driven by the window itself.
      if (moving) phase += (2 * Math.PI * dt) / 46000;
      cam = globeIn(R);
      camScene = null;
      flight = null;
    } else {
      const scene = list[index]!;
      if (scene !== camScene) flyTo(scene, now);
      if (flight) {
        const t = clamp((now - flight.start) / flight.dur);
        const k = easeInOut(t);
        const pos = flight.path(k);
        const swoop = flight.swoop ? Math.sin(Math.PI * k) : 0;
        cam = {
          center: pos.center,
          zoom: pos.zoom,
          pitch: lerp(flight.from.pitch, flight.to.pitch, k) + 26 * swoop * smooth(0.15, 0.45, k),
          bearing: lerp(flight.from.bearing, flight.to.bearing, k) - 12 * swoop,
          pad: lerpPad(flight.from.pad, flight.to.pad, k),
        };
        if (t >= 1) {
          cam = flight.to;
          flight = null;
        }
      } else if (scene === "globe") {
        if (moving) phase += (2 * Math.PI * dt) / 46000;
        cam = target("globe");
      }
    }
    if (cam) {
      const vals = [cam.center[0], cam.center[1], cam.zoom, cam.pitch, cam.bearing, cam.pad.top, cam.pad.left, cam.pad.bottom, cam.pad.right];
      if (vals.every(Number.isFinite)) {
        const key = vals.map((v) => v.toFixed(4)).join("|");
        if (key !== lastCam) {
          lastCam = key;
          map.jumpTo({ center: cam.center, zoom: cam.zoom, pitch: cam.pitch, bearing: cam.bearing, padding: cam.pad });
        }
      }
    }
    const z = map.getZoom();
    el.root.classList.toggle("is-space", z < 6.8);
    const c = map.getCenter();
    el.hudAlt.textContent = altitude(z, c.lat, vh(), map.getPitch());
    el.hudPos.textContent = coords(c.lng, c.lat);
    setStep(index);
    tickSearch(now);
    tickPops(now);
    for (const pop of pops) {
      const pt = map.project([pop.place.lng, pop.place.lat]);
      pop.node.style.transform = `translate3d(${pt.x.toFixed(1)}px, ${pt.y.toFixed(1)}px, 0)`;
    }
    if (list[step] === "company" && !orbit && !flight && e >= 1) showOrbit();
    if (orbit && featured) {
      const pt = map.project([featured.lng, featured.lat]);
      orbit.style.transform = `translate3d(${pt.x.toFixed(1)}px, ${pt.y.toFixed(1)}px, 0)`;
    }
  }
  frame = requestAnimationFrame(tick);

  return {
    setCity: (c) => applyCity(c),
    setCities: (list) => {
      geos = list;
      applyPlaces();
    },
    setNext: (c) => {
      next = c && c.places.length && c.id !== city.id ? c : null;
      applyPlaces();
    },
    goTo,
    camera: () => {
      const c = map.getCenter();
      return { center: [c.lng, c.lat], zoom: map.getZoom() };
    },
    destroy() {
      cancelAnimationFrame(frame);
      removeEventListener("resize", layoutStage);
      removeEventListener("resize", refly);
      el.copy.removeEventListener("focusin", onFocus);
      clearPops();
      hideOrbit();
      story.destroy();
    },
  };
}
