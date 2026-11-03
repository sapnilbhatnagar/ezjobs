// Landing prototype (3 November 2026). Light, like the product.
// - Hero: black pill nav, a two-line headline that wipes in, a typing search, and a window that
//   opens from a hairline into a wide stadium onto the live satellite globe.
// - Story: the window grows to the whole screen and scrolling flies the camera from the globe to
//   the light map of London, into one company with its roles fanned out, then out to a tracker.
// - Shelf: open companies stand on a 3D shelf; the active one turns to face you.
import { loadCity, companyRoles, ago, hoursSince, pay, workplace, escapeHtml, logoTile, sound } from "./data.js";
import { createEarth, Pins, LONDON, CITY_ZOOM, globeZoom, rolesBounds, fitCamera } from "./earth.js";
import { maskSwap, wipe, growSheet, observeReveals, typewriter, liquidLens, reduced, clamp, lerp, smoothstep, easeInOut } from "./motion.js";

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
const FLIP = [
  ["Wise", "wise.com"],
  ["Deliveroo", "deliveroo.co.uk"],
  ["ElevenLabs", "elevenlabs.io"],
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
  if (paused || document.hidden) return;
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

/* ---------- The map behind the page ---------- */
const cityReady = loadCity();
const earthEl = $("#earth");
const earth = await createEarth(earthEl, { center: [LONDON.lng - 26, 26], zoom: 1.4, interactive: false });
const map = earth.map;
const pins = new Pins(earth, {
  onPlace: (place) => (place.locked ? null : location.assign(`workspace.html#company=${encodeURIComponent(place.id)}`)),
  onGroup: () => {},
});
const city = await cityReady;
pins.setPlaces(city.places);
pins.setCity({ ...LONDON, name: "London" }, `${city.roles.toLocaleString("en-GB")} live roles`, () => $("#how-it-works").scrollIntoView({ behavior: reduced() ? "auto" : "smooth" }));
if (city.pulse?.posted_today) $("[data-live]").textContent = `Live · ${city.pulse.posted_today.toLocaleString("en-GB")} roles posted today`;

// The live card: the newest roles open on Free, from the public map.
const open = city.places.filter((p) => !p.locked && !p.newest.locked);
const newest = [...open].sort((a, b) => hoursSince(a.newest.posted ?? a.newest.seen) - hoursSince(b.newest.posted ?? b.newest.seen)).slice(0, 3);
$("[data-today]").textContent = city.pulse?.posted_today ? `${city.pulse.posted_today} today` : "";
$("[data-today-list]").innerHTML = newest
  .map((p) => `<li>${logoTile(p, 34)}<div><strong>${escapeHtml(p.newest.title)}</strong><span>${escapeHtml(p.name)} · ${escapeHtml(ago(p.newest.posted ?? p.newest.seen) ?? "")}</span></div></li>`)
  .join("");

// Opening: a hairline in the window opens into a slit, a circle, then the wide stadium.
const win = $("#window");
const line = $(".window-line");
function openWindow() {
  if (reduced()) return;
  const slot = win.parentElement.getBoundingClientRect();
  const h = slot.height,
    w = slot.width;
  const at = (p) => p;
  win.animate(
    [
      { width: "2px", height: "0px", offset: 0 },
      { width: "2px", height: `${h}px`, offset: 0.14, easing: "cubic-bezier(.5,0,.3,1)" },
      { width: `${Math.max(24, h * 0.09)}px`, height: `${h}px`, offset: 0.3, easing: "cubic-bezier(.45,0,.3,1)" },
      { width: `${h}px`, height: `${h}px`, offset: 0.58, easing: "cubic-bezier(.4,0,.2,1)" },
      { width: `${w}px`, height: `${h}px`, offset: at(1) },
    ],
    { duration: 2100, delay: 450, fill: "backwards" },
  );
  line.animate(
    [
      { opacity: 1, offset: 0 },
      { opacity: 1, offset: 0.14 },
      { opacity: 0, offset: 0.3 },
    ],
    { duration: 2100, delay: 450, fill: "both" },
  );
}
openWindow();

/* ---------- Scroll story ---------- */
const story = $(".story");
const vw = () => innerWidth,
  vh = () => innerHeight;
const wide = () => innerWidth > 900;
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
  if (trackPlaces.every((q) => Math.hypot((q.lng - p.lng) * 0.62, q.lat - p.lat) > 0.012)) trackPlaces.push(p);
}
const STEPS = [
  { n: "01 / 04 · Globe", title: "Start with the world.", text: "Every company hiring, plotted where it works." },
  { n: "02 / 04 · City", title: "Land on London.", text: `${city.roles.toLocaleString("en-GB")} roles from the last 21 days, close enough to read.` },
  { n: "03 / 04 · Company", title: "Open a company.", text: "Its newest roles fan out, one tap from applying." },
  { n: "04 / 04 · Tracker", title: "Keep every next step.", text: "Top picks land in your tracker, right on your map. Stages here are examples." },
];
const keyframes = () => {
  const cityCam = fitCamera(rolesBounds(city.places, 0.1), vw(), vh(), { top: 110, bottom: 110, left: wide() ? 520 : 24, right: wide() ? 120 : 24 }, 13.4);
  const side = wide() ? Math.round(vw() * 0.26) : 0;
  return {
    globe: { zoom: globeZoom(vw(), vh(), wide() ? 0.4 : 0.36), pitch: 0, bearing: 0, pad: { top: 0, bottom: 0, left: 0, right: 0 } },
    city: { center: cityCam.center, zoom: cityCam.zoom, pitch: 0, bearing: 0, pad: { top: 0, bottom: 0, left: 0, right: 0 } },
    company: { center: [featured.lng, featured.lat], zoom: featured.precision === "city" ? 15.2 : 15.6, pitch: 48, bearing: -16, pad: { top: Math.round(vh() * 0.12), bottom: 0, left: side, right: 0 } },
    track: { center: cityCam.center, zoom: Math.min(13.8, cityCam.zoom + 0.4), pitch: 34, bearing: -8, pad: { top: 0, bottom: 0, left: side, right: 0 } },
  };
};
let K = keyframes();
addEventListener("resize", () => {
  K = keyframes();
});
let spinLng = LONDON.lng - 26;
let last = performance.now();
let step = -1;
const smoothP = { v: 0 };
const lerpPad = (a, b, t) => ({ top: lerp(a.top, b.top, t), bottom: lerp(a.bottom, b.bottom, t), left: lerp(a.left, b.left, t), right: lerp(a.right, b.right, t) });
const shortLng = (from, to) => {
  let d = to - from;
  while (d > 180) d -= 360;
  while (d < -180) d += 360;
  return from + d;
};
let frozenLng = null;
let lastCam = "";

function cameraAt(p, e, winRect) {
  const g = K.globe;
  // The globe sits in the hero window, then grows with it to fill the screen.
  // While the window is still a hairline, frame the globe for its final size.
  const finalH = win.parentElement.getBoundingClientRect().height || 400;
  const winZoom = Math.max(0.6, globeZoom(Math.max(winRect.width, finalH), Math.max(winRect.height, finalH * 0.6), 0.44));
  const ee = easeInOut(e);
  const globeZoomNow = lerp(winZoom, g.zoom, ee);
  const cy = winRect.top + winRect.height / 2 - vh() / 2;
  const cx = winRect.left + winRect.width / 2 - vw() / 2;
  const cap = (v, room) => Math.min(Math.max(0, v), Math.max(0, room));
  const globePad = {
    top: cap(2 * cy, vh() - 80) * (1 - ee),
    bottom: cap(-2 * cy, vh() - 80) * (1 - ee),
    left: cap(2 * cx, vw() - 80) * (1 - ee),
    right: cap(-2 * cx, vw() - 80) * (1 - ee),
  };
  const globeCam = { center: [frozenLng ?? spinLng, 27], zoom: globeZoomNow, pitch: 0, bearing: 0, pad: globePad };
  if (p <= 0.08) return globeCam;
  const seg = (a, b) => clamp((p - a) / (b - a));
  if (p < 0.5) {
    const t = seg(0.08, 0.42);
    const c = 1 - (1 - t) ** 3;
    const z = t ** 1.6;
    const fromLng = globeCam.center[0];
    return {
      center: [lerp(fromLng, shortLng(fromLng, K.city.center[0]), c), lerp(27, K.city.center[1], c)],
      zoom: lerp(g.zoom, K.city.zoom, z),
      pitch: 0,
      bearing: 0,
      pad: lerpPad(globePad, K.city.pad, smoothstep(t)),
    };
  }
  const blend = (a, b, t) => {
    const s = smoothstep(t);
    return {
      center: [lerp(a.center[0], b.center[0], s), lerp(a.center[1], b.center[1], s)],
      zoom: lerp(a.zoom, b.zoom, s),
      pitch: lerp(a.pitch, b.pitch, s),
      bearing: lerp(a.bearing, b.bearing, s),
      pad: lerpPad(a.pad, b.pad, s),
    };
  };
  if (p < 0.78) return blend(K.city, K.company, seg(0.5, 0.68));
  return blend(K.company, K.track, seg(0.78, 0.94));
}

const stepMasks = [$("[data-step-n]").parentElement, $("[data-step-title]").parentElement, $("[data-step-text]").parentElement];
const capMasks = [$("[data-cap-name]").parentElement, $("[data-cap-line]").parentElement];
function setStep(next) {
  if (next === step) return;
  const dir = next > step ? 1 : -1;
  const first = step === -1;
  step = next;
  const s = STEPS[next];
  if (!first) {
    maskSwap(stepMasks[0], `<span class="label">${s.n}</span>`, dir);
    maskSwap(stepMasks[1], s.title, dir);
    maskSwap(stepMasks[2], s.text, dir);
  }
  $("[data-rail-label]").textContent = s.n.replace(/^(\d+) \/ 04 · /, "$1 ");
  $(".story-rail").style.setProperty("--rail", next);
  $$(".story-rail button").forEach((b, i) => b.setAttribute("aria-current", i === next ? "step" : "false"));
  pins.select(next >= 2 && next < 3 ? featured.key : null);
  pins.setBadges(next === 3 ? trackPlaces.map((p, i) => [p.key, ["Top pick", "Applied", "Interview"][i]]) : []);
  if (next === 2) showOrbit();
  else hideOrbit();
}
$$(".story-rail button").forEach((b) =>
  b.addEventListener("click", () => {
    const i = Number(b.dataset.goto);
    const target = [0.02, 0.46, 0.73, 0.97][i];
    const top = story.offsetTop + target * (story.offsetHeight - vh());
    scrollTo({ top, behavior: reduced() ? "auto" : "smooth" });
  }),
);

// Role cards beside the featured company, with its real roles.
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
        const lineText = [r.team, pay(r) ?? workplace(r), r.posted ? ago(r.posted) : null].filter(Boolean).join(" · ");
        return `<a class="orbit-card" href="workspace.html#company=${encodeURIComponent(featured.id)}" style="left:58px;top:${y}px;--i:${i};--fx:-180px;--fy:${-y}px">
          <strong class="${r.locked ? "blurred" : ""}">${escapeHtml(r.title)}</strong><span>${escapeHtml(lineText)}</span></a>`;
      })
      .join("");
  earth.overlay.append(orbit);
}
function hideOrbit() {
  orbit?.remove();
  orbit = null;
}

function tick(now) {
  const dt = Math.min(64, now - last);
  last = now;
  const winRect = win.getBoundingClientRect();
  const st = story.getBoundingClientRect();
  const e = clamp(1 - st.top / vh());
  const raw = clamp(-st.top / Math.max(1, st.height - vh()));
  smoothP.v = reduced() ? raw : smoothP.v + (raw - smoothP.v) * 0.12;
  const p = Math.abs(raw - smoothP.v) < 0.0005 ? raw : smoothP.v;
  if (p <= 0.08 && !paused && !document.hidden && e < 1) {
    spinLng += (360 / 150) * (dt / 1000);
    frozenLng = null;
  } else if (p > 0.08 && frozenLng === null) frozenLng = spinLng;
  // Clip the map to the window, growing to the whole screen as the story arrives.
  const ee = easeInOut(e);
  const top = lerp(winRect.top, 0, ee),
    left = lerp(winRect.left, 0, ee),
    right = lerp(vw() - winRect.right, 0, ee),
    bottom = lerp(vh() - winRect.bottom, 0, ee),
    radius = lerp(Math.min(winRect.width, winRect.height) / 2, 0, ee);
  earthEl.style.clipPath = `inset(${top.toFixed(1)}px ${right.toFixed(1)}px ${bottom.toFixed(1)}px ${left.toFixed(1)}px round ${radius.toFixed(1)}px)`;
  earthEl.style.visibility = st.bottom < -40 ? "hidden" : "visible";
  body.classList.toggle("in-story", st.top <= 1 && st.bottom > vh() * 0.5);
  if (st.bottom > -40) {
    let cam = cameraAt(p, e, winRect);
    if (reduced()) {
      const s = p < 0.25 ? 0 : p < 0.59 ? 1 : p < 0.86 ? 2 : 3;
      cam = s === 0 ? cam : { ...[null, K.city, K.company, K.track][s] };
    }
    if (![cam.center[0], cam.center[1], cam.zoom, cam.pitch, cam.bearing, cam.pad.top, cam.pad.left, cam.pad.bottom, cam.pad.right].every(Number.isFinite)) {
      requestAnimationFrame(tick);
      return;
    }
    const key = `${cam.center[0].toFixed(5)}|${cam.center[1].toFixed(5)}|${cam.zoom.toFixed(3)}|${cam.pitch.toFixed(1)}|${cam.bearing.toFixed(1)}|${Math.round(cam.pad.top)}|${Math.round(cam.pad.left)}|${Math.round(cam.pad.bottom)}`;
    if (key !== lastCam) {
      lastCam = key;
      map.jumpTo({ center: cam.center, zoom: cam.zoom, pitch: cam.pitch, bearing: cam.bearing, padding: cam.pad });
    }
    body.classList.toggle("is-space", map.getZoom() < 6.8);
    setStep(p < 0.25 ? 0 : p < 0.59 ? 1 : p < 0.86 ? 2 : 3);
    if (orbit) {
      const pt = pins.point(featured);
      orbit.style.transform = `translate3d(${pt.x}px, ${pt.y}px, 0)`;
      orbit.hidden = map.getZoom() < 14.5;
    }
  }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
$("[data-pause]").addEventListener("click", (e) => {
  paused = !paused;
  e.currentTarget.textContent = paused ? "Play motion" : "Pause motion";
  e.currentTarget.setAttribute("aria-pressed", String(paused));
});
$("[data-pause]").textContent = paused ? "Play motion" : "Pause motion";

/* ---------- Shelf of companies ---------- */
const shelfEl = $("[data-shelf]");
const stage = $("[data-stage]");
const cursor = $("[data-cursor]");
const tabsEl = $(".shelf-tabs");
let shelfList = [];
const SH = { s: 0, T: 0, H: 0, ws: 0, d: 0, gap: 0, tapes: [], hover: -1, tiltX: 0, tiltY: 0, mx: 0, my: 0, active: -1, drag: null, visible: false, lifts: new Map() };
function choose(tab) {
  const all = city.places.filter((p) => !p.locked);
  const recent = (p) => hoursSince(p.newest.posted ?? p.newest.seen);
  if (tab === "new") return all.filter((p) => recent(p) < 24).sort((a, b) => recent(a) - recent(b)).slice(0, 18);
  if (tab === "visa") return all.filter((p) => p.sponsor).sort((a, b) => b.roles - a.roles).slice(0, 18);
  if (tab === "most") return all.sort((a, b) => b.roles - a.roles).slice(0, 18);
  return all.sort((a, b) => recent(a) - recent(b)).slice(0, 18);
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
  stage.style.setProperty("--ws", `${SH.ws}px`);
  stage.style.setProperty("--d", `${SH.d}px`);
  stage.style.setProperty("--th", `${SH.H}px`);
}
function buildShelf(tab) {
  shelfList = choose(tab);
  if (shelfList.length < 4) shelfList = choose("all");
  measureShelf();
  const N = shelfList.length;
  const html = [];
  for (let copy = 0; copy < 3; copy++)
    shelfList.forEach((p, i) => {
      const when = p.newest.posted ?? p.newest.seen;
      html.push(`<div class="tape" data-v="${copy * N + i}">
        <div class="face spine">${logoTile(p, Math.round(SH.ws * 0.66))}<span class="spine-name">${escapeHtml(p.name)}</span><span class="label">${p.roles}</span></div>
        <div class="face cover">
          <div class="cover-top">${logoTile(p, Math.round(SH.d * 0.26))}<h3>${escapeHtml(p.name)}</h3><span class="label label-ink2">${escapeHtml(p.precision === "city" ? "London" : p.area)}</span></div>
          <div><span class="big">${p.roles}</span> <span class="label label-ink2">live roles</span></div>
          <div class="role"><span class="label label-ink2">Newest${when ? ` · ${escapeHtml(ago(when))}` : ""}</span><strong>${escapeHtml(p.newest.locked ? `${p.newest.team || "New"} role, open with a pass` : p.newest.title)}</strong></div>
          <span class="pill">Open on the map</span>
        </div>
      </div>`);
    });
  stage.innerHTML = html.join("");
  SH.tapes = $$(".tape", stage);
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
let shelfLast = performance.now();
function shelfTick(now) {
  const dt = Math.min(50, now - shelfLast) / 1000;
  shelfLast = now;
  if (SH.visible && shelfList.length) {
    const k = reduced() ? 1000 : SH.drag ? 18 : 5.2;
    SH.s += (SH.T - SH.s) * (1 - Math.exp(-k * dt));
    if (Math.abs(SH.T - SH.s) < 1e-4) SH.s = SH.T;
    const N = shelfList.length;
    const active = ((Math.round(SH.s) % N) + N) % N;
    if (active !== SH.active) {
      const dir = SH.active === -1 ? 1 : Math.sign(SH.T - SH.s) || 1;
      SH.active = active;
      const p = shelfList[active];
      const when = p.newest.posted ?? p.newest.seen;
      maskSwap(capMasks[0], escapeHtml(p.name), dir);
      maskSwap(
        capMasks[1],
        `<span class="label">${escapeHtml(`${p.roles} live roles${when ? ` · newest ${ago(when)}` : ""}${p.sponsor ? " · visa licence" : ""}`)}</span>`,
        dir,
      );
    }
    const W = shelfEl.clientWidth;
    const rect = shelfEl.getBoundingClientRect();
    const onCover = Math.abs(SH.mx - (rect.left + W / 2)) < SH.d * 0.55 && Math.abs(SH.my - (rect.top + rect.height / 2)) < SH.H * 0.55 && Math.abs(SH.T - SH.s) < 0.3;
    const ty = onCover ? ((SH.mx - (rect.left + W / 2)) / (SH.d * 0.55)) * 9 : ((SH.mx - (rect.left + W / 2)) / W) * 5;
    const tx = onCover ? (-(SH.my - (rect.top + rect.height / 2)) / (SH.H / 2)) * 6 : 0;
    SH.tiltY += (ty - SH.tiltY) * (1 - Math.exp(-7 * dt));
    SH.tiltX += (tx - SH.tiltX) * (1 - Math.exp(-7 * dt));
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
      const o = smoothstep(Math.max(0, 1 - Math.abs(r)));
      const liftTarget = SH.hover === v && Math.abs(r) > 0.5 ? 1 : 0;
      const lift = (SH.lifts.get(v) ?? 0) + (liftTarget - (SH.lifts.get(v) ?? 0)) * (1 - Math.exp(-12 * dt));
      SH.lifts.set(v, lift);
      const y = -o * 0.02 * SH.H - lift * 0.045 * SH.H;
      t.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, ${(o * 0.18 * SH.H).toFixed(2)}px) rotateZ(${(-3 * o).toFixed(2)}deg) rotateX(${(SH.tiltX * o).toFixed(2)}deg) rotateY(${(-90 * o + SH.tiltY * o).toFixed(2)}deg)`;
      t.style.zIndex = String(Math.round(100 - Math.abs(r) * 4));
      t.children[0].style.setProperty("--shade", (o * 0.5).toFixed(3));
      t.children[1].style.setProperty("--shade", ((1 - o) * 0.62).toFixed(3));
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
shelfEl.addEventListener("pointerdown", (e) => (SH.drag = { x: e.clientX, T: SH.T, moved: false }));
addEventListener("pointerup", () => {
  if (!SH.drag) return;
  const moved = SH.drag.moved;
  SH.T = Math.round(SH.T);
  setTimeout(() => (SH.drag = null), moved ? 0 : 0);
  if (!moved) SH.drag = null;
});
shelfEl.addEventListener(
  "wheel",
  (e) => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; // vertical scroll stays the page's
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
  const g = growSheet(sheet, tape.children[1].getBoundingClientRect(), { rotate: -3, radius: 14, duration: 900 });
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
document.fonts?.ready.then(() => moveThumb($('[data-tab][aria-pressed="true"]')));
moveThumb($('[data-tab][aria-pressed="true"]'));
addEventListener("resize", () => buildShelf($('[data-tab][aria-pressed="true"]').dataset.tab));

/* ---------- Reels, film, footer ---------- */
let reelsOn = !reduced();
const reels = $$(".bento video");
const reelIO = new IntersectionObserver((entries) => {
  for (const en of entries) {
    const v = en.target;
    if (en.isIntersecting) {
      if (!v.src) v.src = v.dataset.src;
      if (reelsOn) v.play().catch(() => {});
    } else v.pause();
  }
}, { rootMargin: "80px" });
reels.forEach((v) => reelIO.observe(v));
$("[data-reels]").addEventListener("click", (e) => {
  reelsOn = !reelsOn;
  e.currentTarget.textContent = reelsOn ? "Pause reels" : "Play reels";
  e.currentTarget.setAttribute("aria-pressed", String(!reelsOn));
  reels.forEach((v) => (reelsOn ? v.play().catch(() => {}) : v.pause()));
});
if (!reelsOn) $("[data-reels]").textContent = "Play reels";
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
  const video = filmSheet.querySelector("video");
  video.pause();
  const btn = $("[data-film]");
  (filmGrow ? filmGrow.close(btn.getBoundingClientRect()) : Promise.resolve()).then(() => (filmSheet.hidden = true));
}
$("[data-film-close]").addEventListener("click", closeFilm);
addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !filmSheet.hidden) closeFilm();
});
new IntersectionObserver(([en]) => en.isIntersecting && $(".lp-foot").classList.add("in"), { threshold: 0.3 }).observe($(".lp-foot"));
