// Landing prototype, revision 2 (3 November 2026). Light, like the product.
// - The opening and the map story are one sticky stage. The map is clipped to a window under the
//   copy; scrolling grows the window to fill the stage and flies from the globe to London, into one
//   company with its roles fanned out, then to example applications. The clip never leaves the
//   stage, so the map cannot show through anywhere else.
// - Shelf: open companies stand on a 3D shelf; the active one turns to face you, straight.
// - Pricing: Free beside one pass card whose length you choose; then a call to action.
import { loadCity, companyRoles, ago, hoursSince, pay, workplace, escapeHtml, logoTile, sound } from "./data.js";
import { createEarth, Pins, LONDON, globeZoom, rolesBounds, fitCamera } from "./earth.js";
import { maskSwap, wipe, growSheet, observeReveals, typewriter, liquidLens, reduced, clamp, lerp, easeInOut } from "./motion.js";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const body = document.body;
liquidLens();
observeReveals();
let paused = reduced();

/* ---------- Sound ---------- */
const soundBtn = $("[data-sound]");
const syncSound = () => {
  soundBtn.setAttribute("aria-pressed", String(sound.on));
  soundBtn.setAttribute("aria-label", sound.on ? "Mute interface sounds" : "Turn on interface sounds");
};
syncSound();
soundBtn.addEventListener("click", () => {
  sound.on = !sound.on;
  syncSound();
  sound.play("tap");
});

/* ---------- Headline, search ---------- */
wipe($("[data-wipe]"), 300);
// Employers with live London roles, as in the product's rotating headline.
const FLIP = [
  ["Wise", "wise.com"],
  ["Deliveroo", "deliveroo.co.uk"],
  ["Wayve", "wayve.ai"],
  ["Monzo", "monzo.com"],
  ["Spotify", "spotify.com"],
  ["Stripe", "stripe.com"],
  ["Anthropic", "anthropic.com"],
];
const flipMask = $("[data-flip] .mask");
const face = ([name, domain]) => `<img src="/api/logo?domain=${domain}" alt="" width="64" height="64" /><span class="name">${name}</span>`;
let flipIndex = 0;
function sizeFlip() {
  const line = flipMask.querySelector(".mask-line:not([data-leaving])");
  if (line) flipMask.style.width = `${line.scrollWidth}px`;
}
maskSwap(flipMask, face(FLIP[0]));
requestAnimationFrame(sizeFlip);
document.fonts?.ready.then(sizeFlip);
setInterval(() => {
  if (paused || document.hidden || scrollY > innerHeight * 0.3) return;
  flipIndex = (flipIndex + 1) % FLIP.length;
  maskSwap(flipMask, face(FLIP[flipIndex]), 1);
  requestAnimationFrame(sizeFlip);
}, 2600);
typewriter($("#hero-q"), [
  "Senior product designer, hybrid",
  "Python roles at fintechs",
  "Data scientist, visa sponsor",
  "Marketing near Shoreditch",
  "Engineering manager, remote UK",
]);
$("[data-hero-search]").addEventListener("submit", (e) => {
  e.preventDefault();
  const q = $("#hero-q").value.trim();
  location.assign(`workspace.html${q ? `?q=${encodeURIComponent(q)}` : ""}#arrive`);
});

/* ---------- Stage layout: the window takes the space left under the copy ---------- */
const story = $("[data-story]");
const stageBox = $("[data-stage-box]");
const copy = $("[data-hero-copy]");
const slot = $("[data-slot]");
const win = $("[data-window]");
const liveCard = $("[data-live-card]");
const vw = () => innerWidth,
  vh = () => innerHeight;
const wide = () => innerWidth > 900;
function layoutStage() {
  const stageH = stageBox.clientHeight || vh();
  const copyBottom = copy.offsetTop + copy.offsetHeight;
  const gap = vw() < 560 ? 18 : 26;
  const top = copyBottom + gap;
  const h = Math.max(220, Math.min(500, stageH - top - (vw() < 560 ? 14 : 24)));
  slot.style.setProperty("--slot-top", `${top}px`);
  slot.style.setProperty("--slot-h", `${h}px`);
  liveCard.hidden = !(slot.clientWidth >= 760 && h >= 290);
}
layoutStage();
document.fonts?.ready.then(layoutStage);
addEventListener("resize", layoutStage);

/* ---------- The map ---------- */
const cityReady = loadCity();
const earthEl = $("#earth");
const earth = await createEarth(earthEl, { center: [LONDON.lng - 26, 26], zoom: 1.4, interactive: false });
const map = earth.map;
const city = await cityReady;
const pins = new Pins(earth, {
  onPlace: (place) => {
    if (!place.locked) location.assign(`workspace.html#company=${encodeURIComponent(place.id)}`);
  },
  onGroup: () => {},
});
pins.setPlaces(city.places);
pins.setCity({ ...LONDON, name: "London" }, `${city.roles.toLocaleString("en-GB")} live roles`, () => goToStep(1));
if (city.pulse?.posted_today) $("[data-live]").textContent = `Live · ${city.pulse.posted_today.toLocaleString("en-GB")} roles posted today`;

// Newest roles open on Free, for the card in the window.
const open = city.places.filter((p) => !p.locked && !p.newest.locked);
const since = (p) => hoursSince(p.newest.posted ?? p.newest.seen);
const newest = [...open].sort((a, b) => since(a) - since(b)).slice(0, 3);
$("[data-today]").textContent = city.pulse?.posted_today ? `${city.pulse.posted_today} roles` : "";
$("[data-today-list]").innerHTML = newest
  .map((p) => `<li>${logoTile(p, 32)}<div><strong>${escapeHtml(p.newest.title)}</strong><span>${escapeHtml(p.name)} · ${escapeHtml(ago(p.newest.posted ?? p.newest.seen) ?? "")}</span></div></li>`)
  .join("");

// The window opens from a hairline into a slit, a circle, then the wide stadium.
function openWindow() {
  if (reduced()) return;
  const w = slot.clientWidth,
    h = slot.clientHeight;
  win.animate(
    [
      { width: "2px", height: "0px", offset: 0 },
      { width: "2px", height: `${h}px`, offset: 0.14, easing: "cubic-bezier(.5,0,.3,1)" },
      { width: `${Math.max(24, h * 0.09)}px`, height: `${h}px`, offset: 0.3, easing: "cubic-bezier(.45,0,.3,1)" },
      { width: `${h}px`, height: `${h}px`, offset: 0.58, easing: "cubic-bezier(.4,0,.2,1)" },
      { width: `${w}px`, height: `${h}px`, offset: 1 },
    ],
    { duration: 2100, delay: 450, fill: "backwards" },
  );
  $(".window-line").animate(
    [
      { opacity: 1, offset: 0 },
      { opacity: 1, offset: 0.14 },
      { opacity: 0, offset: 0.3 },
    ],
    { duration: 2100, delay: 450, fill: "both" },
  );
}
openWindow();

/* ---------- The story ---------- */
// Scroll progress p (0 to 1) over the story. The first 8% grows the window; the rest are steps.
const EXPAND = 0.08;
const STEP_AT = [0.04, 0.46, 0.7, 0.95];
const featured =
  open.filter((p) => p.precision !== "city").sort((a, b) => b.roles - a.roles)[0] ?? [...open].sort((a, b) => b.roles - a.roles)[0];
// Three open companies near the middle of the city carry example tracker stages.
const allOpen = city.places.filter((p) => !p.locked && p !== featured);
const mid = rolesBounds(city.places, 0.1);
const midLng = (mid[0][0] + mid[1][0]) / 2,
  midLat = (mid[0][1] + mid[1][1]) / 2;
const trackPlaces = [];
for (const p of [...allOpen].sort((a, b) => (a.lng - midLng) ** 2 * 0.39 + (a.lat - midLat) ** 2 - ((b.lng - midLng) ** 2 * 0.39 + (b.lat - midLat) ** 2))) {
  if (trackPlaces.length >= 3) break;
  if (trackPlaces.every((q) => Math.hypot((q.lng - p.lng) * 0.62, q.lat - p.lat) > 0.01)) trackPlaces.push(p);
}
const STAGES = [
  ["Top pick", "top"],
  ["Applied", "applied"],
  ["Interview", "interview"],
];
$("[data-apps-list]").innerHTML = trackPlaces
  .map(
    (p, i) => `<li>${logoTile(p, 36)}<div><strong>${escapeHtml(p.name)}</strong><span>${escapeHtml(p.newest.locked ? `${p.newest.team || "New"} role` : p.newest.title)}</span></div><span class="stage-chip ${STAGES[i][1]}">${STAGES[i][0]}</span></li>`,
  )
  .join("");

const STEPS = [
  { n: "01 / 04 · Globe", title: "Start with the world.", text: "Every company hiring, plotted where it works." },
  { n: "02 / 04 · City", title: "Land on London.", text: `${city.roles.toLocaleString("en-GB")} roles from the last 21 days, close enough to read.` },
  { n: "03 / 04 · Company", title: "Open a company.", text: "Its newest roles fan out, one tap from applying." },
  { n: "04 / 04 · Tracker", title: "Keep every next step.", text: "Top picks land in your tracker, right on your map. These stages are examples." },
];
let K;
function keyframes() {
  const W = vw(),
    H = vh();
  const cityCam = fitCamera(rolesBounds(city.places, 0.1), W, H, { top: 110, bottom: wide() ? 110 : 250, left: wide() ? 520 : 24, right: wide() ? 120 : 24 }, 13.4);
  const trackCam = fitCamera(
    [
      [Math.min(...trackPlaces.map((p) => p.lng)), Math.min(...trackPlaces.map((p) => p.lat))],
      [Math.max(...trackPlaces.map((p) => p.lng)), Math.max(...trackPlaces.map((p) => p.lat))],
    ],
    W,
    H,
    { top: 160, bottom: wide() ? 160 : 280, left: wide() ? 500 : 40, right: W > 1100 ? 460 : 40 },
    14.4,
  );
  const zero = { top: 0, bottom: 0, left: 0, right: 0 };
  return {
    globe: { zoom: globeZoom(W, H, wide() ? 0.4 : 0.34), pitch: 0, bearing: 0, pad: zero },
    city: { center: cityCam.center, zoom: cityCam.zoom, pitch: 0, bearing: 0, pad: zero },
    company: {
      center: [featured.lng, featured.lat],
      zoom: featured.precision === "city" ? 15.2 : 15.6,
      pitch: 48,
      bearing: -16,
      pad: { top: Math.round(H * 0.12), bottom: wide() ? 0 : Math.round(H * 0.3), left: wide() ? Math.round(W * 0.26) : 0, right: 0 },
    },
    track: { center: trackCam.center, zoom: trackCam.zoom, pitch: 30, bearing: -8, pad: zero },
  };
}
K = keyframes();
addEventListener("resize", () => (K = keyframes()));

const lerpPad = (a, b, t) => ({ top: lerp(a.top, b.top, t), bottom: lerp(a.bottom, b.bottom, t), left: lerp(a.left, b.left, t), right: lerp(a.right, b.right, t) });
const shortLng = (from, to) => {
  let d = to - from;
  while (d > 180) d -= 360;
  while (d < -180) d += 360;
  return from + d;
};
const blend = (a, b, t) => {
  const s = easeInOut(t);
  return {
    center: [lerp(a.center[0], b.center[0], s), lerp(a.center[1], b.center[1], s)],
    zoom: lerp(a.zoom, b.zoom, s),
    pitch: lerp(a.pitch, b.pitch, s),
    bearing: lerp(a.bearing, b.bearing, s),
    pad: lerpPad(a.pad, b.pad, s),
  };
};
let spinLng = LONDON.lng - 26;

/** The globe framed in rect R (the window as it grows), centred on R. */
function globeIn(R) {
  const cap = (v, room) => Math.min(Math.max(0, v), Math.max(0, room));
  const cx = R.left + R.width / 2 - vw() / 2,
    cy = R.top + R.height / 2 - vh() / 2;
  const fullH = slot.clientHeight || 340;
  return {
    center: [spinLng, 27],
    zoom: Math.max(0.6, globeZoom(Math.max(R.width, fullH), Math.max(R.height, fullH * 0.7), 0.42)),
    pitch: 0,
    bearing: 0,
    pad: { top: cap(2 * cy, vh() - 80), bottom: cap(-2 * cy, vh() - 80), left: cap(2 * cx, vw() - 80), right: cap(-2 * cx, vw() - 80) },
  };
}
function cameraAt(q, R, e) {
  // Growing: the globe stays framed in the window as it opens out to the stage.
  if (e < 1) return globeIn(R);
  const g = { center: [spinLng, 27], zoom: K.globe.zoom, pitch: 0, bearing: 0, pad: K.globe.pad };
  if (q <= 0.1) return g;
  if (q < 0.5) {
    // Dive: the centre arrives over London first, then the camera comes down to the roles.
    const t = clamp((q - 0.1) / 0.32);
    const c = easeInOut(clamp(t / 0.55));
    const z = easeInOut(clamp((t - 0.2) / 0.8));
    return {
      center: [lerp(g.center[0], shortLng(g.center[0], K.city.center[0]), c), lerp(27, K.city.center[1], c)],
      zoom: lerp(g.zoom, K.city.zoom, z),
      pitch: 0,
      bearing: 0,
      pad: K.city.pad,
    };
  }
  if (q < 0.76) return blend(K.city, K.company, clamp((q - 0.52) / 0.14));
  return blend(K.company, K.track, clamp((q - 0.78) / 0.12));
}

const stepMasks = [$("[data-step-n]").parentElement, $("[data-step-title]").parentElement, $("[data-step-text]").parentElement];
let step = -1;
function setStep(next) {
  if (next === step) return;
  const dir = next > step ? 1 : -1;
  const first = step === -1;
  step = next;
  const s = STEPS[next];
  if (!first) {
    maskSwap(stepMasks[0], `<span class="label step-n">${s.n}</span>`, dir);
    maskSwap(stepMasks[1], s.title, dir);
    maskSwap(stepMasks[2], s.text, dir);
  }
  $$("[data-rail] button").forEach((b, i) => b.setAttribute("aria-current", i === next ? "step" : "false"));
  pins.select(next === 2 ? featured.key : null);
  pins.setBadges(next === 3 ? trackPlaces.map((p, i) => [p.key, STAGES[i][0]]) : []);
  earthEl.classList.toggle("is-tracking", next === 3);
  $("[data-apps]").hidden = next !== 3;
  if (next === 2) showOrbit();
  else hideOrbit();
}
function goToStep(i) {
  const p = EXPAND + STEP_AT[i] * (1 - EXPAND);
  scrollTo({ top: story.offsetTop + p * (story.offsetHeight - vh()), behavior: reduced() ? "auto" : "smooth" });
}
$$("[data-rail] button").forEach((b) => b.addEventListener("click", () => goToStep(Number(b.dataset.goto))));

// The featured company's real roles, fanned out beside its pin in step 3.
let orbit = null;
let orbitRoles = null;
companyRoles(featured.id)
  .then(({ roles }) => (orbitRoles = roles.sort((a, b) => Number(a.locked) - Number(b.locked)).slice(0, 4)))
  .catch(() => (orbitRoles = []));
function showOrbit() {
  if (orbit || !orbitRoles?.length || !wide()) return;
  orbit = document.createElement("div");
  orbit.className = "orbit";
  orbit.style.setProperty("--w", "250px");
  const ROW = 68;
  orbit.innerHTML =
    `<svg width="1" height="1" aria-hidden="true">${orbitRoles
      .map((_, i) => {
        const y = (i - (orbitRoles.length - 1) / 2) * ROW;
        return `<path d="M0 0 C 32 0, 26 ${y}, 58 ${y}"/>`;
      })
      .join("")}</svg>` +
    orbitRoles
      .map((r, i) => {
        const y = (i - (orbitRoles.length - 1) / 2) * ROW;
        const line = [r.team, pay(r) ?? workplace(r), r.posted ? ago(r.posted) : null].filter(Boolean).join(" · ");
        return `<a class="orbit-card" href="workspace.html#company=${encodeURIComponent(featured.id)}" style="left:58px;top:${y}px;--i:${i};--fx:-180px;--fy:${-y}px">
          <strong class="${r.locked ? "blurred" : ""}">${escapeHtml(r.title)}</strong><span>${escapeHtml(line)}</span></a>`;
      })
      .join("");
  earth.overlay.append(orbit);
}
function hideOrbit() {
  orbit?.remove();
  orbit = null;
}

// Keyboard users who tab back into the opening are brought back to it.
copy.addEventListener("focusin", () => {
  if (scrollY > 4) scrollTo({ top: 0, behavior: reduced() ? "auto" : "smooth" });
});

let last = performance.now();
let lastCam = "";
let smooth = null;
function tick(now) {
  const dt = Math.min(64, now - last);
  last = now;
  const st = story.getBoundingClientRect();
  const S = stageBox.getBoundingClientRect();
  const raw = clamp(-st.top / Math.max(1, st.height - vh()));
  smooth = smooth === null || reduced() ? raw : smooth + (raw - smooth) * 0.14;
  if (Math.abs(raw - smooth) < 0.0004) smooth = raw;
  const p = smooth;
  const e = clamp(p / EXPAND);
  const q = clamp((p - EXPAND) / (1 - EXPAND));

  // The opening steps aside as the window grows.
  const ee = easeInOut(e);
  copy.style.transform = `translate3d(0, ${(-ee * 80).toFixed(1)}px, 0)`;
  copy.style.opacity = String(clamp(1 - e * 1.8));
  const gone = e > 0.55;
  if (gone !== copy.hasAttribute("data-gone")) {
    copy.toggleAttribute("data-gone", gone);
    copy.toggleAttribute("inert", gone);
  }
  slot.style.opacity = String(clamp(1 - e * 2.4));
  slot.style.visibility = e > 0.45 ? "hidden" : "visible";

  // The map's window: from the slot to the whole stage, never outside the stage.
  const w0 = win.getBoundingClientRect();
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
  earthEl.style.visibility = visible ? "visible" : "hidden";
  if (visible)
    earthEl.style.clipPath = `inset(${top.toFixed(1)}px ${(vw() - right).toFixed(1)}px ${(vh() - bottom).toFixed(1)}px ${left.toFixed(1)}px round ${radius.toFixed(1)}px)`;
  const inStory = e >= 1 && S.bottom > vh() * 0.55;
  body.classList.toggle("in-story", inStory);

  if (q === 0 && !paused && !document.hidden) spinLng += (360 / 150) * (dt / 1000);

  if (visible) {
    let cam = cameraAt(q, R, e);
    if (reduced() && e >= 1) cam = step <= 0 ? cameraAt(0, R, 1) : { ...[null, K.city, K.company, K.track][step] };
    const vals = [cam.center[0], cam.center[1], cam.zoom, cam.pitch, cam.bearing, cam.pad.top, cam.pad.left, cam.pad.bottom, cam.pad.right];
    if (vals.every(Number.isFinite)) {
      const key = vals.map((v) => v.toFixed(4)).join("|");
      if (key !== lastCam) {
        lastCam = key;
        map.jumpTo({ center: cam.center, zoom: cam.zoom, pitch: cam.pitch, bearing: cam.bearing, padding: cam.pad });
      }
    }
    body.classList.toggle("is-space", map.getZoom() < 6.8);
    setStep(q < 0.24 ? 0 : q < 0.6 ? 1 : q < 0.82 ? 2 : 3);
    if (orbit) {
      const pt = pins.point(featured);
      orbit.style.transform = `translate3d(${pt.x}px, ${pt.y}px, 0)`;
      orbit.hidden = map.getZoom() < 14.5;
    }
  }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
const pauseBtn = $("[data-pause]");
const syncPause = () => {
  pauseBtn.textContent = paused ? "Play motion" : "Pause motion";
  pauseBtn.setAttribute("aria-pressed", String(paused));
};
syncPause();
pauseBtn.addEventListener("click", () => {
  paused = !paused;
  syncPause();
});

/* ---------- Shelf of companies: the open one faces you, straight ---------- */
const shelfEl = $("[data-shelf]");
const shelfStage = $("[data-stage]");
const cursor = $("[data-cursor]");
const tabsEl = $(".shelf-tabs");
let shelfList = [];
const SH = { s: 0, T: 0, H: 0, ws: 0, d: 0, gap: 0, tapes: [], hover: -1, mx: -1e4, my: -1e4, active: -1, drag: null, visible: false, lifts: new Map(), wheel: 0 };
const capMasks = [$("[data-cap-name]").parentElement, $("[data-cap-line]").parentElement];
function choose(tab) {
  const all = city.places.filter((p) => !p.locked);
  if (tab === "new") return all.filter((p) => since(p) < 24).sort((a, b) => since(a) - since(b)).slice(0, 18);
  if (tab === "visa") return all.filter((p) => p.sponsor).sort((a, b) => b.roles - a.roles).slice(0, 18);
  if (tab === "most") return all.sort((a, b) => b.roles - a.roles).slice(0, 18);
  return all.sort((a, b) => since(a) - since(b)).slice(0, 18);
}
function measureShelf() {
  const probe = document.createElement("div");
  probe.style.cssText = "position:absolute;visibility:hidden;height:var(--H)";
  shelfEl.append(probe);
  SH.H = probe.getBoundingClientRect().height;
  probe.remove();
  SH.ws = SH.H * 0.2;
  SH.d = SH.H * 0.68;
  SH.gap = SH.H * 0.035;
  shelfStage.style.setProperty("--ws", `${SH.ws}px`);
  shelfStage.style.setProperty("--d", `${SH.d}px`);
  shelfStage.style.setProperty("--th", `${SH.H}px`);
}
function buildShelf(tab) {
  shelfList = choose(tab);
  if (shelfList.length < 4) shelfList = choose("all");
  measureShelf();
  const N = shelfList.length;
  const html = [];
  for (let copyN = 0; copyN < 3; copyN++)
    shelfList.forEach((p, i) => {
      const when = p.newest.posted ?? p.newest.seen;
      html.push(`<div class="tape" data-v="${copyN * N + i}">
        <div class="face spine">${logoTile(p, Math.round(SH.ws * 0.66))}<span class="spine-name">${escapeHtml(p.name)}</span><span class="label">${p.roles}</span></div>
        <div class="face cover">
          <div class="cover-top">${logoTile(p, Math.round(SH.d * 0.24))}<h3>${escapeHtml(p.name)}</h3><span class="label label-ink2">${escapeHtml(p.precision === "city" ? "London" : p.area)}</span></div>
          <div class="count"><span class="big">${p.roles}</span><span class="label label-ink2">live ${p.roles === 1 ? "role" : "roles"}</span></div>
          <div class="role"><span class="label label-ink2">Newest${when ? ` · ${escapeHtml(ago(when))}` : ""}</span><strong>${escapeHtml(p.newest.locked ? `${p.newest.team || "New"} role, open with a pass` : p.newest.title)}</strong></div>
          <span class="pill-open">Open on the map</span>
        </div>
      </div>`);
    });
  shelfStage.innerHTML = html.join("");
  SH.tapes = $$(".tape", shelfStage);
  SH.s = SH.T = N + Math.min(2, N - 1);
  SH.active = -1;
  SH.tapes.forEach((t) => {
    const v = Number(t.dataset.v);
    t.addEventListener("pointerenter", () => (SH.hover = v));
    t.addEventListener("pointerleave", () => SH.hover === v && (SH.hover = -1));
    t.addEventListener("click", () => {
      if (SH.drag?.moved) return;
      const r = rel(v);
      if (Math.abs(r) < 0.5) openCover(t);
      else {
        SH.T = Math.round(SH.T + r);
        sound.play("swipe");
      }
    });
  });
}
const rel = (v) => {
  const L = shelfList.length * 3;
  let r = (((v - SH.s) % L) + L) % L;
  if (r > L / 2) r -= L;
  return r;
};
const B = (r) => (Math.abs(r) < 1 ? (r + Math.sin(Math.PI * r) / Math.PI) / 2 : Math.sign(r) * 0.5);
const smoothstep01 = (x) => x * x * (3 - 2 * x);
let shelfLast = performance.now();
function shelfTick(now) {
  const dt = Math.min(50, now - shelfLast) / 1000;
  shelfLast = now;
  if (SH.visible && shelfList.length) {
    const k = reduced() ? 1000 : SH.drag?.moved ? 18 : 5.2;
    SH.s += (SH.T - SH.s) * (1 - Math.exp(-k * dt));
    if (Math.abs(SH.T - SH.s) < 1e-4) SH.s = SH.T;
    const N = shelfList.length;
    const active = ((Math.round(SH.s) % N) + N) % N;
    if (active !== SH.active) {
      const dir = SH.active === -1 ? 1 : Math.sign(SH.T - SH.s) || 1;
      const first = SH.active === -1;
      SH.active = active;
      const p = shelfList[active];
      const when = p.newest.posted ?? p.newest.seen;
      const line = `<span class="label">${escapeHtml(`${p.roles} live ${p.roles === 1 ? "role" : "roles"}${when ? ` · newest ${ago(when)}` : ""}${p.sponsor ? " · visa licence" : ""}`)}</span>`;
      if (first) {
        capMasks[0].innerHTML = `<span class="mask-line">${escapeHtml(p.name)}</span>`;
        capMasks[1].innerHTML = `<span class="mask-line">${line}</span>`;
      } else {
        maskSwap(capMasks[0], escapeHtml(p.name), dir);
        maskSwap(capMasks[1], line, dir);
      }
    }
    const W = shelfEl.clientWidth;
    const rect = shelfEl.getBoundingClientRect();
    const onCover = Math.abs(SH.mx - (rect.left + W / 2)) < SH.d * 0.55 && Math.abs(SH.my - (rect.top + rect.height / 2)) < SH.H * 0.55 && Math.abs(SH.T - SH.s) < 0.3;
    cursor.classList.toggle("open", onCover);
    cursor.classList.toggle("spine", !onCover && SH.hover !== -1);
    for (const t of SH.tapes) {
      const v = Number(t.dataset.v);
      const r = rel(v);
      const x = r * (SH.ws + SH.gap) + (SH.d - SH.ws + 1.6 * SH.gap) * B(r);
      if (Math.abs(x) > W / 2 + SH.d * 1.5) {
        t.style.visibility = "hidden";
        continue;
      }
      t.style.visibility = "visible";
      const o = smoothstep01(Math.max(0, 1 - Math.abs(r)));
      const liftTarget = SH.hover === v && Math.abs(r) > 0.5 ? 1 : 0;
      const lift = (SH.lifts.get(v) ?? 0) + (liftTarget - (SH.lifts.get(v) ?? 0)) * (1 - Math.exp(-12 * dt));
      SH.lifts.set(v, lift);
      const y = -o * 0.02 * SH.H - lift * 0.045 * SH.H;
      // Straight: the only rotation is the turn that brings the cover to face you.
      t.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, ${(o * 0.16 * SH.H).toFixed(2)}px) rotateY(${(-90 * o).toFixed(2)}deg)`;
      t.style.zIndex = String(Math.round(100 - Math.abs(r) * 4));
      t.classList.toggle("is-open", o > 0.98);
      t.children[0].style.setProperty("--shade", (o * 0.5).toFixed(3));
      t.children[1].style.setProperty("--shade", ((1 - o) * 0.55).toFixed(3));
      // A box that is not turning shows only its spine, so no cover edges peek out.
      t.children[1].style.visibility = o < 0.01 ? "hidden" : "visible";
    }
  }
  requestAnimationFrame(shelfTick);
}
requestAnimationFrame(shelfTick);
new IntersectionObserver(([en]) => (SH.visible = en.isIntersecting), { rootMargin: "120px" }).observe(shelfEl);
shelfEl.addEventListener("pointermove", (e) => {
  SH.mx = e.clientX;
  SH.my = e.clientY;
  const r = shelfEl.getBoundingClientRect();
  cursor.style.transform = `translate3d(${e.clientX - r.left}px, ${e.clientY - r.top}px, 0)`;
  if (SH.drag) {
    const dx = e.clientX - SH.drag.x;
    if (Math.abs(dx) > 5) SH.drag.moved = true;
    if (SH.drag.moved) SH.T = SH.drag.T - dx / (SH.ws + SH.gap);
  }
});
shelfEl.addEventListener("pointerleave", () => {
  SH.mx = SH.my = -1e4;
});
shelfEl.addEventListener("pointerdown", (e) => (SH.drag = { x: e.clientX, T: SH.T, moved: false }));
addEventListener("pointerup", () => {
  if (!SH.drag) return;
  SH.T = Math.round(SH.T);
  const moved = SH.drag.moved;
  // Let the click that ends a drag see that it was a drag, then forget it.
  setTimeout(() => (SH.drag = null), moved ? 30 : 0);
});
shelfEl.addEventListener(
  "wheel",
  (e) => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; // vertical scrolling stays the page's
    e.preventDefault();
    SH.T += (e.deltaX / (SH.ws + SH.gap)) * 0.5;
    clearTimeout(SH.wheel);
    SH.wheel = setTimeout(() => (SH.T = Math.round(SH.T)), 160);
  },
  { passive: false },
);
shelfEl.tabIndex = 0;
shelfEl.addEventListener("keydown", (e) => {
  if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
    e.preventDefault();
    SH.T = Math.round(SH.T) + (e.key === "ArrowRight" ? 1 : -1);
  } else if (e.key === "Enter") openActive();
});
$("[data-prev]").addEventListener("click", () => (SH.T = Math.round(SH.T) - 1));
$("[data-next]").addEventListener("click", () => (SH.T = Math.round(SH.T) + 1));
$("[data-open-cover]").addEventListener("click", openActive);
function openActive() {
  const t = SH.tapes.find((x) => Math.abs(rel(Number(x.dataset.v))) < 0.5);
  if (t) openCover(t);
}
function openCover(tape) {
  const place = shelfList[Number(tape.dataset.v) % shelfList.length];
  sound.play("open");
  const sheet = $("[data-cover-sheet]");
  sheet.hidden = false;
  const g = growSheet(sheet, tape.children[1].getBoundingClientRect(), { radius: 14, duration: 900 });
  g.finished.then(() => location.assign(`workspace.html#company=${encodeURIComponent(place.id)}`));
}
function moveThumb(btn) {
  const thumb = $(".tab-thumb");
  thumb.style.width = `${btn.offsetWidth}px`;
  thumb.style.translate = `${btn.offsetLeft}px 0`;
}
$$("[data-tab]", tabsEl).forEach((b) =>
  b.addEventListener("click", () => {
    $$("[data-tab]", tabsEl).forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    moveThumb(b);
    sound.play("tap");
    buildShelf(b.dataset.tab);
  }),
);
buildShelf("all");
moveThumb($('[data-tab][aria-pressed="true"]'));
document.fonts?.ready.then(() => moveThumb($('[data-tab][aria-pressed="true"]')));
addEventListener("resize", () => {
  moveThumb($('[data-tab][aria-pressed="true"]'));
  buildShelf($('[data-tab][aria-pressed="true"]').dataset.tab);
});

/* ---------- Pricing: one pass card, the length you choose ---------- */
// The product's PRICING constants (accessRules.ts); per-day and savings computed the same way.
const PLANS = {
  weekly: { price: 3.99, days: 7, per: "per week", feels: "about one coffee a week", label: "weekly" },
  monthly: { price: 11.99, days: 30, per: "per month", feels: "less than a lunch out", label: "monthly" },
  quarterly: { price: 27.99, days: 91, per: "per 3 months", feels: "about £2.15 a week", label: "quarterly" },
};
const perDay = (p) => Math.round((p.price / p.days) * 100);
const saving = (p) => Math.max(0, Math.round((1 - p.price / ((11.99 / 30) * p.days)) * 100));
const lengthSeg = $("[data-length]");
const lengthBtns = $$("[data-plan]", lengthSeg);
lengthSeg.style.setProperty("--n", 3);
let plan = "monthly";
function choosePlan(id, { focus = false } = {}) {
  const prev = plan;
  plan = id;
  const index = lengthBtns.findIndex((b) => b.dataset.plan === id);
  lengthSeg.style.setProperty("--i", index);
  lengthBtns.forEach((b, i) => {
    b.setAttribute("aria-checked", String(i === index));
    b.tabIndex = i === index ? 0 : -1;
  });
  if (focus) lengthBtns[index].focus();
  const p = PLANS[id];
  const dir = Object.keys(PLANS).indexOf(id) >= Object.keys(PLANS).indexOf(prev) ? 1 : -1;
  if (prev !== id) {
    maskSwap($("[data-price]").parentElement, `£${p.price.toFixed(2)}`, dir);
    maskSwap($("[data-per]").parentElement, p.per, dir);
    maskSwap($("[data-day]").parentElement, `About ${perDay(p)}p a day · ${p.feels}`, dir);
    sound.play("tap");
  }
  const flag = $("[data-pass-flag]");
  const save = saving(p);
  flag.hidden = id === "weekly";
  flag.textContent = id === "monthly" ? "Most chosen" : `Save ${save}%`;
  flag.classList.toggle("is-save", id === "quarterly");
  $("[data-checkout]").textContent = `Get the ${p.label} pass`;
  $("[data-checkout-note]").textContent = "Secure checkout by Stripe · Promotion codes welcome";
}
lengthBtns.forEach((b) => b.addEventListener("click", () => choosePlan(b.dataset.plan)));
lengthSeg.addEventListener("keydown", (e) => {
  const order = Object.keys(PLANS);
  const i = order.indexOf(plan);
  if (e.key === "ArrowRight" || e.key === "ArrowDown") {
    e.preventDefault();
    choosePlan(order[(i + 1) % order.length], { focus: true });
  } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
    e.preventDefault();
    choosePlan(order[(i + order.length - 1) % order.length], { focus: true });
  }
});
choosePlan("monthly");
$("[data-checkout]").addEventListener("click", () => {
  sound.play("open");
  $("[data-checkout-note]").textContent = `Prototype: in the product this opens secure Stripe checkout for the ${PLANS[plan].label} pass.`;
});
// The call to action shows real companies hiring now.
const ctaLogos = [...open].sort((a, b) => b.roles - a.roles).slice(0, 5);
$("[data-cta-logos]").innerHTML = ctaLogos.map((p) => logoTile(p, 40)).join("");
$("[data-cta-count]").textContent = `${city.companies.toLocaleString("en-GB")} companies hiring in London right now`;

/* ---------- Reels, film, footer ---------- */
let reelsOn = !reduced();
const reels = $$(".reel-frame video");
const reelIO = new IntersectionObserver(
  (entries) => {
    for (const en of entries) {
      const v = en.target;
      if (en.isIntersecting) {
        if (!v.src) v.src = v.dataset.src;
        if (reelsOn) v.play().catch(() => {});
      } else v.pause();
    }
  },
  { rootMargin: "80px" },
);
reels.forEach((v) => reelIO.observe(v));
const reelsBtn = $("[data-reels]");
const syncReels = () => {
  reelsBtn.textContent = reelsOn ? "Pause reels" : "Play reels";
  reelsBtn.setAttribute("aria-pressed", String(!reelsOn));
};
syncReels();
reelsBtn.addEventListener("click", () => {
  reelsOn = !reelsOn;
  syncReels();
  reels.forEach((v) => (reelsOn ? v.play().catch(() => {}) : v.pause()));
});
const filmSheet = $("[data-film-sheet]");
let filmGrow = null;
$("[data-film]").addEventListener("click", (e) => {
  filmSheet.hidden = false;
  filmGrow = growSheet(filmSheet, e.currentTarget.getBoundingClientRect(), { radius: 22, duration: 800 });
  const video = filmSheet.querySelector("video");
  filmGrow.finished.then(() => video.play().catch(() => {}));
  filmSheet.querySelector(".close").focus();
});
function closeFilm() {
  filmSheet.querySelector("video").pause();
  const btn = $("[data-film]");
  (filmGrow ? filmGrow.close(btn.getBoundingClientRect()) : Promise.resolve()).then(() => {
    filmSheet.hidden = true;
    btn.focus({ preventScroll: true });
  });
}
$("[data-film-close]").addEventListener("click", closeFilm);
addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !filmSheet.hidden) closeFilm();
});
new IntersectionObserver(([en]) => en.isIntersecting && $(".lp-foot").classList.add("in"), { threshold: 0.3 }).observe($(".lp-foot"));
