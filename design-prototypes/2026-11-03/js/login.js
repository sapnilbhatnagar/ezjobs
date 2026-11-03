// Login prototype. The globe beside the form is the same map the workspace opens on: signing in
// (or exploring as a guest) widens it to the whole screen and dives into London, where it turns
// into the light map and hands over to the workspace at exactly the same camera.
import { loadCity, sound } from "./data.js";
import { createEarth, Pins, LONDON, globeZoom, rolesBounds, fitCamera, spin } from "./earth.js";
import { riseLines, maskSwap, liquidLens, reduced } from "./motion.js";

liquidLens();
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const narrow = () => innerWidth <= 860;
const SPLIT = 0.46;
const cityReady = loadCity();

const panel = narrow() ? { w: innerWidth, h: innerHeight * 0.42 } : { w: innerWidth * (1 - SPLIT), h: innerHeight };
const earth = await createEarth($("#earth"), {
  center: [LONDON.lng - 16, 30],
  zoom: globeZoom(panel.w, panel.h, narrow() ? 0.4 : 0.42),
});
const map = earth.map;
map.scrollZoom.disable();
if (!narrow()) map.setPadding({ top: 0, bottom: 0, right: 0, left: Math.round(innerWidth * SPLIT) });
const pins = new Pins(earth);
let paused = false;
let stopSpin = spin(map, { isPaused: () => paused });
riseLines($(".lg-card"), { delay: 120, step: 80 });

const city = await cityReady;
pins.setPlaces(city.places);
pins.setCity({ ...LONDON, name: "London" }, `${city.roles.toLocaleString("en-GB")} live roles`, () => arrive());
$("[data-roles]").textContent = city.roles.toLocaleString("en-GB");
$("[data-companies]").textContent = city.companies.toLocaleString("en-GB");
if (city.pulse?.posted_today) $("[data-live]").textContent = `Live · ${city.pulse.posted_today.toLocaleString("en-GB")} roles posted today`;

$("[data-spin]").addEventListener("click", (e) => {
  paused = !paused;
  e.currentTarget.textContent = paused ? "Turn globe" : "Pause globe";
  e.currentTarget.setAttribute("aria-pressed", String(paused));
});
map.getCanvas().addEventListener("pointerdown", () => {
  if (paused) return;
  paused = true;
  $("[data-spin]").textContent = "Turn globe";
  $("[data-spin]").setAttribute("aria-pressed", "true");
});

/* ---------- Modes ---------- */
const seg = $(".lg-mode");
seg.style.setProperty("--n", 2);
let mode = "login";
function setMode(next) {
  if (next === mode) return;
  const dir = next === "signup" || next === "reset" ? 1 : -1;
  mode = next;
  seg.style.setProperty("--i", next === "signup" ? 1 : 0);
  $$("[data-mode]", seg).forEach((b) => b.setAttribute("aria-selected", String(b.dataset.mode === (next === "reset" ? "login" : next))));
  maskSwap($("#lg-title .mask"), next === "signup" ? "Make room for possibility." : next === "reset" ? "Let's get you back in." : "Good to see you.", dir);
  $("[data-submit]").textContent = next === "signup" ? "Create account" : next === "reset" ? "Send recovery link" : "Log in";
  $("#password").closest(".field").hidden = next === "reset";
  $("#password").autocomplete = next === "signup" ? "new-password" : "current-password";
  $("#password").placeholder = next === "signup" ? "Any password, 6 characters or more" : "Your password";
  sound.play("tap");
}
$$("[data-mode]", seg).forEach((b) => b.addEventListener("click", () => setMode(b.dataset.mode)));
$("[data-forgot]").addEventListener("click", () => setMode("reset"));

/* ---------- Arrival ---------- */
let arriving = false;
function arrive(href = "workspace.html#arrive") {
  if (arriving) return;
  arriving = true;
  sound.play("open");
  stopSpin();
  // The workspace's own frame: the same padding it uses for its results sheet.
  const cam = fitCamera(
    rolesBounds(city.places, 0.1),
    innerWidth,
    innerHeight,
    narrow() ? { top: 90, bottom: Math.round(innerHeight * 0.46), left: 24, right: 24 } : { top: 104, bottom: 96, left: 444, right: 96 },
    13.4,
  );
  try {
    sessionStorage.setItem("ezjobs.proto.arrive", JSON.stringify({ center: cam.center, zoom: cam.zoom }));
  } catch {
    /* The workspace frames the roles itself. */
  }
  if (reduced()) return location.assign(href);
  document.body.classList.add("arriving");
  $("#earth").animate([{ clipPath: `inset(0 0 0 ${narrow() ? 0 : SPLIT * 100}%)` }, { clipPath: "inset(0 0 0 0%)" }], {
    duration: 900,
    easing: "cubic-bezier(.76,0,.18,1)",
    fill: "forwards",
  });
  map.flyTo({ center: cam.center, zoom: cam.zoom, padding: { top: 0, bottom: 0, left: 0, right: 0 }, curve: 1.5, speed: 0.9, duration: 3400, essential: true });
  map.once("moveend", () => location.assign(href));
}
$("[data-form]").addEventListener("submit", (e) => {
  e.preventDefault();
  if (mode === "reset") {
    $("[data-submit]").textContent = "Prototype: no email is sent";
    return;
  }
  arrive();
});
$("[data-guest]").addEventListener("click", (e) => {
  e.preventDefault();
  arrive();
});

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
