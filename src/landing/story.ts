// The landing page's map story (4 November 2026, from the approved Daylight prototype, improved).
// One sticky stage holds the opening and the story. The live map shows through a window under the
// headline; scrolling grows the window to fill the stage, then the camera:
//   1. turns the globe (satellite, atmosphere, stars),
//   2. dives to London along a real flight path (it travels high, then comes down) with a
//      gentle swoop of tilt, the light map taking over from the imagery on the way down,
//   3. holds over the roles while new ones pop up,
//   4. types a search and lights up the companies that match, from the live catalogue,
//   5. flies down to one company at street level and fans out its newest roles,
//   6. pulls back to three example applications on the map.
// The clip never leaves the stage, so the map cannot show anywhere else on the page. Autonomous
// motion (the turning globe, pop-ups, typing) stops when paused, off screen, in a hidden tab and
// under reduced motion, where each step shows its end state.
import { ago } from "../lib/freshness";
import { fitCamera, flightPath, globeZoom, rolesBounds, type Padding } from "../lib/geo/daylight";
import { createStoryMap, LONDON, logoTileHtml, PINS_FROM_ZOOM, StoryPins, type StoryMap } from "../lib/geo/storyMap";
import { clamp, easeInOut, lerp, maskSwap, reducedMotion } from "../lib/daylightMotion";
import { hoursSince, loadCompanyRoles, loadMatches, rolePay, roleWorkplace, type LiveCity, type LivePlace, type LiveRole } from "../lib/livePlaces";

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
// The first 7% of the story grows the window; the rest is the camera's story in q (0 to 1).
const EXPAND = 0.07;
const Q = { globe: 0.08, dive: 0.34, city: 0.5, search: 0.64, fly: 0.75, company: 0.85 };
const stepOf = (q: number) => (q < 0.2 ? 0 : q < 0.5 ? 1 : q < 0.65 ? 2 : q < 0.86 ? 3 : 4);
const STEP_AT = [0.03, 0.42, 0.57, 0.8, 0.95];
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
const blend = (a: Cam, b: Cam, t: number): Cam => {
  const s = easeInOut(t);
  return {
    center: [lerp(a.center[0], b.center[0], s), lerp(a.center[1], b.center[1], s)],
    zoom: lerp(a.zoom, b.zoom, s),
    pitch: lerp(a.pitch, b.pitch, s),
    bearing: lerp(a.bearing, b.bearing, s),
    pad: lerpPad(a.pad, b.pad, s),
  };
};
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
  const vw = () => innerWidth,
    vh = () => innerHeight;
  const wide = () => innerWidth > 900;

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
  if (!reducedMotion()) {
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
  let spinLng = LONDON.lng - 28;
  const story: StoryMap = await createStoryMap(el.earth, { center: [spinLng, 27], zoom: 1.2, interactive: false });
  if (opts.signal?.aborted) {
    removeEventListener("resize", layoutStage);
    story.destroy();
    return null;
  }
  const map = story.map;
  const pins = new StoryPins(story, { onPlace: (p) => !p.locked && opts.onOpenCompany(p), focusable: false });

  /* ---------- What the story needs from the city ---------- */
  let open: LivePlace[] = [];
  let featured: LivePlace | undefined;
  let trackPlaces: LivePlace[] = [];
  let orbitRoles: LiveRole[] | null = null;
  let match: { query: string; label: string; keys: string[]; roles: number; companies: number } | null = null;
  let K: Record<"globe" | "city" | "search" | "company" | "track", Cam>;
  let version = 0;
  const STEPS = () => [
    { n: "01 / 05 · Globe", title: "Start with the world.", text: "Every company hiring, plotted where it works." },
    { n: "02 / 05 · London", title: "Land on London.", text: `${city.roles.toLocaleString("en-GB")} roles from the last 21 days, close enough to read.` },
    { n: "03 / 05 · Search", title: "Search like you talk.", text: "Companies with a matching role light up. Typos and all." },
    { n: "04 / 05 · Company", title: "Open a company.", text: "Its newest roles fan out, one tap from applying." },
    { n: "05 / 05 · Tracker", title: "Keep every next step.", text: "Top picks land in your tracker, on your map. These stages are examples." },
  ];

  function keyframes(): typeof K {
    const W = vw(),
      H = vh(),
      w = wide();
    const places = city.places;
    const cityFit = fitCamera(rolesBounds(places, 0.1), W, H, { top: 130, bottom: w ? 120 : 270, left: w ? 520 : 24, right: w ? 120 : 24 }, 13.4);
    const searchFit = fitCamera(rolesBounds(places, 0.07), W, H, { top: 190, bottom: w ? 110 : 270, left: w ? 520 : 24, right: w ? 110 : 24 }, 13.1);
    const company: Cam = featured
      ? {
          center: [featured.lng, featured.lat],
          zoom: featured.precision === "city" ? 15.2 : 15.8,
          pitch: 52,
          bearing: -18,
          pad: { top: Math.round(H * 0.14), bottom: w ? 0 : Math.round(H * 0.32), left: w ? Math.round(W * 0.27) : 0, right: 0 },
        }
      : { center: cityFit.center, zoom: cityFit.zoom, pitch: 0, bearing: 0, pad: ZERO };
    let track: Cam = { ...company };
    if (trackPlaces.length) {
      const fit = fitCamera(
        [
          [Math.min(...trackPlaces.map((p) => p.lng)), Math.min(...trackPlaces.map((p) => p.lat))],
          [Math.max(...trackPlaces.map((p) => p.lng)), Math.max(...trackPlaces.map((p) => p.lat))],
        ],
        W,
        H,
        { top: 170, bottom: w ? 170 : 290, left: w ? 500 : 40, right: W > 1100 ? 470 : 40 },
        14.4,
      );
      track = { center: fit.center, zoom: fit.zoom, pitch: 32, bearing: -8, pad: ZERO };
    }
    return {
      globe: { center: [spinLng, 27], zoom: globeZoom(W, H, w ? 0.42 : 0.36), pitch: 0, bearing: 0, pad: ZERO },
      city: { center: cityFit.center, zoom: cityFit.zoom, pitch: 0, bearing: 0, pad: ZERO },
      search: { center: searchFit.center, zoom: searchFit.zoom, pitch: 0, bearing: 0, pad: ZERO },
      company,
      track,
    };
  }

  function applyCity(next: LiveCity) {
    city = next;
    version++;
    const v = version;
    pins.setPlaces(city.places);
    pins.setCity({ ...LONDON, name: "London" }, `${city.roles.toLocaleString("en-GB")} live roles`, () => goTo(1));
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
      if (trackPlaces.every((q) => Math.hypot((q.lng - p.lng) * 0.62, q.lat - p.lat) > 0.01)) trackPlaces.push(p);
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
    el.liveCount.textContent = city.postedToday ? `${city.postedToday.toLocaleString("en-GB")} today` : "";
    layoutStage();
    K = keyframes();
    flights.clear();
    if (step >= 0) {
      el.stepText.querySelector(".dl-line")!.textContent = STEPS()[step]!.text;
    }
    orbitRoles = null;
    if (featured && city.live) {
      const id = featured.id;
      loadCompanyRoles(id)
        .then((roles) => {
          if (v === version) orbitRoles = roles.sort((a, b) => Number(a.locked) - Number(b.locked)).slice(0, 4);
        })
        .catch(() => (orbitRoles = []));
    }
    match = null;
    if (city.live)
      (async () => {
        for (const q of SEARCHES) {
          const found = await loadMatches(q).catch(() => null);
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
  function setStep(next: number) {
    if (next === step) return;
    const dir = next > step ? 1 : -1;
    const first = step === -1;
    step = next;
    const s = STEPS()[next]!;
    const html = [`<span class="dl-label">${esc(s.n)}</span>`, esc(s.title), esc(s.text)];
    masks.forEach((m, i) => (first ? (m.innerHTML = `<span class="dl-line">${html[i]}</span>`) : maskSwap(m, html[i]!, dir)));
    el.rail.forEach((b, i) => b.setAttribute("aria-current", i === next ? "step" : "false"));
    el.root.dataset.step = String(next);
    pins.select(next === 3 && featured ? featured.key : null);
    pins.setBadges(next === 4 ? trackPlaces.map((p, i) => [p.key, STAGES[i]![0]]) : []);
    el.earth.classList.toggle("is-tracking", next === 4);
    el.apps.hidden = next !== 4 || !trackPlaces.length;
    el.search.hidden = next !== 2;
    if (next === 2) {
      typed = 0;
      typedAt = performance.now();
      el.searchText.textContent = "";
      el.searchCount.textContent = "";
    } else pins.setHighlight(null);
    if (next === 3) showOrbit();
    else hideOrbit();
    if (next !== 1) clearPops();
    opts.onStep?.(next);
  }
  function goTo(i: number) {
    const p = EXPAND + STEP_AT[i]! * (1 - EXPAND);
    scrollTo({ top: el.story.offsetTop + p * (el.story.offsetHeight - vh()), behavior: reducedMotion() ? "auto" : "smooth" });
  }
  el.rail.forEach((b, i) => b.addEventListener("click", () => goTo(i)));

  /* ---------- Search: the query types itself, then its matches light up ---------- */
  function tickSearch(now: number) {
    if (step !== 2) return;
    const query = match?.query ?? SEARCHES[0]!;
    const full = reducedMotion() || opts.isPaused();
    const want = full ? query.length : Math.min(query.length, Math.floor((now - typedAt - 250) / 55));
    if (want > typed) {
      typed = want;
      el.searchText.textContent = query.slice(0, Math.max(0, typed));
    }
    if (typed >= query.length && match && !pins.highlight) {
      pins.setHighlight(match.keys);
      el.searchCount.textContent = `${match.roles.toLocaleString("en-GB")} ${match.roles === 1 ? "role" : "roles"} at ${match.companies.toLocaleString("en-GB")} ${
        match.companies === 1 ? "company" : "companies"
      }`;
      el.search.dataset.done = "";
    } else if (typed < query.length) delete el.search.dataset.done;
  }

  /* ---------- London: new roles pop up over their pins ---------- */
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
    if (step !== 1 || opts.isPaused() || reducedMotion() || document.hidden || map.getZoom() < PINS_FROM_ZOOM + 2) return;
    if (now - lastPop < 1500 || pops.length >= 2) return;
    const { width, height } = el.earth.getBoundingClientRect();
    const left = wide() ? 520 : 20;
    const candidates = open
      .filter((p) => !popped.has(p.key))
      .map((p) => ({ p, pt: map.project([p.lng, p.lat]) }))
      .filter(({ pt }) => pt.x > left + 130 && pt.x < width - 140 && pt.y > 190 && pt.y < height - 60)
      .filter(({ pt }) => pops.every((q) => Math.hypot(map.project([q.place.lng, q.place.lat]).x - pt.x, map.project([q.place.lng, q.place.lat]).y - pt.y) > 280))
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
    pops.push({ node, place: p, until: now + 3200 });
  }

  /* ---------- Company: its newest roles fan out beside the pin ---------- */
  let orbit: HTMLElement | null = null;
  function showOrbit() {
    if (orbit || !featured || !orbitRoles?.length || !wide()) return;
    const roles = orbitRoles;
    const ROW = 68;
    orbit = document.createElement("div");
    orbit.className = "dl-orbit";
    orbit.style.setProperty("--w", "260px");
    orbit.innerHTML =
      `<svg width="1" height="1" aria-hidden="true">${roles
        .map((_, i) => {
          const y = (i - (roles.length - 1) / 2) * ROW;
          return `<path d="M0 0 C 34 0, 28 ${y}, 62 ${y}"/>`;
        })
        .join("")}</svg>` +
      roles
        .map((r, i) => {
          const y = (i - (roles.length - 1) / 2) * ROW;
          const line = [r.team, rolePay(r) ?? roleWorkplace(r), ago(r.posted ?? r.seen)].filter(Boolean).join(" · ");
          return `<a class="dl-card" href="/map?company=${encodeURIComponent(featured!.id)}" tabindex="-1" style="left:62px;top:${y}px;--i:${i};--fx:-190px;--fy:${-y}px">
            <strong class="${r.locked ? "dl-blurred" : ""}">${esc(r.locked ? "Role open with a pass" : r.title)}</strong><span>${esc(line)}</span></a>`;
        })
        .join("");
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

  /* ---------- The camera ---------- */
  const flights = new Map<string, (k: number) => { center: [number, number]; zoom: number }>();
  const fly = (key: string, a: Cam, b: Cam) => {
    let f = flights.get(key);
    if (!f) {
      f = flightPath(a, b, { width: vw(), height: vh() });
      flights.set(key, f);
    }
    return f;
  };
  function globeIn(R: { left: number; top: number; width: number; height: number }): Cam {
    const cap = (v: number, room: number) => Math.min(Math.max(0, v), Math.max(0, room));
    const cx = R.left + R.width / 2 - vw() / 2,
      cy = R.top + R.height / 2 - vh() / 2;
    const fullH = el.slot.clientHeight || 340;
    return {
      center: [spinLng, 27],
      zoom: Math.max(0.6, globeZoom(Math.max(R.width, fullH), Math.max(R.height, fullH * 0.7), 0.42)),
      pitch: 0,
      bearing: 0,
      pad: { top: cap(2 * cy, vh() - 80), bottom: cap(-2 * cy, vh() - 80), left: cap(2 * cx, vw() - 80), right: cap(-2 * cx, vw() - 80) },
    };
  }
  function cameraAt(q: number, R: { left: number; top: number; width: number; height: number }, e: number): Cam {
    if (e < 1) return globeIn(R);
    const g: Cam = { ...K.globe, center: [spinLng, 27] };
    if (q <= Q.globe) return g;
    if (q < Q.dive) {
      // The dive: a flight path that keeps the city in sight, with a swoop of tilt on the way down.
      const t = easeInOut(clamp((q - Q.globe) / (Q.dive - Q.globe)));
      const path = fly(`dive:${spinLng.toFixed(3)}`, g, K.city)(t);
      const swoop = Math.sin(Math.PI * t);
      return { center: path.center, zoom: path.zoom, pitch: 30 * swoop * smooth(0.12, 0.4, t), bearing: -14 * swoop, pad: ZERO };
    }
    if (q < Q.city) return blend(K.city, { ...K.city, bearing: -4 }, (q - Q.dive) / (Q.city - Q.dive));
    if (q < Q.search) return blend({ ...K.city, bearing: -4 }, K.search, clamp((q - Q.city) / 0.05));
    if (q < Q.fly) {
      const t = easeInOut(clamp((q - Q.search) / (Q.fly - Q.search)));
      const path = fly("company", K.search, K.company)(t);
      return {
        center: path.center,
        zoom: path.zoom,
        pitch: lerp(K.search.pitch, K.company.pitch, smooth(0.25, 1, t)),
        bearing: lerp(K.search.bearing, K.company.bearing, t),
        pad: lerpPad(K.search.pad, K.company.pad, t),
      };
    }
    if (q < Q.company) return K.company;
    return blend(K.company, K.track, clamp((q - Q.company) / 0.1));
  }
  const reducedCam = () => [null, K.city, K.search, K.company, K.track][step] ?? null;

  applyCity(initial);
  const onResize = () => {
    K = keyframes();
    flights.clear();
  };
  addEventListener("resize", onResize);
  const onFocus = () => {
    if (scrollY > 4) scrollTo({ top: 0, behavior: reducedMotion() ? "auto" : "smooth" });
  };
  el.copy.addEventListener("focusin", onFocus);

  let last = performance.now();
  let lastCam = "";
  let progress: number | null = null;
  let frame = 0;
  function tick(now: number) {
    frame = requestAnimationFrame(tick);
    const dt = Math.min(64, now - last);
    last = now;
    const st = el.story.getBoundingClientRect();
    const S = el.stage.getBoundingClientRect();
    const raw = clamp(-st.top / Math.max(1, st.height - vh()));
    progress = progress === null || reducedMotion() ? raw : progress + (raw - progress) * (1 - Math.exp(-dt / 90));
    if (Math.abs(raw - progress) < 0.0004) progress = raw;
    const p = progress;
    const e = clamp(p / EXPAND);
    const q = clamp((p - EXPAND) / (1 - EXPAND));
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

    if (q === 0 && !opts.isPaused() && !document.hidden && !reducedMotion()) {
      spinLng += (360 / 160) * (dt / 1000);
      if (spinLng > 180) spinLng -= 360;
    }
    let cam = cameraAt(q, R, e);
    if (reducedMotion() && e >= 1 && step > 0) cam = reducedCam() ?? cam;
    const vals = [cam.center[0], cam.center[1], cam.zoom, cam.pitch, cam.bearing, cam.pad.top, cam.pad.left, cam.pad.bottom, cam.pad.right];
    if (vals.every(Number.isFinite)) {
      const key = vals.map((v) => v.toFixed(4)).join("|");
      if (key !== lastCam) {
        lastCam = key;
        map.jumpTo({ center: cam.center, zoom: cam.zoom, pitch: cam.pitch, bearing: cam.bearing, padding: cam.pad });
      }
    }
    const z = map.getZoom();
    el.root.classList.toggle("is-space", z < 6.8);
    const c = map.getCenter();
    el.hudAlt.textContent = altitude(z, c.lat, vh(), map.getPitch());
    el.hudPos.textContent = coords(c.lng, c.lat);
    setStep(stepOf(q));
    tickSearch(now);
    tickPops(now);
    for (const pop of pops) {
      const pt = map.project([pop.place.lng, pop.place.lat]);
      pop.node.style.transform = `translate3d(${pt.x.toFixed(1)}px, ${pt.y.toFixed(1)}px, 0)`;
    }
    if (step === 3 && !orbit) showOrbit();
    if (orbit && featured) {
      const pt = map.project([featured.lng, featured.lat]);
      orbit.style.transform = `translate3d(${pt.x.toFixed(1)}px, ${pt.y.toFixed(1)}px, 0)`;
      orbit.hidden = z < 14.6;
    }
  }
  frame = requestAnimationFrame(tick);

  return {
    setCity: (next) => applyCity(next),
    goTo,
    camera: () => {
      const c = map.getCenter();
      return { center: [c.lng, c.lat], zoom: map.getZoom() };
    },
    destroy() {
      cancelAnimationFrame(frame);
      removeEventListener("resize", layoutStage);
      removeEventListener("resize", onResize);
      el.copy.removeEventListener("focusin", onFocus);
      clearPops();
      hideOrbit();
      story.destroy();
    },
  };
}
