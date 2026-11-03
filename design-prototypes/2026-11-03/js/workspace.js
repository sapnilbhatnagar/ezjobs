// Workspace prototype (3 November 2026).
// Opening: a big satellite globe in space. Clicking the globe, or London, dives straight to the
// roles on a clean light map (framed to where the roles are, not a far-out city view).
// In the city: one search capsule, one results sheet, one company sheet, a few map tools.
import { loadCity, companyRoles, roleDetail, searchRoles, ago, isNew, hoursSince, pay, workplace, escapeHtml, logoTile, lockIcon, sound } from "./data.js";
import { createEarth, Pins, LONDON, CITY_ZOOM, globeZoom, rolesBounds, fitCamera, spin } from "./earth.js";
import { maskSwap, riseLines, growSheet, liquidLens, reduced } from "./motion.js";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const body = document.body;
const phone = () => innerWidth <= 760;
liquidLens();

const store = {
  get(k, d) {
    try {
      return JSON.parse(localStorage.getItem(`ezjobs.proto.${k}`)) ?? d;
    } catch {
      return d;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(`ezjobs.proto.${k}`, JSON.stringify(v));
    } catch {
      /* The prototype keeps it for this visit. */
    }
  },
};
const state = {
  places: [],
  city: null,
  mode: "companies",
  sort: "roles",
  query: "",
  filters: { posted: 0, sponsor: false },
  selected: null,
  roles: [],
  saved: store.get("saved", []),
  tracker: store.get("tracker", []),
  examples: false,
  spinPaused: false,
  view: "map",
};

const ICON = {
  bookmark: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M7 4h10v16l-5-3.5L7 20z"/></svg>`,
  star: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="m12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/></svg>`,
  globe: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18"/></svg>`,
  portal: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7"/></svg>`,
  close: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>`,
};

// Module state used before the first await finishes.
let listLimit = 40,
  rolesToken = 0,
  orbitLayout = null,
  orbitEl = null,
  detailRole = null,
  detailSheet = null,
  detailFrom = null,
  filterPop = null,
  toastTimer = 0,
  tour = null,
  typing = 0;

/* ---------- Start ---------- */
const hash = location.hash;
const arriving = hash === "#arrive" || hash.startsWith("#company=");
const cityReady = loadCity();
const W = innerWidth,
  H = innerHeight;
const gz = globeZoom(W, H, phone() ? 0.4 : 0.45);
const globePadding = () => (phone() ? { top: 0, bottom: Math.round(innerHeight * 0.34), left: 0, right: 0 } : { top: 0, bottom: 0, left: Math.round(innerWidth * 0.3), right: 0 });

let stopSpin = () => {};
const earth = await createEarth($("#earth"), {
  center: [LONDON.lng - 22, 26],
  zoom: gz,
  onZoom: (z) => setStage(z >= CITY_ZOOM - 0.3 ? "city" : "globe"),
});
const map = earth.map;
map.setPadding(globePadding());
const pins = new Pins(earth, {
  onPlace: (place) => (place.locked ? openPaywall() : selectCompany(place)),
  onGroup: (group) => {
    sound.play("tap");
    map.easeTo({ center: [group.lng, group.lat], zoom: Math.min(17, map.getZoom() + 1.8), duration: reduced() ? 0 : 750 });
  },
});

state.city = await cityReady;
state.places = state.city.places;
pins.setPlaces(state.places);
const pulse = state.city.pulse;
$("[data-live]").textContent = pulse?.posted_today ? `Live · ${pulse.posted_today.toLocaleString("en-GB")} roles posted today` : "Live from employer hiring feeds";
$("[data-city-line]").textContent = `London is live: ${state.city.roles.toLocaleString("en-GB")} roles at ${state.city.companies.toLocaleString("en-GB")} companies, all posted in the last 21 days.`;
$("[data-count-roles]").textContent = state.city.roles.toLocaleString("en-GB");
$("[data-count-companies]").textContent = state.city.companies.toLocaleString("en-GB");
const checked = pulse?.checked_at ? ago(pulse.checked_at) : null;
$("[data-checked]").textContent = state.city.live ? `Live · checked ${checked ?? "just now"}` : "Snapshot";
pins.setCity({ ...LONDON, name: "London" }, `${state.city.roles.toLocaleString("en-GB")} live roles · Dive in`, dive);
riseLines($(".ws-intro"), { delay: 200 });
// A search typed on the landing page opens here, on the Roles tab.
const handedQuery = new URLSearchParams(location.search).get("q");
if (handedQuery) {
  $("#q").value = handedQuery;
  state.query = handedQuery;
  state.mode = "roles";
  setSeg($('[data-mode="roles"]').closest(".seg"), 1);
  $("[data-sort]").hidden = true;
}
renderList();
syncTrackedCount();

if (arriving) {
  // Arriving from login: continue from the exact camera its dive ended on.
  let handed = null;
  try {
    handed = JSON.parse(sessionStorage.getItem("ezjobs.proto.arrive") ?? "null");
    sessionStorage.removeItem("ezjobs.proto.arrive");
  } catch {
    handed = null;
  }
  map.jumpTo({ ...(handed?.center ? handed : cityCamera()), padding: { top: 0, bottom: 0, left: 0, right: 0 } });
  setStage("city");
  const id = hash.startsWith("#company=") ? decodeURIComponent(hash.slice(9)) : null;
  const place = id && state.places.find((p) => p.id === id && !p.locked);
  if (place) setTimeout(() => selectCompany(place), 450);
} else {
  stopSpin = spin(map, { isPaused: () => state.spinPaused || body.dataset.stage !== "globe" });
}

/* ---------- Stage: globe or city ---------- */
function setStage(stage) {
  if (body.dataset.stage === stage) return;
  body.dataset.stage = stage;
  if (stage === "city") sound.play("open");
}
function cityCamera() {
  const pad = phone()
    ? { top: 90, bottom: Math.round(innerHeight * 0.46), left: 24, right: 24 }
    : { top: 104, bottom: 96, left: 392 + 16 + 36, right: 96 };
  return fitCamera(rolesBounds(state.places, 0.1), innerWidth, innerHeight, pad, 13.4);
}
function dive() {
  if (!state.places.length) return;
  closeCompany(false);
  sound.play("open");
  const cam = cityCamera();
  map.flyTo({
    center: cam.center,
    zoom: cam.zoom,
    padding: { top: 0, bottom: 0, left: 0, right: 0 },
    pitch: 0,
    bearing: 0,
    curve: 1.5,
    speed: 0.9,
    duration: reduced() ? 0 : 3600,
    essential: true,
  });
}
function toGlobe() {
  closeCompany(false);
  stopTour();
  map.flyTo({
    center: [LONDON.lng - 22, 26],
    zoom: gz,
    padding: globePadding(),
    pitch: 0,
    bearing: 0,
    curve: 1.5,
    duration: reduced() ? 0 : 3000,
    essential: true,
  });
  stopSpin();
  stopSpin = spin(map, { isPaused: () => state.spinPaused || body.dataset.stage !== "globe" });
}
map.on("click", () => {
  if (body.dataset.stage === "globe") dive();
});
$("[data-dive]").addEventListener("click", dive);
$("[data-spin]").addEventListener("click", (e) => {
  state.spinPaused = !state.spinPaused;
  e.currentTarget.textContent = state.spinPaused ? "Turn globe" : "Pause globe";
  e.currentTarget.setAttribute("aria-pressed", String(state.spinPaused));
});
// Any touch of the globe stops it turning, as in the product; the button turns it again.
["mousedown", "touchstart", "wheel"].forEach((ev) =>
  map.getCanvas().addEventListener(
    ev,
    () => {
      if (body.dataset.stage !== "globe" || state.spinPaused) return;
      state.spinPaused = true;
      const b = $("[data-spin]");
      b.textContent = "Turn globe";
      b.setAttribute("aria-pressed", "true");
    },
    { passive: true },
  ),
);

/* ---------- Results ---------- */
function visiblePlaces() {
  const q = state.query.trim().toLowerCase();
  let list = state.places.filter((p) => {
    if (state.filters.sponsor && !p.sponsor) return false;
    if (state.filters.posted && hoursSince(p.newest.posted ?? p.newest.seen) > state.filters.posted * 24) return false;
    if (!q) return true;
    return (!p.locked && p.name.toLowerCase().includes(q)) || (!p.newest.locked && p.newest.title.toLowerCase().includes(q)) || (p.area ?? "").toLowerCase().includes(q);
  });
  // Open companies come first: what you can act on now, then what a pass opens.
  list = list.sort(
    (a, b) =>
      Number(a.locked) - Number(b.locked) ||
      (state.sort === "newest" ? hoursSince(a.newest.posted ?? a.newest.seen) - hoursSince(b.newest.posted ?? b.newest.seen) : b.roles - a.roles),
  );
  return list;
}
async function renderList() {
  const list = $("[data-list]");
  if (state.mode === "companies") {
    const places = visiblePlaces();
    pins.setPlaces(places.length ? places : state.places);
    const firstLocked = places.findIndex((p) => p.locked);
    const lockedCount = places.filter((p) => p.locked).length;
    list.innerHTML = places.length
      ? places
          .slice(0, listLimit)
          .map((p, i) => {
            const when = p.newest.posted ?? p.newest.seen;
            const divider =
              i === firstLocked && i > 0
                ? `<li class="list-divider"><span class="label label-ink2">${lockedCount} more ${lockedCount === 1 ? "company" : "companies"} on a pass</span><button type="button" class="btn btn-sm btn-ghost" data-unlock-inline>See plans</button></li>`
                : "";
            return `${divider}<li><button type="button" class="result ${p.locked ? "is-locked" : ""} ${state.selected?.key === p.key ? "is-selected" : ""}" data-key="${escapeHtml(p.key)}" style="--i:${Math.min(i, 14)}">
              ${logoTile(p, 44)}
              <span class="result-main">
                <strong>${escapeHtml(p.name)}</strong>
                <span class="role-line">${p.locked || p.newest.locked ? `${lockIcon(11)} ${escapeHtml(p.newest.team ? `${p.newest.team} role` : "Newest role")}` : escapeHtml(p.newest.title)}</span>
                <span class="label label-ink2">${escapeHtml(when ? `Newest ${ago(when)}` : "Date not listed")}</span>
              </span>
              <span class="result-side"><span class="count-pill">${p.roles} ${p.roles === 1 ? "role" : "roles"}</span>${isNew(when) ? '<span class="new-pill">New</span>' : ""}</span>
            </button></li>`;
          })
          .join("") + (places.length > listLimit ? `<li class="list-more"><button type="button" class="btn btn-sm btn-ghost" data-more>Show ${Math.min(40, places.length - listLimit)} more</button></li>` : "")
      : `<li class="list-empty">No companies match. Try a broader search.</li>`;
    $$("[data-key]", list).forEach((el) =>
      el.addEventListener("click", () => {
        const place = state.places.find((p) => p.key === el.dataset.key);
        if (place) place.locked ? openPaywall() : selectCompany(place);
      }),
    );
    $("[data-unlock-inline]", list)?.addEventListener("click", openPaywall);
    $("[data-more]", list)?.addEventListener("click", () => {
      listLimit += 40;
      renderList();
    });
    return;
  }
  const token = ++rolesToken;
  list.innerHTML = Array.from({ length: 6 }, () => '<li class="skeleton"></li>').join("");
  try {
    const { roles: found } = await searchRoles(state.query.trim());
    if (token !== rolesToken) return;
    // Titles that contain the words come first (the product reads intent the same way), then
    // open roles before locked ones; each group keeps the catalogue's own order.
    const words = state.query.toLowerCase().split(/\s+/).filter((w) => w.length > 1);
    const score = (r) => (r.locked ? 0 : words.filter((w) => r.title.toLowerCase().includes(w)).length);
    const roles = [...found].sort((a, b) => score(b) - score(a) || Number(a.locked) - Number(b.locked));
    list.innerHTML = roles.length
      ? roles
          .map(
            (r, i) => `<li><button type="button" class="result ${r.locked ? "is-locked" : ""}" data-role="${escapeHtml(r.id)}" style="--i:${Math.min(i, 14)}">
              ${logoTile(r.company, 44)}
              <span class="result-main">
                <strong class="${r.locked ? "blurred" : ""}">${escapeHtml(r.title)}</strong>
                <span class="role-line">${escapeHtml(r.company.locked ? "Locked company" : r.company.name)}${pay(r) ? ` · ${escapeHtml(pay(r))}` : ""}</span>
                <span class="label label-ink2">${escapeHtml([r.team, workplace(r), r.posted ? ago(r.posted) : null].filter(Boolean).join(" · "))}</span>
              </span>
              <span class="result-side">${isNew(r.posted) ? '<span class="new-pill">New</span>' : ""}</span>
            </button></li>`,
          )
          .join("")
      : `<li class="list-empty">No roles match yet.</li>`;
    $$("[data-role]", list).forEach((el) =>
      el.addEventListener("click", () => {
        const role = roles.find((r) => r.id === el.dataset.role);
        if (!role) return;
        if (role.locked) return openPaywall();
        openDetail(role, el);
      }),
    );
  } catch {
    if (token === rolesToken) list.innerHTML = `<li class="list-empty">Roles could not load. Check the connection and try again.</li>`;
  }
}
function setSeg(seg, index) {
  seg.style.setProperty("--i", index);
  seg.style.setProperty("--n", seg.querySelectorAll("button").length);
  seg.querySelectorAll("button").forEach((b, i) => b.setAttribute("aria-selected", String(i === index)));
}
$$(".seg").forEach((seg) => setSeg(seg, seg.querySelector('[aria-selected="true"]') ? [...seg.querySelectorAll("button")].findIndex((b) => b.getAttribute("aria-selected") === "true") : 0));
$$("[data-mode]").forEach((btn, i) =>
  btn.addEventListener("click", () => {
    state.mode = btn.dataset.mode;
    setSeg(btn.closest(".seg"), i);
    $("[data-sort]").hidden = state.mode !== "companies";
    sound.play("tap");
    renderList();
  }),
);
$("[data-sort]").addEventListener("click", (e) => {
  state.sort = state.sort === "roles" ? "newest" : "roles";
  e.currentTarget.textContent = state.sort === "roles" ? "Most roles" : "Newest";
  e.currentTarget.setAttribute("aria-label", `Sort by ${state.sort === "roles" ? "most roles" : "newest"}`);
  renderList();
});
$("#q").addEventListener("input", (e) => {
  clearTimeout(typing);
  typing = setTimeout(() => {
    state.query = e.target.value;
    listLimit = 40;
    renderList();
    if (body.dataset.stage === "globe" && state.query) dive();
  }, 220);
});
$("[data-search]").addEventListener("submit", (e) => {
  e.preventDefault();
  $("#q").blur();
});

/* ---------- Filters ---------- */
$("[data-filters]").addEventListener("click", (e) => {
  const btn = e.currentTarget;
  if (filterPop) return closeFilters();
  filterPop = document.createElement("div");
  filterPop.className = "ws-layers glass ws-filter-pop";
  filterPop.setAttribute("role", "dialog");
  filterPop.setAttribute("aria-label", "Filters");
  const r = btn.getBoundingClientRect();
  filterPop.style.cssText = `top:${r.bottom + 10}px;left:${Math.max(12, r.right - 240)}px;right:auto;bottom:auto;width:240px`;
  const opt = (days, label) => `<button type="button" role="menuitemradio" aria-checked="${state.filters.posted === days}" data-posted="${days}">${label}</button>`;
  filterPop.innerHTML = `<span class="label label-ink2">Posted within</span>${opt(0, "Any time, last 21 days")}${opt(1, "24 hours")}${opt(3, "3 days")}${opt(7, "7 days")}
    <span class="label label-ink2">Employers</span><button type="button" role="menuitemcheckbox" aria-checked="${state.filters.sponsor}" data-sponsor>Licensed visa sponsors only</button>`;
  document.body.append(filterPop);
  btn.setAttribute("aria-expanded", "true");
  filterPop.querySelectorAll("[data-posted]").forEach((b) =>
    b.addEventListener("click", () => {
      state.filters.posted = Number(b.dataset.posted);
      applyFilters();
    }),
  );
  filterPop.querySelector("[data-sponsor]").addEventListener("click", () => {
    state.filters.sponsor = !state.filters.sponsor;
    applyFilters();
  });
});
function closeFilters() {
  filterPop?.remove();
  filterPop = null;
  $("[data-filters]").setAttribute("aria-expanded", "false");
}
function applyFilters() {
  closeFilters();
  const chips = [];
  if (state.filters.posted) chips.push(["posted", `Posted within ${state.filters.posted === 1 ? "24 hours" : `${state.filters.posted} days`}`]);
  if (state.filters.sponsor) chips.push(["sponsor", "Visa sponsors"]);
  const holder = $("[data-chips]");
  holder.hidden = !chips.length;
  holder.innerHTML = chips.map(([k, t]) => `<button type="button" class="ws-chip" data-chip="${k}" aria-label="Remove filter: ${t}">${t}${ICON.close}</button>`).join("");
  holder.querySelectorAll("[data-chip]").forEach((c) =>
    c.addEventListener("click", () => {
      if (c.dataset.chip === "posted") state.filters.posted = 0;
      else state.filters.sponsor = false;
      applyFilters();
    }),
  );
  const count = $(".ws-filter-count");
  count.hidden = !chips.length;
  count.textContent = String(chips.length);
  listLimit = 40;
  renderList();
}

/* ---------- Company ---------- */
async function selectCompany(place, { fly = true } = {}) {
  if (body.dataset.stage === "globe" && fly) setStage("city");
  sound.play("open");
  const same = state.selected?.key === place.key;
  state.selected = place;
  body.classList.add("has-company");
  pins.select(place.key);
  $$(".result.is-selected").forEach((el) => el.classList.remove("is-selected"));
  $(`.result[data-key="${CSS.escape(place.key)}"]`)?.classList.add("is-selected");
  const sheet = $("[data-company]");
  sheet.hidden = false;
  sheet.classList.remove("is-leaving");
  if (phone()) sheet.style.setProperty("--sheet-y", "46%");
  $("[data-company-logo]").innerHTML = logoTile(place, 56);
  maskSwap($("#company-name .mask"), escapeHtml(place.name), 1);
  $("[data-company-place]").textContent = place.precision === "city" ? "London · city-wide position" : `${place.area} · approximate office`;
  $("[data-company-count]").textContent = String(place.roles);
  const when = place.newest.posted ?? place.newest.seen;
  $("[data-company-newest]").textContent = when ? ago(when) : "not listed";
  $("[data-company-sponsor]").hidden = !place.sponsor;
  const links = [];
  if (place.careers) links.push(`<a class="btn btn-sm btn-ghost" href="${escapeHtml(place.careers)}" target="_blank" rel="noopener noreferrer">${ICON.portal}Job portal</a>`);
  if (place.website && !/greenhouse|ashby|lever|smartrecruiters|workable|recruitee|teamtailor|bamboohr/i.test(place.website))
    links.push(`<a class="btn btn-sm btn-ghost" href="${escapeHtml(place.website)}" target="_blank" rel="noopener noreferrer">${ICON.globe}Website</a>`);
  $("[data-company-links]").innerHTML = links.join("");
  $("[data-company-note]").textContent =
    place.precision === "city"
      ? "City-wide hiring: the pin is a stable browsing position in London, not a confirmed office."
      : "The pin marks the office area from the employer's posting.";
  if (fly) flyToCompany(place);
  if (same && state.roles.length) return;
  removeOrbit();
  state.roles = [];
  $("[data-roles]").innerHTML = Array.from({ length: 5 }, () => '<li class="skeleton"></li>').join("");
  try {
    const { roles } = await companyRoles(place.id);
    if (state.selected?.key !== place.key) return;
    state.roles = roles.sort((a, b) => Number(a.locked) - Number(b.locked) || hoursSince(a.posted ?? a.seen) - hoursSince(b.posted ?? b.seen));
    renderRoles();
    buildOrbit();
  } catch {
    $("[data-roles]").innerHTML = `<li class="list-empty">Roles could not load. Try again in a moment.</li>`;
  }
}
function companyOffset() {
  if (phone()) return [0, -Math.round(innerHeight * 0.24)];
  const left = 16 + 392 + 12,
    right = innerWidth - 472 - 56 - 16;
  const width = right - left;
  const x = width >= 2 * (250 + 58) + 120 ? (left + right) / 2 : Math.max(left + 70, right - (250 + 58 + 24));
  return [Math.round(x - innerWidth / 2), 40];
}
function flyToCompany(place) {
  stopSpin();
  const z = map.getZoom();
  const target = place.precision === "city" ? 15 : 15.8;
  map.flyTo({
    center: [place.lng, place.lat],
    zoom: Math.max(z, target),
    pitch: phone() ? 0 : 42,
    bearing: phone() ? 0 : -12,
    offset: companyOffset(),
    padding: { top: 0, bottom: 0, left: 0, right: 0 },
    curve: 1.42,
    speed: 1.3,
    duration: reduced() ? 0 : z < CITY_ZOOM ? 3200 : 1600,
    essential: true,
  });
}
function roleRow(r, i) {
  const meta = [r.team, workplace(r), pay(r)].filter(Boolean).join(" · ");
  const saved = state.saved.some((s) => s.id === r.id);
  const picked = state.tracker.some((t) => t.id === r.id);
  return `<li class="role-row ${r.locked ? "is-locked" : ""}" style="--i:${Math.min(i, 12)}">
    <button type="button" class="role-open" data-open="${escapeHtml(r.id)}" aria-label="${escapeHtml(r.locked ? "Locked role. See plans to unlock" : `Open ${r.title}`)}">
      <strong class="${r.locked ? "blurred" : ""}">${escapeHtml(r.title)}</strong>
      <span class="role-meta">${escapeHtml(meta || "Details in the posting")}</span>
      <span class="label label-ink2">${escapeHtml(r.posted ? `Posted ${ago(r.posted)}` : r.seen ? `Spotted ${ago(r.seen)}` : "Date not listed")}${isNew(r.posted) ? " · New" : ""}</span>
    </button>
    <span class="role-actions">
      ${
        r.locked
          ? `<button type="button" class="btn btn-sm btn-ghost" data-unlock>${lockIcon(14)}Unlock</button>`
          : `<button type="button" class="icon-btn" data-save="${escapeHtml(r.id)}" aria-pressed="${saved}" aria-label="${saved ? "Remove from saved" : "Save role"}">${ICON.bookmark}</button>
             <button type="button" class="icon-btn" data-pick="${escapeHtml(r.id)}" aria-pressed="${picked}" aria-label="${picked ? "In your tracker" : "Make Top pick"}">${ICON.star}</button>
             ${r.url ? `<a class="btn btn-sm btn-primary" href="${escapeHtml(r.url)}" target="_blank" rel="noopener noreferrer" aria-label="Apply for ${escapeHtml(r.title)} on the employer's site">Apply</a>` : ""}`
      }
    </span>
  </li>`;
}
function renderRoles() {
  const list = $("[data-roles]");
  list.innerHTML = state.roles.length ? state.roles.map(roleRow).join("") : `<li class="list-empty">No open roles listed right now.</li>`;
  bindRoleActions(list);
}
function bindRoleActions(root) {
  $$("[data-open]", root).forEach((el) =>
    el.addEventListener("click", () => {
      const role = state.roles.find((r) => r.id === el.dataset.open);
      if (!role) return;
      role.locked ? openPaywall() : openDetail(role, el.closest(".role-row") ?? el);
    }),
  );
  $$("[data-save]", root).forEach((el) => el.addEventListener("click", () => toggleSave(findRole(el.dataset.save), el)));
  $$("[data-pick]", root).forEach((el) => el.addEventListener("click", () => togglePick(findRole(el.dataset.pick), el)));
  $$("[data-unlock]", root).forEach((el) => el.addEventListener("click", openPaywall));
}
const findRole = (id) => state.roles.find((r) => r.id === id) ?? detailRole;
function closeCompany(animate = true) {
  if (!state.selected) return;
  state.selected = null;
  state.roles = [];
  body.classList.remove("has-company");
  pins.select(null);
  removeOrbit();
  $$(".result.is-selected").forEach((el) => el.classList.remove("is-selected"));
  const sheet = $("[data-company]");
  if (!animate || reduced()) {
    sheet.hidden = true;
  } else {
    sheet.classList.add("is-leaving");
    setTimeout(() => {
      if (!state.selected) sheet.hidden = true;
    }, 320);
  }
  if (map.getPitch() > 0) map.easeTo({ pitch: 0, bearing: 0, duration: reduced() ? 0 : 700 });
  sound.play("close");
}
$("[data-close-company]").addEventListener("click", () => closeCompany());

/* ---------- Role cards fanned out beside the chosen pin ---------- */
function removeOrbit() {
  orbitEl?.remove();
  orbitEl = null;
  orbitLayout = null;
}
function buildOrbit() {
  removeOrbit();
  const place = state.selected;
  if (!place || phone() || !state.roles.length) return;
  const items = state.roles.slice(0, 5).map((r) => ({ kind: "role", r }));
  if (state.roles.length > 5 || place.roles > 5) items.push({ kind: "more" });
  orbitEl = document.createElement("div");
  orbitEl.className = "orbit";
  orbitEl.setAttribute("role", "group");
  orbitEl.setAttribute("aria-label", `${place.name} roles on the map`);
  earth.overlay.append(orbitEl);
  layoutOrbit(items);
  positionOrbit();
}
function layoutOrbit(items) {
  const p = pins.point(state.selected);
  // The open map: right of the results, left of the map tools beside the company sheet.
  const spanL = ($("#results").getBoundingClientRect().right || 408) + 12,
    spanR = ($(".ws-tools").getBoundingClientRect().left || innerWidth - 530) - 16;
  const GAP = 58,
    ROW = 68,
    Wc = Math.min(250, Math.max(spanR - p.x, p.x - spanL) - GAP - 8);
  if (Wc < 180) return;
  const roomR = spanR - p.x - GAP - Wc,
    roomL = p.x - spanL - GAP - Wc;
  const both = roomR > 0 && roomL > 0;
  const sides = items.map((_, i) => (both ? (i % 2 ? "l" : "r") : roomR >= roomL ? "r" : "l"));
  const counts = { l: sides.filter((s) => s === "l").length, r: sides.filter((s) => s === "r").length };
  const seen = { l: 0, r: 0 };
  const placed = items.map((item, i) => {
    const s = sides[i];
    const row = seen[s]++;
    const y = (row - (counts[s] - 1) / 2) * ROW;
    const x = (s === "r" ? GAP : -GAP - Wc) + (s === "r" ? 1 : -1) * Math.abs(y) * 0.16;
    return { item, x, y, s, i };
  });
  orbitLayout = placed;
  const links = placed
    .map(({ x, y, s }) => {
      const ax = s === "r" ? x : x + Wc;
      return `<path d="M0 0 C ${(ax * 0.55).toFixed(1)} 0, ${(ax * 0.45).toFixed(1)} ${y.toFixed(1)}, ${ax.toFixed(1)} ${y.toFixed(1)}"/>`;
    })
    .join("");
  orbitEl.style.setProperty("--w", `${Wc}px`);
  orbitEl.innerHTML =
    `<svg width="1" height="1" aria-hidden="true">${links}</svg>` +
    placed
      .map(({ item, x, y, i }) => {
        const style = `style="left:${x}px;top:${y}px;--i:${i};--fx:${-x - Wc / 2}px;--fy:${-y}px"`;
        if (item.kind === "more")
          return `<button type="button" class="orbit-card more" ${style} data-orbit-more><strong>See all ${state.selected.roles} roles</strong><span>In the company sheet</span></button>`;
        const r = item.r;
        const line = [r.team, pay(r) ?? workplace(r), r.posted ? ago(r.posted) : null].filter(Boolean).join(" · ");
        return `<button type="button" class="orbit-card" ${style} data-orbit="${escapeHtml(r.id)}" aria-label="${escapeHtml(r.locked ? "Locked role. See plans" : `Open ${r.title}`)}">
          <strong class="${r.locked ? "blurred" : ""}">${escapeHtml(r.title)}</strong><span>${escapeHtml(line)}</span></button>`;
      })
      .join("");
  $$("[data-orbit]", orbitEl).forEach((el) =>
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      const r = state.roles.find((x) => x.id === el.dataset.orbit);
      if (r) r.locked ? openPaywall() : openDetail(r, el);
    }),
  );
  $("[data-orbit-more]", orbitEl)?.addEventListener("click", (e) => {
    e.stopPropagation();
    $("[data-company-body]").scrollTo({ top: 0, behavior: "smooth" });
    $("[data-company]").focus();
  });
}
function positionOrbit() {
  if (!orbitEl || !state.selected) return;
  const p = pins.point(state.selected);
  orbitEl.style.transform = `translate3d(${p.x}px, ${p.y}px, 0)`;
  orbitEl.hidden = map.getZoom() < 12 || map.isMoving();
}
map.on("move", positionOrbit);
map.on("moveend", () => {
  if (state.selected && orbitEl && !orbitLayout) buildOrbit();
  if (state.selected && orbitEl) {
    orbitEl.hidden = false;
    // Re-lay the cards once the camera settles, so they always fit the open map.
    const items = state.roles.slice(0, 5).map((r) => ({ kind: "role", r }));
    if (state.roles.length > 5 || state.selected.roles > 5) items.push({ kind: "more" });
    layoutOrbit(items);
    positionOrbit();
  }
});

/* ---------- Role detail: grows out of the row you tapped ---------- */
async function openDetail(role, fromEl) {
  detailRole = role;
  detailFrom = fromEl;
  sound.play("open");
  const wrap = $("[data-detail]");
  wrap.hidden = false;
  const sheet = $("[data-detail-sheet]");
  $("[data-detail-logo]").innerHTML = logoTile(role.company?.name ? role.company : state.selected, 52);
  $("[data-detail-company]").textContent = role.company?.name ?? state.selected?.name ?? "";
  $("[data-detail-title]").textContent = role.title;
  const facts = [
    ["Team", role.team],
    ["Workplace", workplace(role)],
    ["Pay", pay(role)],
    ["Posted", role.posted ? ago(role.posted) : role.seen ? `Spotted ${ago(role.seen)}` : null],
  ].filter(([, v]) => v);
  $("[data-detail-facts]").innerHTML = facts.map(([k, v]) => `<span class="fact"><span class="label">${k}</span>${escapeHtml(v)}</span>`).join("");
  const saved = state.saved.some((s) => s.id === role.id);
  const picked = state.tracker.some((t) => t.id === role.id);
  $("[data-detail-actions]").innerHTML = `${role.url ? `<a class="btn btn-primary" href="${escapeHtml(role.url)}" target="_blank" rel="noopener noreferrer">Apply on the employer's site</a>` : ""}
    <button type="button" class="btn btn-ghost" data-detail-save aria-pressed="${saved}">${ICON.bookmark}${saved ? "Saved" : "Save"}</button>
    <button type="button" class="btn btn-ghost" data-detail-pick aria-pressed="${picked}">${ICON.star}${picked ? "In your tracker" : "Make Top pick"}</button>`;
  $("[data-detail-save]").addEventListener("click", (e) => toggleSave(role, e.currentTarget));
  $("[data-detail-pick]").addEventListener("click", (e) => togglePick(role, e.currentTarget));
  $("[data-detail-body]").innerHTML = '<div class="skeleton"></div><div class="skeleton" style="margin-top:10px"></div>';
  detailSheet = growSheet(sheet, fromEl.getBoundingClientRect(), { radius: 20, duration: 760 });
  riseLines(sheet, { delay: 320, step: 60 });
  sheet.querySelector(".close").focus({ preventScroll: true });
  try {
    const result = await roleDetail(role.id);
    if (detailRole !== role) return;
    if (result.locked) {
      closeDetail();
      return openPaywall();
    }
    const text = (result.role.description || "").trim();
    $("[data-detail-body]").innerHTML = text
      ? `<p class="lede">From the employer's posting. Opening it never marks the role as applied.</p>${escapeHtml(text.slice(0, 6000))}`
      : `<p class="lede">The employer has not published a description we can show. Their posting has the details.</p>`;
  } catch {
    $("[data-detail-body]").innerHTML = `<p class="lede">The description could not load. The employer's posting has the details.</p>`;
  }
}
function closeDetail() {
  const wrap = $("[data-detail]");
  if (wrap.hidden) return;
  sound.play("close");
  const from = detailFrom?.isConnected ? detailFrom.getBoundingClientRect() : null;
  const done = () => {
    wrap.hidden = true;
    detailRole = null;
    if (detailFrom?.isConnected) detailFrom.querySelector?.("button")?.focus?.({ preventScroll: true });
  };
  if (detailSheet && from) detailSheet.close(from).then(done);
  else done();
}
$$("[data-close-detail]").forEach((el) => el.addEventListener("click", closeDetail));

/* ---------- Save, Top pick, tracker ---------- */
function toast(text, action) {
  const t = $("[data-toast]");
  t.hidden = false;
  t.style.animation = "none";
  void t.offsetWidth;
  t.style.animation = "";
  $("[data-toast-text]").textContent = text;
  const btn = $("[data-toast-action]");
  btn.hidden = !action;
  if (action) {
    btn.textContent = action.label;
    btn.onclick = () => {
      t.hidden = true;
      action.run();
    };
  }
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.hidden = true), 4200);
}
const brief = (r) => ({ id: r.id, title: r.title, url: r.url, company: r.company?.name ? r.company : { id: state.selected?.id, name: state.selected?.name, website: state.selected?.website } });
function toggleSave(role, el) {
  if (!role) return;
  const has = state.saved.some((s) => s.id === role.id);
  state.saved = has ? state.saved.filter((s) => s.id !== role.id) : [...state.saved, brief(role)];
  store.set("saved", state.saved);
  sound.play(has ? "close" : "save");
  syncButtons(role.id);
  toast(has ? "Removed from saved" : "Saved to your shortlist", { label: "Undo", run: () => toggleSave(role) });
}
function togglePick(role, el) {
  if (!role) return;
  const has = state.tracker.some((t) => t.id === role.id);
  if (has) {
    toast("Already in your tracker. Remove it there if you need to.", { label: "View", run: () => setView("tracker") });
    return;
  }
  state.tracker = [...state.tracker, { ...brief(role), stage: "Prioritised", at: new Date().toISOString() }];
  if (!state.saved.some((s) => s.id === role.id)) state.saved = [...state.saved, brief(role)];
  store.set("tracker", state.tracker);
  store.set("saved", state.saved);
  sound.play("save");
  syncButtons(role.id);
  syncTrackedCount();
  toast("Top pick added to your tracker, at Prioritised", { label: "View", run: () => setView("tracker") });
}
function syncButtons(id) {
  const saved = state.saved.some((s) => s.id === id);
  const picked = state.tracker.some((t) => t.id === id);
  $$(`[data-save="${CSS.escape(id)}"]`).forEach((b) => {
    b.setAttribute("aria-pressed", String(saved));
    b.setAttribute("aria-label", saved ? "Remove from saved" : "Save role");
  });
  $$(`[data-pick="${CSS.escape(id)}"]`).forEach((b) => b.setAttribute("aria-pressed", String(picked)));
  const ds = $("[data-detail-save]");
  if (ds && detailRole?.id === id) {
    ds.setAttribute("aria-pressed", String(saved));
    ds.lastChild.textContent = saved ? "Saved" : "Save";
  }
  const dp = $("[data-detail-pick]");
  if (dp && detailRole?.id === id) {
    dp.setAttribute("aria-pressed", String(picked));
    dp.lastChild.textContent = picked ? "In your tracker" : "Make Top pick";
  }
}
function syncTrackedCount() {
  const c = $("[data-tracked]");
  c.hidden = !state.tracker.length;
  c.textContent = String(state.tracker.length);
}
const STAGES = [
  ["Prioritised", "#1d1d1f"],
  ["Preparing", "#b45309"],
  ["Applied", "#0e7490"],
  ["Interview", "#6d28d9"],
  ["Offer", "#15803d"],
];
function renderBoard() {
  const cards = state.examples
    ? [
        ...state.tracker,
        { id: "ex1", title: "Senior Product Designer", company: { name: "Example studio" }, stage: "Applied", example: true },
        { id: "ex2", title: "Data Analyst", company: { name: "Example fintech" }, stage: "Interview", example: true },
        { id: "ex3", title: "Frontend Engineer", company: { name: "Example scale-up" }, stage: "Preparing", example: true },
      ]
    : state.tracker;
  $("[data-board]").innerHTML = STAGES.map(([stage, colour]) => {
    const here = cards.filter((c) => c.stage === stage);
    return `<section class="column" style="--c:${colour}" aria-label="${stage}">
      <header><i aria-hidden="true"></i>${stage}<span class="label">${here.length}</span></header>
      ${
        here.length
          ? here
              .map(
                (c, i) => `<article class="track-card" style="--i:${i}">
            ${logoTile(c.company, 34)}
            <div><strong>${escapeHtml(c.title)}</strong><span>${escapeHtml(c.company?.name ?? "")}</span></div>
            ${c.example ? '<span class="label label-ink2">Example</span>' : `<span class="label label-ink2">Added ${escapeHtml(ago(c.at) ?? "")}</span>`}
          </article>`,
              )
              .join("")
          : `<p class="empty">${stage === "Prioritised" ? "Make a role a Top pick and it lands here." : "Nothing here yet."}</p>`
      }
    </section>`;
  }).join("");
}
function setView(view) {
  if (state.view === view) return;
  state.view = view;
  const seg = $(".ws-right .seg");
  setSeg(seg, view === "map" ? 0 : 1);
  const tracker = $("[data-tracker]");
  sound.play(view === "map" ? "close" : "open");
  if (view === "tracker") {
    if (body.dataset.stage === "globe") dive();
    renderBoard();
    tracker.hidden = false;
    tracker.classList.remove("is-leaving");
    body.classList.add("tracker-on");
  } else {
    body.classList.remove("tracker-on");
    tracker.classList.add("is-leaving");
    setTimeout(() => {
      if (state.view === "map") tracker.hidden = true;
    }, 340);
  }
}
$$("[data-view]").forEach((b) => b.addEventListener("click", () => setView(b.dataset.view)));
$("[data-examples]").addEventListener("click", (e) => {
  state.examples = !state.examples;
  e.currentTarget.textContent = state.examples ? "Hide examples" : "Preview with examples";
  renderBoard();
});

/* ---------- Tools ---------- */
$$("[data-zoom]").forEach((b) => b.addEventListener("click", () => map.easeTo({ zoom: map.getZoom() + Number(b.dataset.zoom), duration: reduced() ? 0 : 320 })));
$("[data-fit]").addEventListener("click", () => {
  closeCompany(false);
  const cam = cityCamera();
  map.flyTo({ center: cam.center, zoom: cam.zoom, pitch: 0, bearing: 0, duration: reduced() ? 0 : 1400, essential: true });
});
$("[data-globe]").addEventListener("click", toGlobe);
const layerMenu = $("[data-layer-menu]");
$("[data-layers]").addEventListener("click", (e) => {
  layerMenu.hidden = !layerMenu.hidden;
  e.currentTarget.setAttribute("aria-expanded", String(!layerMenu.hidden));
});
$$("[data-base]", layerMenu).forEach((b) =>
  b.addEventListener("click", () => {
    const sat = b.dataset.base === "satellite";
    $$("[data-base]", layerMenu).forEach((x) => x.setAttribute("aria-checked", String(x === b)));
    map.setLayerZoomRange("satellite", 0, sat ? 24 : 7.2);
    map.setPaintProperty("satellite", "raster-opacity", sat ? 1 : ["interpolate", ["linear"], ["zoom"], 3.6, 1, 6.8, 0]);
    sound.play("tap");
  }),
);
$("[data-pulse]", layerMenu).addEventListener("click", (e) => {
  pins.pulse = !pins.pulse;
  e.currentTarget.setAttribute("aria-checked", String(pins.pulse));
  pins.rebuild();
});

/* ---------- Traverse ---------- */
$("[data-traverse]").addEventListener("click", () => {
  const c = map.getCenter();
  const route = state.places
    .filter((p) => !p.locked)
    .map((p) => ({ p, d: (p.lng - c.lng) ** 2 * 0.39 + (p.lat - c.lat) ** 2 }))
    .sort((a, b) => a.d - b.d)
    .slice(0, 20)
    .map((x) => x.p);
  if (!route.length) return;
  tour = { route, i: 0 };
  body.classList.add("tour-on");
  $("[data-tour]").hidden = false;
  showStop();
});
function showStop() {
  if (!tour) return;
  const place = tour.route[tour.i];
  $("[data-tour-step]").textContent = `Stop ${tour.i + 1} of ${tour.route.length}`;
  $("[data-tour-name]").textContent = place.name;
  $("[data-tour-back]").disabled = tour.i === 0;
  selectCompany(place);
}
function stopTour() {
  tour = null;
  body.classList.remove("tour-on");
  $("[data-tour]").hidden = true;
}
$("[data-tour-next]").addEventListener("click", () => {
  if (!tour) return;
  if (tour.i < tour.route.length - 1) {
    tour.i++;
    showStop();
  } else stopTour();
});
$("[data-tour-back]").addEventListener("click", () => {
  if (tour && tour.i > 0) {
    tour.i--;
    showStop();
  }
});
$("[data-tour-stop]").addEventListener("click", stopTour);

/* ---------- Paywall, account, sound ---------- */
function openPaywall() {
  sound.play("open");
  $("[data-paywall]").hidden = false;
  $("[data-paywall] .close").focus({ preventScroll: true });
}
const closePaywall = () => ($("[data-paywall]").hidden = true);
$$("[data-close-paywall]").forEach((el) => el.addEventListener("click", closePaywall));
$$("[data-unlock]").forEach((el) => el.addEventListener("click", openPaywall));
const accountMenu = $("[data-account-menu]");
$("[data-account]").addEventListener("click", (e) => {
  accountMenu.hidden = !accountMenu.hidden;
  e.currentTarget.setAttribute("aria-expanded", String(!accountMenu.hidden));
});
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

/* ---------- Keys ---------- */
addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (!$("[data-paywall]").hidden) return closePaywall();
    if (!$("[data-detail]").hidden) return closeDetail();
    if (filterPop) return closeFilters();
    if (!accountMenu.hidden) return (accountMenu.hidden = true);
    if (!layerMenu.hidden) return (layerMenu.hidden = true);
    if (state.view === "tracker") return setView("map");
    if (state.selected) return closeCompany();
    return;
  }
  if (e.target.closest?.("input, textarea")) return;
  if (e.key === "/") {
    e.preventDefault();
    $("#q").focus();
  } else if (e.key.toLowerCase() === "f") $("[data-fit]").click();
  else if (e.key.toLowerCase() === "g") toGlobe();
});
document.addEventListener("click", (e) => {
  if (!e.target.closest("[data-account], [data-account-menu]")) accountMenu.hidden = true;
  if (!e.target.closest("[data-layers], [data-layer-menu]")) layerMenu.hidden = true;
  if (filterPop && !e.target.closest(".ws-filter-pop, [data-filters]")) closeFilters();
});

/* ---------- Phone sheets: drag between peek, half and full ---------- */
function draggable(sheet, detents) {
  const grab = sheet.querySelector(".sheet-grabber");
  const head = sheet.querySelector(".results-head, .company-head");
  let start = null;
  const down = (e) => {
    if (!phone() || e.target.closest("button, a, input")) return;
    start = { y: e.clientY, from: parseFloat(getComputedStyle(sheet).getPropertyValue("--sheet-y")) || 58, t: performance.now() };
    sheet.style.transition = "none";
    sheet.setPointerCapture?.(e.pointerId);
  };
  const move = (e) => {
    if (!start) return;
    const pct = Math.min(92, Math.max(4, start.from + ((e.clientY - start.y) / sheet.offsetHeight) * 100));
    sheet.style.setProperty("--sheet-y", `${pct}%`);
  };
  const up = (e) => {
    if (!start) return;
    const pct = parseFloat(sheet.style.getPropertyValue("--sheet-y")) || start.from;
    const v = (e.clientY - start.y) / Math.max(1, performance.now() - start.t);
    const projected = pct + v * 18;
    const target = detents.reduce((best, d) => (Math.abs(d - projected) < Math.abs(best - projected) ? d : best), detents[0]);
    sheet.style.transition = "";
    sheet.style.setProperty("--sheet-y", `${target}%`);
    if (sheet.matches("[data-company]") && target >= 88) closeCompany();
    start = null;
  };
  [grab, head].forEach((el) => el?.addEventListener("pointerdown", down));
  addEventListener("pointermove", move);
  addEventListener("pointerup", up);
}
draggable($("#results"), [6, 46, 74]);
draggable($("[data-company]"), [6, 46, 90]);
