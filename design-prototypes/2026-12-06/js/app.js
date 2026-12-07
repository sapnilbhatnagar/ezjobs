// "Straight to roles": the prototype of the new `/` (6 December 2026, second revision).
// Founder review: one clean line for the count, panels the reader can broaden or compress, the
// revolving globe when the product opens, liquid glass, overlays and themes, RemJobs-style
// filters without its clutter, product paths (/, /map, /company, /job/<id>), and cities in the US,
// India and Europe beside London and Manchester. Built on public data; nothing is sent.
import {
  loadCity,
  loadCities,
  readPostings,
  roleText,
  companySummary,
  logoTile,
  icon,
  escapeHtml as h,
  n,
  plural,
  when,
  isNew,
  ago,
  payText,
  sound,
  guest,
  workplacesFor,
  REGIONS,
  EVERYWHERE,
} from "./data.js";
import { readPosting } from "./enrich.js";
import { POSTED, SORTS, readState, writeState, matching, counts, chips, bestRelaxation, sorted, companiesOf, workplaceOf, emptyState } from "./facets.js";
import { createMap, Pins, placesOf, denseBounds, spin, globeZoom, CITY_ZOOM } from "./map.js";
import { factsList, namedList, payContext, postingHtml, placeWord as placeIn, lvlLabel as levelIn } from "./facts.js";
import { appearance, setAppearance, onAppearance, appearanceHtml } from "./appearance.js";
import { wirePanes, applyPanes, setRailHidden, railHidden } from "./panes.js";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const phone = matchMedia("(max-width: 600px)");
const docked = matchMedia("(min-width: 1280px)");
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const PAGE = 40;
const OPENED = "ezjobs.proto.opened";

let index = null;
let cities = [];
let state = emptyState();
let limit = PAGE;
let famOpen = false;
let lmap = null;
let pins = null;
let mapBounds = null;
let opener = null;
let familyOrder = [];
let sheetRole = null;
let lastUrlKey = "";
let settleCards = false; // the next list render settles its cards in (filters, tabs, cities)
let popped = null; // the option just toggled, so its new checkbox can pop
let shownCounts = { a: 0, b: 0 };
// Job Map keeps the product's own results panel: Cities (everywhere), Companies, Roles or Saved.
let mapTab = null;
let mapLimit = PAGE;
const isWorld = () => index?.cityInfo.id === "world";
/** "worldwide" or "in Berlin": how a sentence names the place being browsed. */
const inPlace = () => (isWorld() ? "worldwide" : `in ${index.cityInfo.label}`);
const countryCount = () => new Set(cities.filter((c) => c.id !== "world").map((c) => c.country)).size;
// Filter sections that are open in the sidebar (after RemJobs: Posted always, Role type to start).
const fxOpen = new Set(["fam"]);

/* ---------- Boot ---------- */
for (const el of $$("[data-icon]")) el.innerHTML = icon[el.dataset.icon]?.() ?? "";
for (const el of $$("[data-close]")) el.innerHTML = icon.close(18);
$("#appearance-btn").innerHTML = icon.palette(18);
paintSound();
liquidLens();
boot();

async function boot() {
  const initial = new URLSearchParams(location.search).get("city") || "world";
  renderSkeleton();
  cities = [EVERYWHERE, ...(await loadCities())];
  EVERYWHERE.roles = cities.reduce((t, c) => t + (c.roles ?? 0), 0);
  EVERYWHERE.companies = cities.reduce((t, c) => t + (c.companies ?? 0), 0);
  const city = cities.find((c) => c.id === initial) ?? cities[0];
  state.city = city.id;
  paintCity(city);
  const opening = shouldOpen();
  if (opening) beginOpening(city);
  const loaded = switchCity(city.id, location.search, { fit: !opening });
  wire();
  wirePanes(() => resizeMap());
  if (opening) runOpening(city, loaded);
}

/** `search` is the address to read the state from (the first load, history), or null to keep the view. */
async function switchCity(id, search = null, { fit = true } = {}) {
  const city = cities.find((c) => c.id === id) ?? cities[0];
  index = await loadCity(city.id);
  index.cityInfo = city;
  const totals = {};
  for (const r of index.roles) totals[r.family] = (totals[r.family] ?? 0) + 1;
  familyOrder = Object.keys(totals)
    .map(Number)
    .sort((a, b) => (a === -1) - (b === -1) || totals[b] - totals[a]);
  const keep = { view: state.view, tab: state.tab };
  state = search !== null ? routeState(search) : { ...emptyState(city.id), ...keep };
  state.city = city.id;
  $("#q").value = state.q;
  $("#mq").value = state.q;
  paintCity(city);
  limit = PAGE;
  mapLimit = PAGE;
  mapTab = null;
  render();
  pins?.setCities(bubbleCities(), city.id);
  if (pins) pins.select(null);
  if (fit) fitToRoles(true);
  // The posting text of open roles: pay, workplace, years and tools, read once per city.
  readPostings(city.id, index.roles).then(() => {
    if (index.cityInfo.id !== city.id) return;
    for (const r of index.roles) delete r._hay;
    render();
  });
  return index;
}

function paintCity(city) {
  $("#city-name").textContent = city.short ?? city.label;
  $("#mv-city-name").textContent = city.short ?? city.label;
}
const bubbleCities = () => cities.filter((c) => c.id !== "world");

function renderSkeleton() {
  $("#cards").innerHTML = Array.from({ length: 6 }, () => `<li class="card skeleton" aria-hidden="true"><article></article></li>`).join("");
  $("#res-head").innerHTML = `<h1 class="res-title"><span>Loading roles</span></h1>`;
}

/* ---------- Addresses: /, /map, /company, as the product will use them ---------- */
function routeState(search = location.search) {
  const s = readState(search, index);
  if (/^\/map\/?$/.test(location.pathname)) s.view = "map";
  if (/^\/company\/?$/.test(location.pathname)) s.tab = "companies";
  return s;
}
function urlFor(s) {
  let q = writeState({ ...s, view: "list", tab: s.tab === "companies" ? "roles" : s.tab }, index);
  if (s.view === "map" && s.tab === "companies") q += `${q ? "&" : "?"}tab=companies`;
  const base = s.view === "map" ? "/map" : s.tab === "companies" ? "/company" : "/";
  return base + q;
}

/* ---------- State ---------- */
function set(change, { keepLimit = false } = {}) {
  change(state);
  if (!keepLimit) limit = PAGE;
  settleCards = true;
  render();
}
/** A change of layout (List and Map, a tab, the filters column) as one gliding motion where the
 *  browser can. The map is resized and redrawn inside the update so its new frame is not blank. */
function glide(update) {
  const run = () => {
    update();
    if (lmap) {
      lmap.map.resize();
      lmap.map.redraw?.();
    }
  };
  if (!document.startViewTransition || reduced() || document.body.classList.contains("is-opening")) return run();
  document.startViewTransition(run).finished.finally(resizeMap);
}
function inView(r) {
  if (!state.inview || !mapBounds || !r.office) return true;
  return mapBounds.contains([r.office.lng, r.office.lat]);
}
const extra = () => (state.inview && mapBounds && isMapShown() ? inView : null);

/* ---------- Render ---------- */
function render() {
  if (!index) return;
  document.body.dataset.view = state.view;
  document.body.dataset.tab = state.tab;
  document.body.dataset.country = index.cityInfo.country;
  const x = extra();
  const list = matching(index.roles, state, x);
  const c = counts(index.roles, state, x);
  // Redrawing the filters must not lose the reader's place: focus returns to the same option.
  const focused = document.activeElement;
  const keep = focused && (focused.closest("#rail") || focused.closest("#filters-body")) ? { host: focused.closest("#rail") ? "#rail" : "#filters-body", key: keyOf(focused), scroll: focused.closest("#rail, .dialog-body").scrollTop } : null;
  renderFacets($("#facets"), c, "rail");
  if ($("#filters-dialog").open) renderFacets($("#filters-body"), c, "dialog");
  if (keep?.key) {
    const host = $(keep.host);
    host.querySelector(keep.key)?.focus({ preventScroll: true });
    (keep.host === "#rail" ? host : host.closest(".dialog-body") ?? host).scrollTop = keep.scroll;
  }
  if (popped) {
    for (const el of $$(`[data-group="${popped.group}"][data-value="${CSS.escape(popped.value)}"] .box`)) el.classList.add("is-pop");
    popped = null;
  }
  $("#filters-show").textContent = `Show ${plural(list.length, "role")}`;
  const active = chips(state, index).filter((ch) => ch.key !== "q").length;
  $("#rail-clear").hidden = !active;
  renderQuick(c);
  renderMapBar(c);
  renderHead(list);
  renderBar(active);
  if (state.view === "map") renderMapSide(list, true);
  if (state.tab === "companies") renderCompanies(list);
  else if (state.tab === "saved") renderSaved();
  else renderRoles(list);
  if (settleCards && !reduced()) {
    const cards = $("#cards");
    cards.classList.remove("is-settling");
    void cards.offsetWidth;
    cards.classList.add("is-settling");
  }
  settleCards = false;
  paintSwitch();
  refreshPop();
  if (pins) pins.setPlaces(placesOf(matching(index.roles, state)));
  // A new view, tab or city is a new page in history; filter changes replace the address.
  const url = urlFor(state);
  const key = `${state.view}|${state.tab}|${state.city}`;
  if (url !== location.pathname + location.search) history[lastUrlKey && key !== lastUrlKey ? "pushState" : "replaceState"](null, "", url);
  lastUrlKey = key;
  for (const a of $$("[data-city-link]")) a.href = `${a.getAttribute("href").split("?")[0]}${state.city === "london" || state.city === "world" ? "" : `?city=${state.city}`}`;
  document.title = `${isWorld() ? "Fresh jobs worldwide" : `Jobs in ${index.cityInfo.label}`}: ${n(list.length)} open roles · EzJobs prototype`;
  announce(`${plural(list.length, "role")} at ${plural(companiesOf(list).length, "company", "companies")} ${inPlace()}`);
  const activeN = chips(state, index).filter((ch) => ch.key !== "q").length;
  $(".mv-filters-n").hidden = !activeN;
  $(".mv-filters-n").textContent = activeN;
  if (isMapShown()) ensureMap();
  syncPadding();
}

let announceTimer = 0;
function announce(text) {
  clearTimeout(announceTimer);
  announceTimer = setTimeout(() => {
    let live = $("#sr-live");
    if (!live) {
      live = document.createElement("p");
      live.id = "sr-live";
      live.className = "sr-only";
      live.setAttribute("aria-live", "polite");
      document.body.append(live);
    }
    live.textContent = text;
  }, 600);
}

const famLabel = (f) => (f === -1 ? "Other roles" : index.families[f]);
const lvlLabel = (l) => levelIn(index, l);
const isUK = () => index.cityInfo.country === "GB" || isWorld();

/* ---------- Filters, after RemJobs: a posted switch, then groups that fold, with counts ---------- */
/** One option: a checkbox square, its label and its live count (the first revision's style). */
function opt(group, value, label, count, pressed) {
  const zero = !count && !pressed;
  return `<li><button type="button" class="opt ${zero ? "zero" : ""}" data-group="${group}" data-value="${h(value)}" aria-pressed="${pressed}" ${zero ? "disabled" : ""}>
    <i class="box" aria-hidden="true"></i><span class="opt-label">${h(label)}</span><span class="opt-count">${n(count ?? 0)}</span></button></li>`;
}
function postedSwitch(c, where) {
  return `<div class="posted" role="radiogroup" aria-labelledby="${where}-posted">
    ${POSTED.map(
      (o) => `<button type="button" role="radio" class="posted-opt" data-posted="${o.days}" aria-checked="${state.posted === o.days}" tabindex="${state.posted === o.days ? 0 : -1}">
        <span>${o.label}</span><b>${n(c.posted[o.days] ?? 0)}</b></button>`,
    ).join("")}
  </div>`;
}
function groups(c) {
  const fams = famOpen ? familyOrder : familyOrder.filter((f, i) => i < 10 || state.fam.includes(f));
  return [
    {
      key: "fam",
      label: "Role type",
      body: `<ul class="opts">${fams.map((f) => opt("fam", f, famLabel(f), c.fam[f], state.fam.includes(f))).join("")}</ul>
        ${familyOrder.length > 10 ? `<button type="button" class="link-btn" data-more-fams aria-expanded="${famOpen}">${famOpen ? "Show fewer" : `Show all ${familyOrder.length} role types`}</button>` : ""}`,
    },
    {
      key: "lvl",
      label: "Level",
      body: `<ul class="opts">${[...index.levels.map((_, i) => i), -1].map((l) => opt("lvl", l, lvlLabel(l), c.lvl[l], state.lvl.includes(l))).join("")}</ul>
        <p class="facet-note">From words in the title.</p>`,
    },
    {
      key: "wp",
      label: "Workplace",
      body: `<ul class="opts">${workplacesFor(index.cityInfo).map((w) => opt("wp", w, w, c.wp[w], state.wp.includes(w))).join("")}</ul>
        <p class="facet-note">Where the job board says nothing, EzJobs reads the posting text.</p>`,
    },
    {
      key: "more",
      label: "More",
      body: `<ul class="opts">${opt("pay", 1, "Pay stated", c.pay, state.pay)}${isUK() ? opt("visa", 1, "Licensed visa sponsors", c.visa, state.visa) : ""}${opt("open", 1, "Open on Free", c.open, state.open)}</ul>
        ${isUK() ? `<p class="facet-note">A sponsor licence means the employer can sponsor; it does not mean a role is sponsored.</p>` : ""}`,
    },
  ];
}

function renderFacets(host, c, where) {
  const counts = { fam: familyOrder.length, lvl: index.levels.length + 1, wp: workplacesFor(index.cityInfo).length, more: isUK() ? 3 : 2 };
  const chosen = { fam: state.fam.length, lvl: state.lvl.length, wp: state.wp.length, more: [state.pay, state.visa, state.open].filter(Boolean).length };
  const labels = { fam: "Role type", lvl: "Level", wp: "Workplace", more: "More" };
  host.innerHTML = `
    <div class="facets" data-where="${where}">
      <section class="fx-sec fx-posted">
        <h3 class="fx-label" id="${where}-posted">Posted</h3>
        ${postedSwitch(c, where)}
        <p class="facet-note">Roles older than 21 days are left out.</p>
      </section>
      ${groups(c)
        .map((g) => {
          const open = where === "dialog" || fxOpen.has(g.key);
          return `<section class="fx-sec">
            <h3 class="fx-h"><button type="button" class="fx-toggle" data-fx="${g.key}" aria-expanded="${open}" aria-controls="${where}-fx-${g.key}" ${where === "dialog" ? "disabled" : ""}>
              ${where === "dialog" ? "" : `<i class="fx-plus" aria-hidden="true">${icon.plus(12)}</i>`}
              <span class="fx-label">${h(labels[g.key])}</span>
              <span class="fx-n ${chosen[g.key] ? "is-chosen" : ""}">${chosen[g.key] ? `${chosen[g.key]} chosen` : n(counts[g.key])}</span>
            </button></h3>
            <div class="fx-body" id="${where}-fx-${g.key}" ${open ? "" : "hidden"}>${g.body}</div>
          </section>`;
        })
        .join("")}
    </div>`;
}

/* ---------- The map's own filter bar (Map view): pills that open small glass panels ---------- */
const BAR = [
  { key: "fam", label: "Role type" },
  { key: "wp", label: "Workplace" },
  { key: "lvl", label: "Level" },
  { key: "posted", label: "Posted" },
  { key: "more", label: "More" },
];
function barChosen(key) {
  if (key === "posted") return state.posted ? 1 : 0;
  if (key === "more") return [state.pay, state.visa, state.open].filter(Boolean).length;
  return state[key].length;
}
function renderMapBar(c) {
  $("#map-bar").innerHTML = `
    <button type="button" class="mb-pill mb-live" data-posted="1" aria-pressed="${state.posted === 1}"><span class="live-dot" aria-hidden="true"></span>New today <b>${n(c.posted[1] ?? 0)}</b></button>
    <span class="mb-sep" aria-hidden="true"></span>
    ${BAR.map((b) => {
      const k = barChosen(b.key);
      const label = b.key === "posted" && state.posted ? `Last ${POSTED.find((o) => o.days === state.posted).label}` : b.label;
      return `<button type="button" class="mb-pill ${k ? "is-on" : ""}" data-bar="${b.key}" aria-haspopup="dialog" aria-expanded="${popState?.kind === `bar:${b.key}`}">${h(label)}${k && b.key !== "posted" ? ` <b>${k}</b>` : ""}</button>`;
    }).join("")}
    ${chips(state, index).some((ch) => ch.key !== "q") ? `<button type="button" class="mb-pill mb-clear" data-clear>Clear</button>` : ""}`;
}
function barPop(key) {
  const c = counts(index.roles, state, extra());
  const list = matching(index.roles, state, extra());
  const g = groups(c).find((x) => x.key === key);
  const body = key === "posted" ? postedSwitch(c, "pop") : g.body;
  const title = key === "posted" ? "Posted" : g.label;
  return `<div class="pop-head"><h2 class="pop-title" id="pop-title">${h(title)}</h2><button type="button" class="icon-btn" data-pop-close aria-label="Close">${icon.close(16)}</button></div>
    <div class="pop-body">${key === "posted" ? `<span class="sr-only" id="pop-posted">Posted</span>` : ""}${body}</div>
    <div class="pop-foot">${barChosen(key) ? `<button type="button" class="btn btn-ghost btn-sm" data-bar-clear="${key}">Clear</button>` : "<span></span>"}<button type="button" class="btn btn-primary btn-sm" data-pop-close>Show ${plural(list.length, "role")}</button></div>`;
}

function renderQuick(c) {
  const q = (group, value, label, count, pressed) =>
    `<button type="button" class="qchip" data-group="${group}" data-value="${h(value)}" aria-pressed="${pressed}">${h(label)}${count != null ? ` <b>${n(count)}</b>` : ""}</button>`;
  const active = chips(state, index).filter((ch) => ch.key !== "q").length;
  $("#quick").innerHTML = `
    <button type="button" class="qchip qchip-filters" data-open-filters aria-haspopup="dialog">${icon.filters(16)} Filters${active ? ` <b>${active}</b>` : ""}</button>
    <button type="button" class="qchip" data-posted="1" aria-pressed="${state.posted === 1}">24 hours <b>${n(c.posted[1] ?? 0)}</b></button>
    ${q("wp", "Remote", "Remote", c.wp.Remote, state.wp.includes("Remote"))}
    ${q("wp", "Hybrid", "Hybrid", c.wp.Hybrid, state.wp.includes("Hybrid"))}
    ${isUK() ? q("visa", 1, "Visa sponsors", c.visa, state.visa) : ""}
    ${q("open", 1, "Open on Free", c.open, state.open)}
    ${q("pay", 1, "Pay stated", c.pay, state.pay)}`;
}

/* ---------- One line for the count (founder: no write-up) ---------- */
function renderHead(list) {
  const companies = companiesOf(list).length;
  // Positioned as a global job search, after RemJobs: one heading, one line of counts.
  const placeCount = isWorld() ? new Set(list.map((r) => r.cityId)).size : 0;
  $("#res-head").innerHTML = `<h1 class="res-title" id="hero-title">${isWorld() ? "Fresh jobs worldwide" : `Fresh jobs in ${h(index.cityInfo.label)}`}</h1>
    <p class="res-line"><b data-count="a">${n(list.length)}</b> open ${list.length === 1 ? "role" : "roles"} at <b data-count="b">${n(companies)}</b> ${companies === 1 ? "company" : "companies"}${isWorld() ? ` in <b>${n(placeCount)}</b> cities across ${n(countryCount())} countries` : ""}, straight from each company’s careers page.</p>`;
  rollCounts({ a: list.length, b: companies });
}
/** The count rolls from the last figure to the new one (a third of a second), never on reduced motion. */
let rollFrame = 0;
function rollCounts(to) {
  cancelAnimationFrame(rollFrame);
  const from = { ...shownCounts };
  shownCounts = to;
  if (reduced() || (from.a === to.a && from.b === to.b) || (!from.a && !from.b)) return;
  const els = { a: $('#res-head [data-count="a"]'), b: $('#res-head [data-count="b"]') };
  const t0 = performance.now();
  const step = (t) => {
    const k = Math.min(1, (t - t0) / 360);
    const e = 1 - (1 - k) ** 3;
    for (const key of ["a", "b"]) if (els[key]) els[key].textContent = n(Math.round(from[key] + (to[key] - from[key]) * e));
    if (k < 1) rollFrame = requestAnimationFrame(step);
  };
  rollFrame = requestAnimationFrame(step);
}

function savedRoles() {
  return index.roles.filter((r) => guest.saved.has(r.id));
}

/* The results card's head, after RemJobs: the title (here a switch of Roles, Companies and Saved),
   Job alert and Sort by. Applied filters sit beneath as chips. */
function renderBar() {
  const list = matching(index.roles, state, extra());
  const filtered = chips(state, index).length > 0;
  const tabs = [
    ["roles", filtered ? "Matching roles" : "Latest roles", list.length],
    ["companies", "Companies", companiesOf(list).length],
    ["saved", "Saved", savedRoles().length],
  ];
  $("#res-bar").innerHTML = `
    <div class="rj-titles" role="group" aria-label="Show">
      ${tabs.map(([id, label, count]) => `<button type="button" class="rj-title" data-tab="${id}" aria-pressed="${state.tab === id}">${label}<span class="tab-n">${n(count)}</span></button>`).join("")}
    </div>
    <span class="spacer"></span>
    ${
      state.tab === "saved"
        ? ""
        : `<button type="button" class="btn btn-ghost btn-sm rj-alert" id="alert-btn">${icon.bell(16)} Job alert</button>
          <label class="sort"><span>Sort by</span>
            <select id="sort">${SORTS.map((s) => `<option value="${s.id}" ${state.sort === s.id ? "selected" : ""}>${s.label}</option>`).join("")}</select></label>`
    }`;
  const cs = state.tab === "saved" ? [] : chips(state, index);
  $("#res-chips").innerHTML = cs.length
    ? `${cs.map((ch) => `<button type="button" class="chip" data-chip="${h(ch.key)}" aria-label="Remove filter: ${h(ch.label)}">${h(ch.label)}${icon.close(14)}</button>`).join("")}${cs.length > 1 ? `<button type="button" class="link-btn" data-clear>Clear all</button>` : ""}`
    : "";
}

/* ---------- Job Map: the product's own results panel (founder, 7 December 2026: "keep our job
   maps design there with curved left box"). A floating, rounded panel over the full map: the place,
   the live count, the Free note, Cities / Companies / Roles / Saved, and compact company cards. ---------- */
function mapTabs() {
  return [...(isWorld() ? [["cities", "Cities"]] : []), ["companies", "Companies"], ["roles", "Roles"], ["saved", "Saved"]];
}
function companyCard(c) {
  const newest = c.newest;
  const sponsor = c.roles.some((r) => r.company.sponsor);
  const fresh = c.roles.some(isNew);
  const where = isWorld() ? `${h(newest.cityLabel)} · ` : "";
  const attrs = c.locked ? `data-pass="${newest.id}" aria-label="${h(`${c.name}: ${plural(c.roles.length, "role")}, locked on Free. See passes`)}"` : `data-company-open="${h(c.id)}"`;
  return `<li><button type="button" class="mp-card ${c.locked ? "is-locked" : ""}" data-company="${h(c.id)}" ${attrs}>
    ${logoTile(c, 40)}
    <span class="mp-main">
      <span class="mp-row1"><strong>${h(c.name)}</strong>${sponsor ? `<span class="tag-visa">Visa sponsor</span>` : ""}</span>
      <span class="mp-row2"><span class="mp-newest">${c.locked ? `${icon.lock(13)} ${h(newest.familyLabel)} role` : h(newest.title)}</span><span class="mp-n">${plural(c.roles.length, "role")}</span></span>
      <span class="mp-row3">${where}Newest ${h(ago(newest.when) ?? "")}${fresh ? ` <span class="new">New</span>` : ""}</span>
    </span>
  </button></li>`;
}
function cityRows(list) {
  const by = new Map();
  for (const r of list)
    for (const id of [r.cityId, ...(r.alsoIn ?? [])]) {
      const e = by.get(id) ?? { roles: 0, companies: new Set(), today: 0 };
      e.roles++;
      e.companies.add(r.company.id);
      if (isNew(r)) e.today++;
      by.set(id, e);
    }
  return [...by.entries()]
    .map(([id, e]) => ({ city: cities.find((c) => c.id === id), ...e }))
    .filter((x) => x.city)
    .sort((a, b) => b.roles - a.roles);
}
function renderMapSide(list, force = false) {
  const host = $("#mapside");
  const tabs = mapTabs();
  if (!mapTab || !tabs.some(([id]) => id === mapTab)) mapTab = isWorld() ? "cities" : "companies";
  const companies = companiesOf(list);
  const day = list.filter(isNew).length;
  const open = companies.filter((c) => !c.locked).length;
  const sig = `${index.cityInfo.id}|${mapTab}|${mapLimit}|${state.sort}|${list.length}|${companies.length}|${savedRoles().length}`;
  if (!force && host.dataset.sig === sig) return;
  host.dataset.sig = sig;
  const had = host.contains(document.activeElement) ? document.activeElement : null;
  const hadKey = had ? keyOf(had) || (had.dataset.mapTab ? `[data-map-tab="${had.dataset.mapTab}"]` : had.dataset.companyOpen ? `[data-company-open="${CSS.escape(had.dataset.companyOpen)}"]` : had.id ? `#${had.id}` : null) : null;
  const scroll = $(".mp-scroll", host)?.scrollTop ?? 0;
  const i = Math.max(0, tabs.findIndex(([id]) => id === mapTab));
  let body = "";
  let shown = 0,
    total = 0,
    noun = "";
  if (mapTab === "cities") {
    const rows = cityRows(list);
    total = shown = rows.length;
    noun = "cities";
    body = rows
      .map(
        (x) => `<li><button type="button" class="mp-card mp-city" data-go-city="${h(x.city.id)}">
          <span class="mp-flag" aria-hidden="true">${h(x.city.country)}</span>
          <span class="mp-main"><span class="mp-row1"><strong>${h(x.city.label)}</strong></span>
          <span class="mp-row2"><span class="mp-newest">${h(x.city.region)}</span><span class="mp-n">${plural(x.roles, "role")}</span></span>
          <span class="mp-row3">${plural(x.companies.size, "company", "companies")}${x.today ? ` · ${n(x.today)} today` : ""}</span></span>
        </button></li>`,
      )
      .join("");
  } else if (mapTab === "companies") {
    const order = (a, b) => (state.sort === "company" ? b.roles.length - a.roles.length : a.newest.ageH - b.newest.ageH);
    const openCos = companies.filter((c) => !c.locked).sort(order);
    const lockedCos = companies.filter((c) => c.locked).sort(order);
    const all = [...openCos, ...lockedCos].slice(0, mapLimit);
    total = companies.length;
    shown = all.length;
    noun = "companies";
    body = all.map((c, k) => (k === openCos.length && lockedCos.length ? `<li class="mp-divider"><span>Open with a pass</span></li>` : "") + companyCard(c)).join("");
  } else {
    const rows = mapTab === "saved" ? savedRoles() : sorted(list, state.sort, new Map());
    total = rows.length;
    const cut = rows.slice(0, mapLimit);
    shown = cut.length;
    noun = mapTab === "saved" ? "saved roles" : "roles";
    body = cut.length ? cut.map(roleRow).join("") : `<li class="mp-empty">${mapTab === "saved" ? "Nothing saved yet. Save a role and it waits here." : "No roles match. Try fewer filters."}</li>`;
  }
  host.innerHTML = `
    <div class="mp-head">
      <div class="mp-title">
        <h1 class="mp-city"><button type="button" class="mp-city-btn" id="ms-change" aria-haspopup="dialog" aria-expanded="false">${h(index.cityInfo.label)}<span class="sr-only">, choose a city</span></button></h1>
        <span class="mp-live"><span class="live-dot" aria-hidden="true"></span>Live</span>
      </div>
      <p class="mp-count"><b>${n(list.length)}</b> roles at <b>${n(companies.length)}</b> companies${isWorld() ? ` in <b>${n(new Set(list.map((r) => r.cityId)).size)}</b> cities` : ""}</p>
      <p class="mp-meta">Last 21 days · ${n(day)} today</p>
    </div>
    ${
      companies.length > open
        ? `<div class="mp-free">${icon.lock(15)}<span><b>${n(open)} of ${n(companies.length)}</b> companies open on Free</span><button type="button" class="btn btn-primary btn-sm" data-pass>Unlock all</button></div>`
        : ""
    }
    <div class="mp-bar">
      <div class="seg seg-small mp-seg" role="group" aria-label="Show" style="--n:${tabs.length};--i:${i}"><span class="seg-thumb" aria-hidden="true"></span>
        ${tabs.map(([id, label]) => `<button type="button" data-map-tab="${id}" aria-pressed="${mapTab === id}">${label}</button>`).join("")}
      </div>
      ${mapTab === "cities" || mapTab === "saved" ? "" : `<label class="mp-sort"><span class="sr-only">Sort</span><select id="mp-sort">${SORTS.filter((x) => mapTab === "roles" || x.id !== "pay").map((x) => `<option value="${x.id}" ${state.sort === x.id ? "selected" : ""}>${x.id === "newest" ? "Newest" : x.id === "company" ? "Most roles" : "Pay stated"}</option>`).join("")}</select></label>`}
    </div>
    <div class="mp-scroll">
      <ul class="mp-list ${mapTab === "roles" || mapTab === "saved" ? "minis" : ""}">${body}</ul>
      ${total ? `<p class="mp-foot">Showing ${n(shown)} of ${n(total)} ${noun}${shown < total ? ` <button type="button" class="link-btn" data-map-more>Show more</button>` : ""}</p>` : ""}
    </div>`;
  $(".mp-scroll", host).scrollTop = scroll;
  if (had) (hadKey && host.querySelector(hadKey) ? host.querySelector(hadKey) : host.querySelector(".mp-city-btn"))?.focus({ preventScroll: true });
}

/* ---------- Cards ---------- */
const tier = (r) => (!r.locked ? 0 : r.company.locked ? 2 : 1);
function tags(r) {
  const out = [`<li>${h(r.familyLabel)}</li>`];
  if (r.level >= 0) out.push(`<li>${h(lvlLabel(r.level))}</li>`);
  const wp = workplaceOf(r);
  if (wp !== "Not stated") out.push(`<li>${h(wp)}${r.wp === "Not stated" ? `<span class="sr-only"> (from the posting text)</span>` : ""}</li>`);
  const pay = payText(r);
  if (pay) out.push(`<li class="tag-pay">${h(pay)}${r.read.pay.ote ? " OTE" : ""}</li>`);
  return `<ul class="tags" aria-label="Facts">${out.join("")}</ul>`;
}
const placeWord = (r) => placeIn(r, r.cityLabel ?? index.cityInfo.short ?? index.cityInfo.label);
const cityOf = (r) => r.cityId ?? state.city;
const roleHref = (r) => `/job/${encodeURIComponent(r.id)}${cityOf(r) === "london" ? "" : `?city=${cityOf(r)}`}`;
function card(r) {
  if (tier(r) === 2)
    return `<li class="card card-locked" data-id="${r.id}" data-company="${h(r.company.id)}">
      <button type="button" class="locked-row" data-pass="${r.id}" aria-label="${h(`${r.company.name}: a ${r.familyLabel} role, locked on Free. See passes`)}">
        ${logoTile(r.company, 40)}
        <span class="locked-main"><strong>A ${h(r.familyLabel)} role</strong><span>${h(r.company.name)} · ${h(placeWord(r))} · ${h(when(r))}</span></span>
        <span class="locked-cta">${icon.lock(14)} Open with a pass</span>
      </button></li>`;
  const saved = guest.saved.has(r.id);
  const top = guest.top.has(r.id);
  const label = `${r.title} at ${r.company.name}`;
  return `<li class="card ${top ? "is-top" : ""}" data-id="${r.id}" data-company="${h(r.company.id)}">
    <article>
      <div class="card-top">
        ${logoTile(r.company, 44)}
        <div class="card-head">
          <h3 class="card-title"><button type="button" class="card-open" data-open="${r.id}" aria-haspopup="dialog">${h(r.title)}</button></h3>
          <button type="button" class="co-name" data-company-open="${h(r.company.id)}">${h(r.company.name)}</button>
        </div>
        <div class="card-icons">
          <button type="button" class="icon-btn save" data-save="${r.id}" aria-pressed="${saved}" aria-label="${saved ? "Saved" : "Save"}: ${h(label)}">${icon.save(18, saved)}</button>
          <button type="button" class="icon-btn" data-menu="${r.id}" aria-haspopup="menu" aria-label="More for ${h(label)}">${icon.more(18)}</button>
        </div>
      </div>
      ${tags(r)}
      <div class="card-foot">
        <span class="when">${icon.place(14)}<span>${h(placeWord(r))} · ${h(when(r))}</span></span>${isNew(r) ? `<span class="new">New</span>` : ""}${top ? `<span class="top-tag">Top pick</span>` : ""}${r.company.sponsor ? `<span class="tag-visa" title="On the Home Office register of licensed sponsors">Visa sponsor</span>` : ""}
        <span class="spacer"></span>
        ${
          r.locked
            ? `<button type="button" class="rj-apply" data-pass="${r.id}">${icon.lock(13)} Open with a pass</button>`
            : `<a class="rj-apply" href="${h(r.url)}" target="_blank" rel="noopener" data-apply="${r.id}" aria-label="Apply for ${h(label)} on the company's own site (opens a new tab)">Apply</a>`
        }
      </div>
    </article>
    <div class="swipe-tray" aria-hidden="true"><span class="tray-right">Top pick</span><span class="tray-left">Later</span></div>
  </li>`;
}

function divider(text) {
  return `<li class="divider"><span>${h(text)}</span><button type="button" class="link-btn" data-pass>See passes</button></li>`;
}

function renderRoles(list) {
  const ordered = sorted(list, state.sort, new Map(companiesOf(list).map((c) => [c.id, c.roles.length])));
  if (!ordered.length) return renderEmpty();
  const shown = ordered.slice(0, limit);
  let html = "";
  shown.forEach((r, i) => {
    if (i > 0 && tier(r) > 0 && tier(shown[i - 1]) === 0) html += divider(`Open with a pass · ${plural(ordered.filter((x) => tier(x) > 0).length, "role")}`);
    html += card(r);
  });
  $("#cards").innerHTML = html;
  $("#cards").setAttribute("aria-label", "Roles");
  $("#more").innerHTML =
    ordered.length > limit
      ? `<p>Showing ${n(limit)} of ${n(ordered.length)}</p><button type="button" class="btn btn-ghost" data-more>Show ${Math.min(PAGE, ordered.length - limit)} more</button>`
      : ordered.length > PAGE
        ? `<p>All ${n(ordered.length)} shown</p>`
        : "";
  if (phone.matches) wireSwipes();
}

function renderEmpty() {
  const best = bestRelaxation(index.roles, state, index, extra());
  $("#cards").innerHTML = `<li class="empty">
    <h2>No roles match all of these</h2>
    <p>${state.inview ? "Move the map or turn off “Only roles in view”, or loosen a filter." : "Loosen one filter to see more."}</p>
    <div class="empty-actions">
      ${best ? `<button type="button" class="btn btn-primary" data-relax="${h(best.chip.key)}">Remove ${h(best.chip.label)} for ${plural(best.gained, "role")}</button>` : ""}
      <button type="button" class="btn btn-ghost" data-clear>Clear filters</button>
    </div></li>`;
  $("#more").innerHTML = "";
}

function renderCompanies(list) {
  const all = companiesOf(list).sort((a, b) => Number(a.locked) - Number(b.locked) || b.roles.length - a.roles.length || a.newest.ageH - b.newest.ageH);
  if (!all.length) return renderEmpty();
  let html = "";
  all.slice(0, limit).forEach((c, i, arr) => {
    if (i > 0 && c.locked && !arr[i - 1].locked) html += divider(`Open with a pass · ${plural(all.filter((x) => x.locked).length, "company", "companies")}`);
    const families = [...new Set(c.roles.map((r) => r.familyLabel))].slice(0, 3).join(", ");
    html += `<li class="card card-company ${c.locked ? "card-locked" : ""}" data-company="${h(c.id)}">
      <button type="button" class="company-row" ${c.locked ? `data-pass="${h(c.newest.id)}"` : `data-company-open="${h(c.id)}"`}>
        ${logoTile(c, 44)}
        <span class="company-main">
          <strong>${h(c.name)}</strong>
          <span>${c.locked ? `${icon.lock(12)} ${h(families)}` : h(c.newest.title)}</span>
          <span class="company-meta">${plural(c.roles.length, "role")} · Newest ${h(ago(c.newest.when) ?? "")}${c.roles.some(isNew) ? ` <span class="new">New</span>` : ""}</span>
        </span>
        ${c.sponsor ? `<span class="tag-visa">Visa sponsor</span>` : ""}
      </button></li>`;
  });
  $("#cards").innerHTML = html;
  $("#cards").setAttribute("aria-label", "Companies");
  $("#more").innerHTML = all.length > limit ? `<p>Showing ${n(limit)} of ${n(all.length)}</p><button type="button" class="btn btn-ghost" data-more>Show ${Math.min(PAGE, all.length - limit)} more</button>` : "";
}

function renderSaved() {
  const saved = sorted(savedRoles(), "newest", new Map());
  const hidden = index.roles.filter((r) => guest.isHidden(r));
  const hiddenCompanies = [...guest.hiddenCompanies];
  $("#cards").setAttribute("aria-label", "Saved roles");
  $("#cards").innerHTML =
    (saved.length
      ? saved.map(card).join("")
      : `<li class="empty"><h2>Nothing saved yet</h2><p>Save a role with its bookmark, or make it a Top pick. On a phone, swipe a role right for Top pick and left for later. Saves stay in this browser until you sign in.</p></li>`) +
    (hidden.length
      ? `<li class="divider"><span>Hidden · ${plural(hidden.length, "role")}</span></li>
         <li class="hidden-list"><ul>
          ${hiddenCompanies
            .map((id) => {
              const r = index.roles.find((x) => x.company.id === id);
              return r ? `<li><span>All roles at <strong>${h(r.company.name)}</strong></span><button type="button" class="btn btn-ghost btn-sm" data-unhide-company="${h(id)}">Show again</button></li>` : "";
            })
            .join("")}
          ${hidden
            .filter((r) => guest.hiddenRoles.has(r.id))
            .map((r) => `<li><span>${h(r.locked && r.title === "Locked role" ? r.familyLabel : r.title)} at <strong>${h(r.company.name)}</strong></span><button type="button" class="btn btn-ghost btn-sm" data-unhide="${r.id}">Show again</button></li>`)
            .join("")}
         </ul></li>`
      : "");
  $("#more").innerHTML = "";
}

/* ---------- Switches ---------- */
function paintSwitch() {
  for (const a of $$(".rj-tabs a")) {
    if (a.dataset.view === state.view) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
  $("#map-pill").textContent = state.view === "map" ? "Job List" : "Job Map";
  for (const b of $$(".tabbar button")) b.toggleAttribute("aria-current", b.dataset.tab === (state.tab === "saved" ? "saved" : "roles"));
}
function paintSound() {
  const b = $("#sound-btn");
  b.innerHTML = sound.on ? icon.sound(18) : icon.mute(18);
  b.setAttribute("aria-pressed", String(sound.on));
  b.setAttribute("aria-label", sound.on ? "Mute interface sounds" : "Turn interface sounds on");
}
const isMapShown = () => document.body.classList.contains("is-opening") || state.view === "map";

/* ---------- Map ---------- */
let mapStarting = null;
async function ensureMap() {
  if (lmap || mapStarting) return mapStarting;
  mapStarting = (async () => {
    while (!window.maplibregl) await new Promise((r) => setTimeout(r, 50));
    const city = index?.cityInfo ?? cities.find((c) => c.id === state.city) ?? cities[0];
    const host = $("#map");
    const opening = document.body.classList.contains("is-opening");
    const box = host.getBoundingClientRect();
    lmap = await createMap(host, {
      // The opening starts on the far side of the globe and turns towards the city.
      center: opening ? [city.lng - 80, Math.max(-10, Math.min(35, city.lat * 0.5))] : [city.lng, city.lat],
      zoom: opening ? globeZoom(box.width || innerWidth, box.height || innerHeight, phone.matches ? 0.42 : 0.34) : (city.zoom ?? 12),
      basemap: appearance.basemap,
      look: appearance.look,
      onMove: (map) => {
        mapBounds = map.getBounds();
        if (!index) return;
        if (state.inview) render();
      },
    });
    pins = new Pins(lmap, {
      onPlace: (place, el) => {
        sound.play("tap");
        if (place.locked) return openPass(place.newest, el);
        openCompany(place.id, el);
      },
      onCity: (id) => {
        sound.play("tap");
        goCity(id);
      },
    });
    pins.setCities(bubbleCities(), state.city);
    if (index) pins.setPlaces(placesOf(matching(index.roles, state)));
    if (!opening) fitToRoles(false);
    mapBounds = lmap.map.getBounds();
    $("#map-loading").hidden = true;
  })();
  return mapStarting;
}
/** Where the roles are densest, fitted to the map as it is laid out now. */
/** The map's free area: on Job Map the results panel covers the left and the tools the right, so
 *  the camera centres what is left over (the globe, a city's roles) rather than the whole window. */
function syncPadding() {
  if (!lmap) return;
  const wide = state.view === "map" && !phone.matches && !document.body.classList.contains("is-opening");
  const side = $("#mapside").getBoundingClientRect();
  lmap.map.setPadding(wide ? { left: Math.max(0, side.right), top: 72, right: 72, bottom: 0 } : { left: 0, top: 0, right: 0, bottom: 0 });
}
/** The globe, sized to the map as it is laid out now. */
function worldZoom() {
  const b = $("#map").getBoundingClientRect();
  return globeZoom(b.width || innerWidth, b.height || innerHeight, 0.4);
}
function arrival() {
  // Everywhere: the globe, turned to where most of the roles are (the Atlantic between them).
  if (isWorld()) return { center: [EVERYWHERE.lng, EVERYWHERE.lat], zoom: worldZoom() };
  const places = placesOf(matching(index.roles, state));
  if (!places.length) return { center: [index.cityInfo.lng, index.cityInfo.lat], zoom: index.cityInfo.zoom ?? 12 };
  const cam = lmap.map.cameraForBounds(denseBounds(places), { padding: 48, maxZoom: 13.6 });
  return { center: cam.center, zoom: Math.min(13.6, cam.zoom) };
}
function fitToRoles(animate) {
  if (!lmap || !index) return;
  syncPadding();
  const cam = arrival();
  lmap.map.easeTo({ ...cam, duration: animate && !reduced() ? 900 : 0 });
}
function resizeMap() {
  if (lmap) requestAnimationFrame(() => lmap.map.resize());
}

/** Fly to another city: the camera rises over the globe and comes down where the roles are. */
async function goCity(id) {
  closeSheet();
  closePop(false);
  const target = cities.find((c) => c.id === id);
  if (!target) return;
  if (id === state.city) {
    if (lmap) fitToRoles(true);
    return;
  }
  let flight = null;
  if (lmap && isMapShown() && !reduced()) {
    flight = new Promise((resolve) => lmap.map.once("moveend", resolve));
    lmap.map.flyTo(id === "world" ? { center: [EVERYWHERE.lng, EVERYWHERE.lat], zoom: worldZoom(), duration: 2600, curve: 1.4, essential: true } : { center: [target.lng, target.lat], zoom: Math.max(9.5, (target.zoom ?? 12) - 1.2), duration: 3200, curve: 1.6, essential: true });
  }
  paintCity(target);
  await switchCity(id, null, { fit: !flight });
  if (flight) {
    await flight;
    fitToRoles(true);
  }
}

/* ---------- The opening: the globe turns, then the camera comes down to the roles ---------- */
function shouldOpen() {
  if (reduced() || new URLSearchParams(location.search).has("noopening")) return false;
  try {
    return !sessionStorage.getItem(OPENED);
  } catch {
    return false;
  }
}
let skipOpening = null;
function beginOpening(city) {
  document.body.classList.add("is-opening");
  $("#opening").hidden = false;
  $("#opening-line").textContent = `Finding roles in ${city.label}`;
}
async function runOpening(city, loaded) {
  let skipped = false;
  const skip = new Promise((resolve) => (skipOpening = () => ((skipped = true), resolve())));
  await ensureMap();
  const stop = spin(lmap.map, { secondsPerTurn: 70 });
  await Promise.race([Promise.all([loaded, new Promise((r) => setTimeout(r, 1700))]), skip]);
  stop();
  if (!skipped) {
    await loaded;
    $("#opening-line").textContent = `${n(index.roles.length)} roles at ${n(companiesOf(index.roles).length)} companies in ${city.label}`;
    const cam = arrival();
    const landed = new Promise((resolve) => lmap.map.once("moveend", resolve));
    lmap.map.flyTo({ ...cam, zoom: cam.zoom - 0.3, duration: 4200, curve: 1.42, essential: true });
    await Promise.race([landed, skip]);
  }
  await loaded;
  finishOpening();
}
function finishOpening() {
  if (!document.body.classList.contains("is-opening")) return;
  try {
    sessionStorage.setItem(OPENED, "1");
  } catch {
    /* It plays again next time. */
  }
  lmap?.map.stop();
  const settle = () => {
    document.body.classList.remove("is-opening");
    $("#opening").hidden = true;
  };
  // The map settles into its place beside the roles as one motion where the browser can.
  if (document.startViewTransition && !reduced()) document.startViewTransition(settle);
  else settle();
  setTimeout(() => {
    resizeMap();
    render();
    fitToRoles(true);
  }, 60);
}

/* ---------- Sheet: a role or a company, as an overlay ---------- */
// On wide screens the sheet sits over the map and the list stays usable beside it (not modal).
// Below that it covers the page, so everything behind it is made inert until it closes.
const BEHIND = ".top, .quick, .shell, .map-pill, .tabbar";
function showSheet(html, from) {
  opener = from ?? document.activeElement;
  const sheet = $("#sheet");
  const wasOpen = !sheet.hidden;
  $("#sheet-body").innerHTML = html;
  $("#sheet-body").scrollTop = 0;
  for (const el of $$("[data-close]", sheet)) el.innerHTML = icon.close(18);
  // Over Job Map on a wide screen the sheet is a panel beside the map (RemJobs' company panel);
  // over the list, or on smaller screens, it is a modal overlay.
  const modal = !(state.view === "map" && matchMedia("(min-width: 1000px)").matches);
  sheet.setAttribute("aria-modal", String(modal));
  sheet.hidden = false;
  $("#scrim").hidden = !modal;
  for (const el of $$(BEHIND)) el.inert = modal;
  document.body.classList.add("has-sheet");
  // It grows out of what was tapped (a card, a pin or a row), then settles.
  const src = from?.closest?.(".card, .pin, .mini, .company-row") ?? null;
  if (!reduced() && !wasOpen) {
    const b = sheet.getBoundingClientRect();
    const a = src?.getBoundingClientRect();
    if (a && a.width && !phone.matches) {
      sheet.animate(
        [
          { transformOrigin: "0 0", transform: `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width}, ${Math.max(0.08, a.height / b.height)})`, opacity: 0.2 },
          { transformOrigin: "0 0", transform: "none", opacity: 1 },
        ],
        { duration: 480, easing: "cubic-bezier(.16,1,.3,1)" },
      );
    } else sheet.animate([{ transform: "translateY(24px)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 380, easing: "cubic-bezier(.16,1,.3,1)" });
  }
  $("#sheet-title")?.focus({ preventScroll: true });
}
function closeSheet() {
  const sheet = $("#sheet");
  if (sheet.hidden) return;
  sheet.hidden = true;
  $("#scrim").hidden = true;
  for (const el of $$(BEHIND)) el.inert = false;
  document.body.classList.remove("has-sheet");
  sheetRole = null;
  pins?.select(null);
  sound.play("close");
  if (opener && document.contains(opener)) opener.focus({ preventScroll: true });
}

function roleRow(r) {
  return `<li><button type="button" class="mini" ${tier(r) === 2 ? `data-pass="${r.id}"` : `data-open="${r.id}"`}>
    ${logoTile(r.company, 30)}
    <span class="mini-text"><strong>${h(tier(r) === 2 ? `${r.familyLabel} role` : r.title)}</strong><span>${h(r.company.name)} · ${h(when(r))}</span></span>
    ${r.locked ? `<i class="mini-lock">${icon.lock(13)}<span class="sr-only">Locked on Free</span></i>` : ""}
  </button></li>`;
}

function roleSheet(r) {
  const read = r.read;
  const city = r.cityLabel ?? index.cityInfo.label;
  const like = sorted(
    index.roles.filter((x) => x.family === r.family && x.id !== r.id && !guest.isHidden(x)),
    "newest",
    new Map(),
  ).slice(0, 4);
  const sameCompany = index.roles.filter((x) => x.company.id === r.company.id && x.id !== r.id);
  const familyCount = index.roles.filter((x) => x.family === r.family).length;
  const sponsorFamily = isUK() ? index.roles.filter((x) => x.family === r.family && x.company.sponsor).length : 0;
  const saved = guest.saved.has(r.id);
  const top = guest.top.has(r.id);
  const lockedTitle = tier(r) === 2;
  const title = lockedTitle ? `${r.familyLabel} role at ${r.company.name}` : r.title;
  const text = read?.hasText ? read.text : null;
  return `
    <div class="sheet-head glass">
      ${logoTile(r.company, 40)}
      <div class="sheet-co">
        ${r.company.locked ? `<strong>${h(r.company.name)}</strong>` : `<button type="button" class="co-name" data-company-open="${h(r.company.id)}">${h(r.company.name)}</button>`}
        <span>${h(placeWord(r))}</span>
      </div>
      <button type="button" class="icon-btn" data-close aria-label="Close"></button>
    </div>
    <div class="sheet-inner">
    <h2 class="sheet-title" id="sheet-title" tabindex="-1">${h(title)}</h2>
    <p class="sheet-when">${h(when(r))}${isNew(r) ? ` · <span class="new">New</span>` : ""}${r.company.sponsor ? ` · <span class="tag-visa">Visa sponsor</span>` : ""}</p>
    <div class="sheet-actions">
      ${
        r.locked
          ? `<button type="button" class="btn btn-primary" data-pass="${r.id}">${icon.lock(16)} Open with a pass</button>`
          : `<a class="btn btn-primary" href="${h(r.url)}" target="_blank" rel="noopener" data-apply="${r.id}">Apply on ${h(r.company.name)}’s site</a>`
      }
      <button type="button" class="btn btn-ghost" data-save="${r.id}" aria-pressed="${saved}">${icon.save(16, saved)} ${saved ? "Saved" : "Save"}</button>
      <button type="button" class="btn btn-ghost" data-top="${r.id}" aria-pressed="${top}">${icon.star(16, top)} ${top ? "Top pick" : "Make Top pick"}</button>
      <button type="button" class="icon-btn" data-menu="${r.id}" aria-haspopup="menu" aria-label="More for this role">${icon.more(18)}</button>
    </div>
    ${r.locked ? "" : `<p class="sheet-note">Applying happens on the employer’s site. Opening it never marks the role as applied.</p>`}
    ${factsList(r, index)}
    ${read && (read.tools.length || read.skills.length) ? `<section class="sheet-sec"><h3>Named in this posting</h3>${namedList(r)}</section>` : ""}
    <section class="sheet-sec"><h3>Pay for ${h(r.familyLabel)} roles in ${h(city)}</h3>${payContext(r, index)}</section>
    ${
      r.locked
        ? `<section class="sheet-sec pass-box"><h3>${icon.lock(16)} The description and apply link open with a pass</h3>
            <p>EzJobs never sends locked text to your browser, so there is nothing hidden behind a blur here. Passes start at £3.99 a week.</p>
            <button type="button" class="btn btn-dark" data-pass="${r.id}">See passes</button></section>`
        : text
          ? `<section class="sheet-sec"><h3>About the role</h3><div class="jd ${text.length > 1400 ? "is-clipped" : ""}" id="jd">${postingHtml(text)}</div>${text.length > 1400 ? `<button type="button" class="link-btn" data-jd>Read the whole posting</button>` : ""}</section>`
          : `<section class="sheet-sec"><h3>About the role</h3><p class="muted">${read ? "This board shares no text for the role. Read it on the employer’s site." : "Reading the posting"}</p></section>`
    }
    ${like.length ? `<section class="sheet-sec"><h3>More like this</h3><ul class="minis">${like.map(roleRow).join("")}</ul></section>` : ""}
    ${sameCompany.length ? `<section class="sheet-sec"><h3>More at ${h(r.company.name)} · ${n(sameCompany.length)}</h3><ul class="minis">${sameCompany.slice(0, 4).map(roleRow).join("")}</ul></section>` : ""}
    <div class="cross">
      <button type="button" class="cross-link" data-cross-family="${r.family}">Every ${h(r.familyLabel)} role in ${h(city)} · ${n(familyCount)}</button>
      ${sponsorFamily ? `<button type="button" class="cross-link" data-cross-sponsor="${r.family}">${h(r.familyLabel)} roles at licensed sponsors · ${n(sponsorFamily)}</button>` : ""}
      ${lockedTitle ? "" : `<a class="cross-link" href="${roleHref(r)}">The role’s own page, for sharing and search</a>`}
    </div>
    </div>`;
}

async function openRole(r, from) {
  if (!r) return;
  sheetRole = r;
  sound.play("open");
  pins?.select(r.company.id);
  showSheet(roleSheet(r), from);
  if (!r.locked && !r.read) {
    const detail = await roleText(r.id);
    if (detail && !detail.locked) {
      r.read = readPosting(detail, r);
      delete r._hay;
      if (sheetRole === r) {
        const top = $("#sheet-body").scrollTop;
        $("#sheet-body").innerHTML = roleSheet(r);
        for (const el of $$("[data-close]", $("#sheet"))) el.innerHTML = icon.close(18);
        $("#sheet-body").scrollTop = top;
      }
    }
  }
}

async function openCompany(id, from) {
  const roles = index.roles.filter((r) => r.company.id === id);
  if (!roles.length) return;
  const c = roles[0].company;
  sheetRole = null;
  sound.play("open");
  pins?.select(id);
  const families = Object.entries(roles.reduce((t, r) => ((t[r.familyLabel] = (t[r.familyLabel] ?? 0) + 1), t), {})).sort((a, b) => b[1] - a[1]);
  const pays = roles.filter((r) => r.read?.pay?.period === "year");
  const following = guest.saved.has(`company:${id}`);
  const ordered = sorted(roles, "newest", new Map());
  const html = `
    <div class="sheet-head glass">
      ${logoTile(c, 40)}
      <div class="sheet-co"><span>${h(placeWord(roles[0]))}</span></div>
      <button type="button" class="icon-btn" data-close aria-label="Close"></button>
    </div>
    <div class="sheet-inner">
    <h2 class="sheet-title" id="sheet-title" tabindex="-1">${h(c.name)}</h2>
    <p class="sheet-when">${plural(roles.length, "role")} in ${h(roles[0].cityLabel ?? index.cityInfo.label)} · newest ${h(ago(ordered[0].when) ?? "")}${c.sponsor ? ` · <span class="tag-visa">Visa sponsor</span>` : ""}</p>
    <div class="sheet-actions">
      <button type="button" class="btn btn-ghost" data-follow="${h(id)}" aria-pressed="${following}">${icon.bell(16)} ${following ? "Following" : "Follow company"}</button>
      ${c.careers ? `<a class="btn btn-ghost" href="${h(c.careers)}" target="_blank" rel="noopener">Job portal</a>` : ""}
      <a class="btn btn-ghost" href="/company/${encodeURIComponent(id)}${cityOf(roles[0]) === "london" ? "" : `?city=${cityOf(roles[0])}`}">Company page</a>
    </div>
    <section class="sheet-sec"><h3>Hiring for</h3><ul class="named">${families.map(([f, k]) => `<li>${h(f)} · ${n(k)}</li>`).join("")}</ul></section>
    ${pays.length ? `<section class="sheet-sec"><h3>Pay stated here</h3><p>${h(pays.map((r) => payText(r)).join(" · "))}</p><p class="muted">From ${plural(pays.length, "posting")} that state yearly pay.</p></section>` : ""}
    ${c.sponsor ? `<section class="sheet-sec"><h3>Visa sponsor licence</h3><p>${h(c.sponsor.name)}${c.sponsor.rating ? `, ${h(c.sponsor.rating)}` : ""}${c.sponsor.routes?.length ? `. Routes: ${h(c.sponsor.routes.join(", "))}` : ""}.</p><p class="muted">From the Home Office register of licensed sponsors. A licence means the employer can sponsor; it does not mean a role is sponsored.</p></section>` : ""}
    <section class="sheet-sec"><h3>Roles</h3><ul class="minis">${ordered.slice(0, 30).map(roleRow).join("")}</ul></section>
    <section class="sheet-sec" id="not-listed"></section>
    </div>`;
  showSheet(html, from);
  const sumCity = cityOf(roles[0]);
  if (!cities.find((x) => x.id === sumCity)?.live) return;
  const summary = await companySummary(sumCity, id);
  if (summary && $("#not-listed")) {
    const older = Math.max(0, summary.open - summary.fresh);
    const elsewhere = summary.places?.filter((p) => !/london|manchester/i.test(p.place)) ?? [];
    $("#not-listed").innerHTML =
      older || elsewhere.length || summary.board_total
        ? `<div class="not-listed"><h3>Not listed on EzJobs</h3>
          <p>${older ? `${plural(older, "older role")} in ${h(roles[0].cityLabel ?? index.cityInfo.label)} (posted more than 21 days ago). ` : ""}${elsewhere.length ? `${plural(elsewhere.reduce((t, p) => t + p.count, 0), "role")} in other places. ` : ""}${summary.board_total ? `${plural(summary.board_total, "role")} on its board in all.` : ""}</p>
          ${c.careers ? `<a href="${h(c.careers)}" target="_blank" rel="noopener">See them on the job portal</a>` : ""}</div>`
        : "";
  }
}

/* ---------- Glass panels: filters on the map, the city picker, appearance ---------- */
let popState = null;
function openPop(anchor, kind, renderFn, { wide = false } = {}) {
  if (popState?.kind === kind) return closePop();
  closePop(false);
  const pop = $("#pop");
  popState = { kind, anchor, render: renderFn };
  pop.className = `pop glass glass-dense ${wide ? "pop-wide" : ""}`;
  pop.innerHTML = renderFn();
  pop.hidden = false;
  anchor.setAttribute("aria-expanded", "true");
  placePop();
  if (!reduced()) pop.animate([{ opacity: 0, transform: "translateY(-6px) scale(.98)" }, { opacity: 1, transform: "none" }], { duration: 260, easing: "cubic-bezier(.16,1,.3,1)" });
  (pop.querySelector("[data-autofocus]") ?? pop.querySelector('[aria-checked="true"], [aria-current="true"], button, input'))?.focus();
  document.addEventListener("pointerdown", popOutside, true);
}
function placePop() {
  if (!popState) return;
  const pop = $("#pop");
  const r = popState.anchor.getBoundingClientRect();
  const w = Math.min(pop.offsetWidth, innerWidth - 16);
  pop.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2))}px`;
  pop.style.top = `${Math.min(r.bottom + 8, innerHeight - 120)}px`;
  pop.style.maxHeight = `${innerHeight - Math.min(r.bottom + 8, innerHeight - 120) - 12}px`;
}
function refreshPop() {
  if (!popState || !document.contains(popState.anchor)) {
    // The anchor was redrawn (the map bar re-renders): find its new self.
    if (popState) {
      const sel = popState.kind.startsWith("bar:") ? `[data-bar="${popState.kind.slice(4)}"]` : null;
      const next = sel && $(sel);
      if (!next) return closePop(false);
      popState.anchor = next;
      next.setAttribute("aria-expanded", "true");
    } else return;
  }
  const pop = $("#pop");
  const focusKey = document.activeElement && pop.contains(document.activeElement) ? keyOf(document.activeElement) : null;
  const scroll = pop.querySelector(".pop-body, .city-groups")?.scrollTop ?? 0;
  pop.innerHTML = popState.render();
  const body = pop.querySelector(".pop-body, .city-groups");
  if (body) body.scrollTop = scroll;
  if (focusKey) pop.querySelector(focusKey)?.focus();
}
const keyOf = (el) => {
  for (const a of ["data-group", "data-posted", "data-ap", "data-go-city", "data-more-fams"]) if (el.hasAttribute(a)) return `[${a}="${CSS.escape(el.getAttribute(a))}"]${el.dataset.value != null ? `[data-value="${CSS.escape(el.dataset.value)}"]` : ""}`;
  return el.id ? `#${CSS.escape(el.id)}` : null;
};
function closePop(focusBack = true) {
  if (!popState) return;
  const { anchor } = popState;
  popState = null;
  $("#pop").hidden = true;
  anchor.setAttribute("aria-expanded", "false");
  document.removeEventListener("pointerdown", popOutside, true);
  if (focusBack && document.contains(anchor)) anchor.focus();
}
function popOutside(e) {
  if (!popState) return;
  if ($("#pop").contains(e.target) || popState.anchor.contains(e.target)) return;
  closePop(false);
}

function cityPicker(filter = "") {
  const f = filter.trim().toLowerCase();
  const byRegion = REGIONS.map((region) => ({ region, list: cities.filter((c) => c.region === region && (!f || `${c.label} ${c.short} ${c.region}`.toLowerCase().includes(f))).sort((a, b) => (b.roles ?? 0) - (a.roles ?? 0)) })).filter((g) => g.list.length);
  const everywhere = !f || "everywhere worldwide all".includes(f);
  return `<div class="pop-head"><h2 class="pop-title" id="pop-title">Choose a city</h2><button type="button" class="icon-btn" data-pop-close aria-label="Close">${icon.close(16)}</button></div>
    <label class="pop-search"><span class="sr-only">Find a city</span>${icon.search(16)}<input type="search" id="city-find" placeholder="Find a city" value="${h(filter)}" autocomplete="off" data-autofocus></label>
    <div class="city-groups">
      ${
        everywhere
          ? `<section class="city-all"><ul><li><button type="button" class="city-opt" data-go-city="world" ${state.city === "world" ? 'aria-current="true"' : ""}><strong>Everywhere</strong><span>${n(EVERYWHERE.roles)} roles in ${n(bubbleCities().length)} cities across ${n(countryCount())} countries</span></button></li></ul></section>`
          : ""
      }
      ${
        byRegion.length
          ? byRegion
              .map(
                (g) => `<section><h3 class="label">${h(g.region)}</h3><ul>${g.list
                  .map(
                    (c) => `<li><button type="button" class="city-opt" data-go-city="${h(c.id)}" ${c.id === state.city ? 'aria-current="true"' : ""}>
                      <strong>${h(c.label)}</strong><span>${n(c.roles ?? 0)} roles · ${n(c.companies ?? 0)} companies</span></button></li>`,
                  )
                  .join("")}</ul></section>`,
              )
              .join("")
          : `<p class="muted">No city matches “${h(filter)}”.</p>`
      }
    </div>
    <p class="pop-note">London and Manchester are live from the EzJobs catalogue. Every other city is read from employers’ own public job boards for this prototype.</p>`;
}

function openMenu(button, items) {
  const menu = $("#menu");
  menu.innerHTML = items.map((it, i) => `<button type="button" role="menuitem" data-i="${i}" tabindex="-1">${it.icon ?? ""}<span>${h(it.label)}</span></button>`).join("");
  menu.hidden = false;
  const r = button.getBoundingClientRect();
  const w = 260;
  menu.style.width = `${w}px`;
  menu.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, r.right - w))}px`;
  const below = r.bottom + 6 + menu.offsetHeight < innerHeight;
  menu.style.top = `${below ? r.bottom + 6 : Math.max(8, r.top - 6 - menu.offsetHeight)}px`;
  button.setAttribute("aria-expanded", "true");
  const close = (focusBack = true) => {
    menu.hidden = true;
    button.setAttribute("aria-expanded", "false");
    document.removeEventListener("pointerdown", outside, true);
    if (focusBack && document.contains(button)) button.focus();
  };
  const outside = (e) => {
    if (!menu.contains(e.target) && e.target !== button) close(false);
  };
  document.addEventListener("pointerdown", outside, true);
  menu.onkeydown = (e) => {
    const all = $$("button", menu);
    const at = all.indexOf(document.activeElement);
    if (e.key === "ArrowDown") all[(at + 1) % all.length].focus();
    else if (e.key === "ArrowUp") all[(at - 1 + all.length) % all.length].focus();
    else if (e.key === "Home") all[0].focus();
    else if (e.key === "End") all[all.length - 1].focus();
    else if (e.key === "Escape" || e.key === "Tab") {
      e.preventDefault();
      e.stopPropagation();
      close();
      return;
    } else return;
    e.preventDefault();
  };
  menu.onclick = (e) => {
    const b = e.target.closest("[data-i]");
    if (!b) return;
    close();
    items[Number(b.dataset.i)].run();
  };
  $("button", menu)?.focus();
}

function roleMenu(r, button) {
  const top = guest.top.has(r.id);
  openMenu(button, [
    ...(r.locked ? [] : [{ label: top ? "Remove Top pick" : "Make Top pick", icon: icon.star(16, top), run: () => toggleTop(r) }]),
    { label: "Hide this role", icon: icon.eyeOff(16), run: () => hideRole(r) },
    { label: `Hide every role at ${r.company.name}`, icon: icon.eyeOff(16), run: () => hideCompany(r) },
    { label: "Show on the map", icon: icon.pin(16), run: () => showOnMap(r) },
    ...(tier(r) === 2 ? [] : [{ label: "Open the role’s page", icon: icon.copy(16), run: () => (location.href = roleHref(r)) }]),
    { label: "Copy link", icon: icon.copy(16), run: () => copyLink(r) },
  ]);
}

function openPass(r, from) {
  sound.play("open");
  const d = $("#pass-dialog");
  d.innerHTML = `
    <div class="dialog-head"><h2 id="pass-title">Open every company and role</h2><button type="button" class="icon-btn" data-close aria-label="Close">${icon.close(18)}</button></div>
    <div class="dialog-body">
      <p>${r ? `This ${h(r.familyLabel)} role${r.company.locked ? " and its company" : ""} open with a pass, with every description and apply link ${h(inPlace())}.` : "A pass opens every company, description and apply link."}</p>
      <ul class="passes">
        <li><strong>Weekly</strong><span>£3.99 a week</span></li>
        <li><strong>Monthly</strong><span>£11.99 a month</span></li>
        <li><strong>Quarterly</strong><span>£27.99 for three months</span></li>
      </ul>
      <p class="proto-note">Prototype: checkout is not connected here.</p>
    </div>
    <div class="dialog-foot"><button type="button" class="btn btn-ghost" data-close>Not now</button><button type="button" class="btn btn-primary" data-close>Choose a pass</button></div>`;
  openDialog(d, from);
}

function openAlerts(from) {
  const d = $("#alerts-dialog");
  const summary = chips(state, index).map((c) => c.label);
  d.innerHTML = `
    <form method="dialog" class="alerts-form">
      <div class="dialog-head"><h2 id="alerts-title">New roles like these</h2><button type="button" class="icon-btn" data-close aria-label="Close">${icon.close(18)}</button></div>
      <div class="dialog-body">
        <p class="alert-summary"><strong>${h(summary.length ? summary.join(" · ") : "Every role")}</strong> ${h(inPlace())}</p>
        <fieldset><legend>How should we tell you?</legend>
          <label class="radio"><input type="radio" name="how" value="email" checked><span><strong>Email me</strong><small>A short list of new roles, with one link to stop.</small></span></label>
          <label class="radio"><input type="radio" name="how" value="visit"><span><strong>Show me when I come back</strong><small>New roles since your last visit, marked New. No email.</small></span></label>
        </fieldset>
        <fieldset class="often"><legend>How often?</legend>
          <label class="radio inline"><input type="radio" name="often" value="daily" checked><span>Daily</span></label>
          <label class="radio inline"><input type="radio" name="often" value="weekly"><span>Weekly</span></label>
        </fieldset>
        <label class="field"><span>Email</span><input type="email" name="email" autocomplete="off" placeholder="you@example.com"></label>
        <p class="proto-note">Prototype: nothing is sent and nothing is stored. Which of the two ways to start with is your decision (P2 on the review page).</p>
      </div>
      <div class="dialog-foot"><button type="button" class="btn btn-ghost" data-close>Cancel</button><button type="submit" class="btn btn-primary">Save alert</button></div>
    </form>`;
  const form = $("form", d);
  const sync = () => {
    const email = form.how.value === "email";
    $(".field", form).hidden = !email;
    $(".often", form).hidden = !email;
  };
  form.addEventListener("change", sync);
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    closeDialog(d);
    toast(form.how.value === "email" ? "Alert saved in this prototype only. Nothing will be sent." : "We’ll mark new roles like these when you come back.");
  });
  sync();
  openDialog(d, from);
}

function openDialog(d, from) {
  opener = from ?? document.activeElement;
  for (const el of $$("[data-close]", d)) if (!el.innerHTML.trim()) el.innerHTML = icon.close(18);
  d.showModal();
  if (!reduced()) d.animate([{ transform: "translateY(12px) scale(.98)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 320, easing: "cubic-bezier(.16,1,.3,1)" });
}
function closeDialog(d) {
  if (d.open) d.close();
}

function openFilters(from) {
  const d = $("#filters-dialog");
  opener = from ?? document.activeElement;
  render();
  renderFacets($("#filters-body"), counts(index.roles, state, extra()), "dialog");
  openDialog(d, from);
}

function accountMenu(button) {
  openMenu(button, [
    { label: "Log in or sign up", run: () => toast("Prototype: sign-in is unchanged from the product.") },
    { label: "Appearance", icon: icon.palette(16), run: () => openPop($("#appearance-btn").offsetParent ? $("#appearance-btn") : button, "appearance", appearanceHtml) },
    { label: "How EzJobs works (moves to /about)", run: () => (location.href = "/review#about") },
    { label: "Salaries", run: () => (location.href = `/salaries${state.city === "london" ? "" : `?city=${state.city}`}`) },
    { label: `This week ${isWorld() ? "in London" : `in ${index.cityInfo.label}`}`, run: () => (location.href = `/report${isWorld() || state.city === "london" ? "" : `?city=${state.city}`}`) },
    { label: "Pricing", run: () => openPass(null, button) },
  ]);
}

/* ---------- Actions ---------- */
let toastTimer = 0;
function toast(message, action) {
  const t = $("#toast");
  t.innerHTML = `<span>${h(message)}</span>${action ? `<button type="button" class="link-btn" data-undo>${h(action.label)}</button>` : ""}`;
  t.hidden = false;
  clearTimeout(toastTimer);
  const hide = () => (t.hidden = true);
  toastTimer = setTimeout(hide, 5200);
  t.onmouseenter = () => clearTimeout(toastTimer);
  t.onmouseleave = () => (toastTimer = setTimeout(hide, 2400));
  if (action)
    $("[data-undo]", t).onclick = () => {
      action.run();
      hide();
    };
}
function persistAndRender() {
  guest.persist();
  render();
  if (sheetRole && !$("#sheet").hidden) {
    const top = $("#sheet-body").scrollTop;
    $("#sheet-body").innerHTML = roleSheet(sheetRole);
    for (const el of $$("[data-close]", $("#sheet"))) el.innerHTML = icon.close(18);
    $("#sheet-body").scrollTop = top;
  }
}
const byId = (id) => index.roles.find((r) => r.id === id);
function toggleSave(r) {
  if (guest.saved.has(r.id)) {
    guest.saved.delete(r.id);
    guest.top.delete(r.id);
    toast("Removed from Saved.");
  } else {
    guest.saved.add(r.id);
    sound.play("save");
    toast("Saved in this browser. Sign in to keep it on every device.");
  }
  persistAndRender();
}
function toggleTop(r) {
  if (guest.top.has(r.id)) {
    guest.top.delete(r.id);
    toast("No longer a Top pick. It stays saved, and any application work is kept.");
  } else {
    guest.top.add(r.id);
    guest.saved.add(r.id);
    sound.play("save");
    toast("Top pick. In the product this adds one application to your tracker, never marked as applied.");
  }
  persistAndRender();
}
function later(r) {
  const was = guest.saved.has(r.id);
  guest.saved.add(r.id);
  sound.play("swipe");
  persistAndRender();
  toast("Kept for later in Saved.", { label: "Undo", run: () => (was || guest.saved.delete(r.id), persistAndRender()) });
}
function hideRole(r) {
  guest.hiddenRoles.add(r.id);
  closeSheet();
  persistAndRender();
  toast("Role hidden. Find it under Saved to show it again.", { label: "Undo", run: () => (guest.hiddenRoles.delete(r.id), persistAndRender()) });
}
function hideCompany(r) {
  guest.hiddenCompanies.add(r.company.id);
  closeSheet();
  persistAndRender();
  toast(`Every role at ${r.company.name} hidden.`, { label: "Undo", run: () => (guest.hiddenCompanies.delete(r.company.id), persistAndRender()) });
}
async function showOnMap(r) {
  closeSheet();
  set((s) => (s.view = "map"));
  await ensureMap();
  resizeMap();
  if (r.office) lmap.map.flyTo({ center: [r.office.lng, r.office.lat], zoom: 15.2, duration: reduced() ? 0 : 900 });
  pins.select(r.company.id);
}
async function copyLink(r) {
  const url = new URL(roleHref(r), location.href).href;
  try {
    await navigator.clipboard.writeText(url);
    toast("Link copied.");
  } catch {
    toast(url);
  }
}

/* ---------- Phone swipes: right for Top pick, left for later (as the companion does) ---------- */
function wireSwipes() {
  for (const li of $$("#cards .card:not(.card-locked)")) {
    const art = $("article", li);
    if (!art || li.dataset.swipe) continue;
    li.dataset.swipe = "1";
    let x0 = 0,
      y0 = 0,
      dx = 0,
      active = false,
      decided = false;
    art.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" || e.target.closest("a,button:not(.card-open)")) return;
      x0 = e.clientX;
      y0 = e.clientY;
      dx = 0;
      active = true;
      decided = false;
    });
    art.addEventListener("pointermove", (e) => {
      if (!active) return;
      const mx = e.clientX - x0,
        my = e.clientY - y0;
      if (!decided) {
        if (Math.abs(mx) < 10 && Math.abs(my) < 10) return;
        decided = true;
        if (Math.abs(my) > Math.abs(mx)) return (active = false);
        art.setPointerCapture(e.pointerId);
        li.classList.add("is-dragging");
      }
      dx = mx;
      art.style.transform = `translateX(${dx}px) rotate(${dx / 40}deg)`;
      li.dataset.dir = dx > 0 ? "right" : "left";
      li.classList.toggle("is-armed", Math.abs(dx) > 96);
      $(".tray-right", li).textContent = dx > 96 ? "Release to add" : "Top pick";
      $(".tray-left", li).textContent = dx < -96 ? "Release for later" : "Later";
    });
    const end = () => {
      if (!active) return;
      active = false;
      li.classList.remove("is-dragging", "is-armed");
      art.style.transform = "";
      const r = byId(li.dataset.id);
      if (decided && r && dx > 96) toggleTop(r);
      else if (decided && r && dx < -96) later(r);
    };
    art.addEventListener("pointerup", end);
    art.addEventListener("pointercancel", () => {
      active = false;
      li.classList.remove("is-dragging", "is-armed");
      art.style.transform = "";
    });
  }
}

/** Liquid refraction for .glass.lens, where the browser can bend what is behind it (Chromium). */
function liquidLens() {
  const chromium = !!window.chrome && !/Firefox/.test(navigator.userAgent);
  if (!chromium || document.getElementById("lens")) return;
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("width", "0");
  svg.setAttribute("height", "0");
  svg.setAttribute("aria-hidden", "true");
  svg.style.position = "absolute";
  svg.innerHTML = `<filter id="lens" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency="0.006 0.009" numOctaves="2" seed="11" result="n"/>
    <feGaussianBlur in="n" stdDeviation="2" result="s"/>
    <feDisplacementMap in="SourceGraphic" in2="s" scale="26" xChannelSelector="R" yChannelSelector="G"/>
  </filter>`;
  document.body.append(svg);
  document.documentElement.classList.add("can-lens");
}

/* ---------- Wiring ---------- */
const picker = (anchor) => openPop(anchor, "city", () => cityPicker($("#city-find")?.value ?? ""), { wide: true });
function wire() {
  let typing = 0;
  $("#q").addEventListener("input", (e) => {
    clearTimeout(typing);
    typing = setTimeout(() => set((s) => (s.q = e.target.value.trim())), 140);
  });
  // The map's capsule search is the same search as the Filters card's.
  $("#mq").addEventListener("input", (e) => {
    clearTimeout(typing);
    $("#q").value = e.target.value;
    typing = setTimeout(() => set((s) => (s.q = e.target.value.trim())), 140);
  });
  $("#mv-search").addEventListener("submit", (e) => {
    e.preventDefault();
    set((s) => (s.q = $("#mq").value.trim()));
  });
  $("#mv-city").addEventListener("click", (e) => picker(e.currentTarget));
  $("#mv-filters").addEventListener("click", (e) => openFilters(e.currentTarget));
  for (const b of $$(".mv-tool"))
    b.addEventListener("click", async () => {
      sound.play("tap");
      const tool = b.dataset.tool;
      if (tool === "layers") return openPop(b, "appearance", appearanceHtml);
      if (!lmap) await ensureMap();
      if (tool === "in") lmap.map.zoomIn();
      else if (tool === "out") lmap.map.zoomOut();
      else if (tool === "globe") goCity("world");
      else if (tool === "fit") fitToRoles(true);
    });
  $("#search-form").addEventListener("submit", (e) => {
    e.preventDefault();
    set((s) => (s.q = $("#q").value.trim()));
    $("#results").focus({ preventScroll: false });
  });
  $("#city-search").addEventListener("click", (e) => picker(e.currentTarget));
  $("#city-change").addEventListener("click", (e) => picker(e.currentTarget));
  // Cmd or Ctrl K finds a city, as on RemJobs' map.
  document.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      picker(state.view === "map" ? $("#mv-city") : $("#city-change"));
    }
  });
  $("#appearance-btn").addEventListener("click", (e) => openPop(e.currentTarget, "appearance", appearanceHtml));
  $("#account-btn").addEventListener("click", (e) => accountMenu(e.currentTarget));
  $("#opening-skip").addEventListener("click", () => skipOpening?.());
  // Starting to search ends the opening: the reader came to work.
  for (const q of ["#q", "#mq"]) $(q).addEventListener("focus", () => document.body.classList.contains("is-opening") && skipOpening?.());
  $("#sound-btn").addEventListener("click", () => {
    sound.on = !sound.on;
    paintSound();
    sound.play("tap");
  });
  for (const a of $$(".rj-tabs a"))
    a.addEventListener("click", (e) => {
      e.preventDefault();
      if (state.view === a.dataset.view) return;
      sound.play("tap");
      glide(() => set((s) => (s.view = a.dataset.view)));
    });
  $("#map-pill").addEventListener("click", () => {
    sound.play("tap");
    glide(() => set((s) => (s.view = s.view === "map" ? "list" : "map")));
  });
  for (const b of $$(".tabbar button"))
    b.addEventListener("click", () => {
      sound.play("tap");
      if (b.dataset.tab === "you") return accountMenu(b);
      set((s) => {
        s.tab = b.dataset.tab;
        s.view = "list";
      });
      window.scrollTo({ top: 0, behavior: reduced() ? "auto" : "smooth" });
    });
  $("#filters-clear").addEventListener("click", () => set((s) => Object.assign(s, { posted: 0, fam: [], lvl: [], wp: [], pay: false, visa: false, open: false })));
  $("#filters-show").addEventListener("click", () => closeDialog($("#filters-dialog")));
  $("#scrim").addEventListener("click", closeSheet);
  for (const d of $$("dialog"))
    d.addEventListener("close", () => {
      if (opener && document.contains(opener)) opener.focus({ preventScroll: true });
    });
  addEventListener("popstate", async () => {
    const next = new URLSearchParams(location.search).get("city") || "london";
    if (next !== state.city) await goCity(next);
    state = routeState();
    render();
    resizeMap();
  });
  onAppearance((now, before) => {
    if (lmap && (now.basemap !== before.basemap || now.look !== before.look)) lmap.setLook(now.basemap, now.look);
    refreshPop();
  });
  addEventListener("resize", () => placePop());

  // One delegated handler for everything rendered.
  document.addEventListener("click", (e) => {
    const t = e.target.closest("button, a");
    if (!t) {
      // The whole card opens the role; its buttons keep their own jobs.
      const art = e.target.closest(".card:not(.card-locked) article");
      if (art) openRole(byId(art.closest(".card").dataset.id), $(".card-open", art));
      return;
    }
    const d = t.dataset;
    if (t.closest("dialog") && "close" in d) return closeDialog(t.closest("dialog"));
    if ("close" in d) return closeSheet();
    if ("popClose" in d) return closePop();
    if (d.ap) {
      sound.play("tap");
      return setAppearance({ [d.ap]: d.value });
    }
    if (d.goCity) {
      sound.play("tap");
      return goCity(d.goCity);
    }
    if (d.bar) {
      sound.play("tap");
      return openPop(t, `bar:${d.bar}`, () => barPop(d.bar));
    }
    if (d.barClear) {
      const k = d.barClear;
      return set((s) => {
        if (k === "posted") s.posted = 0;
        else if (k === "more") Object.assign(s, { pay: false, visa: false, open: false });
        else s[k] = [];
      });
    }
    if ("railHide" in d) {
      return glide(() => {
        setRailHidden(true);
        render();
        $("[data-rail-show]")?.focus();
      });
    }
    if ("railShow" in d) {
      if (!matchMedia("(min-width: 1000px)").matches) return openFilters(t);
      return glide(() => {
        setRailHidden(false);
        render();
        $("[data-rail-hide]")?.focus();
      });
    }
    if (t.id === "ms-change") return picker(t);
    if (d.mapTab) {
      sound.play("tap");
      mapTab = d.mapTab;
      mapLimit = PAGE;
      return renderMapSide(matching(index.roles, state, extra()), true);
    }
    if (t.hasAttribute("data-map-more")) {
      mapLimit += PAGE;
      return renderMapSide(matching(index.roles, state, extra()), true);
    }
    if (d.fx) {
      fxOpen.has(d.fx) ? fxOpen.delete(d.fx) : fxOpen.add(d.fx);
      const open = fxOpen.has(d.fx);
      t.setAttribute("aria-expanded", String(open));
      const body = document.getElementById(t.getAttribute("aria-controls"));
      body.hidden = !open;
      if (open && !reduced()) body.animate([{ opacity: 0, transform: "translateY(-4px)" }, { opacity: 1, transform: "none" }], { duration: 260, easing: "cubic-bezier(.16,1,.3,1)" });
      return sound.play("tap");
    }
    if (d.group) {
      sound.play("tap");
      const v = d.value;
      popped = { group: d.group, value: v };
      return set((s) => {
        if (d.group === "fam" || d.group === "lvl") {
          const num = Number(v);
          s[d.group] = s[d.group].includes(num) ? s[d.group].filter((x) => x !== num) : [...s[d.group], num];
        } else if (d.group === "wp") s.wp = s.wp.includes(v) ? s.wp.filter((x) => x !== v) : [...s.wp, v];
        else s[d.group] = !s[d.group];
        if (s.tab === "saved") s.tab = "roles";
      });
    }
    if (d.posted !== undefined) {
      sound.play("tap");
      const days = Number(d.posted);
      return set((s) => (s.posted = (t.classList.contains("qchip") || t.classList.contains("mb-pill")) && s.posted === days ? 0 : days));
    }
    if ("moreFams" in d) {
      famOpen = !famOpen;
      return render();
    }
    if ("clear" in d) {
      $("#q").value = "";
      return set((s) => Object.assign(s, { q: "", posted: 0, fam: [], lvl: [], wp: [], pay: false, visa: false, open: false }));
    }
    if (d.chip) {
      const chip = chips(state, index).find((c) => c.key === d.chip);
      if (chip) set((s) => chip.remove(s));
      if (d.chip === "q") $("#q").value = "";
      return;
    }
    if (d.relax) {
      const chip = chips(state, index).find((c) => c.key === d.relax);
      if (chip) set((s) => chip.remove(s));
      if (d.relax === "q") $("#q").value = "";
      return;
    }
    if (d.tab && t.closest("#res-bar")) {
      if (state.tab === d.tab) return;
      sound.play("tap");
      return set((s) => (s.tab = d.tab));
    }
    if ("more" in d) {
      const y = scrollY;
      const panel = $("#results").scrollTop;
      limit += PAGE;
      render();
      window.scrollTo(0, y);
      $("#results").scrollTop = panel;
      return;
    }
    if (t.id === "alert-btn") return openAlerts(t);
    if (d.open) return openRole(byId(d.open), t);
    if (d.companyOpen) return openCompany(d.companyOpen, t);
    if (d.save) {
      e.preventDefault();
      return toggleSave(byId(d.save));
    }
    if (d.top) return toggleTop(byId(d.top));
    if (d.menu) return roleMenu(byId(d.menu), t);
    if (d.pass !== undefined) return openPass(d.pass ? byId(d.pass) : null, t);
    if (d.openFilters !== undefined) return openFilters(t);
    if (d.apply) return sound.play("tap");
    if (d.follow) {
      const key = `company:${d.follow}`;
      guest.saved.has(key) ? guest.saved.delete(key) : guest.saved.add(key);
      guest.persist();
      t.setAttribute("aria-pressed", String(guest.saved.has(key)));
      t.innerHTML = `${icon.bell(16)} ${guest.saved.has(key) ? "Following" : "Follow company"}`;
      return toast(guest.saved.has(key) ? "Following. New roles here will be marked New when you come back." : "No longer following.");
    }
    if (d.unhide) {
      guest.hiddenRoles.delete(d.unhide);
      return persistAndRender();
    }
    if (d.unhideCompany) {
      guest.hiddenCompanies.delete(d.unhideCompany);
      return persistAndRender();
    }
    if ("jd" in d) {
      $("#jd")?.classList.remove("is-clipped");
      return t.remove();
    }
    if (d.crossFamily) {
      closeSheet();
      return set((s) => Object.assign(s, { ...emptyState(s.city), view: s.view, fam: [Number(d.crossFamily)] }));
    }
    if (d.crossSponsor) {
      closeSheet();
      return set((s) => Object.assign(s, { ...emptyState(s.city), view: s.view, fam: [Number(d.crossSponsor)], visa: true }));
    }
  });
  document.addEventListener("change", (e) => {
    if (e.target.id === "sort" || e.target.id === "mp-sort") set((s) => (s.sort = e.target.value));
  });
  document.addEventListener("input", (e) => {
    if (e.target.id !== "city-find" || popState?.kind !== "city") return;
    const v = e.target.value;
    $("#pop .city-groups").outerHTML = new DOMParser().parseFromString(`<div>${cityPicker(v)}</div>`, "text/html").querySelector(".city-groups").outerHTML;
  });
  // Arrow keys inside panels: radio groups move their choice; the city list moves focus.
  $("#pop").addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      return closePop();
    }
    const nav = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (!nav) return;
    const radio = e.target.closest('[role="radio"]');
    if (radio) {
      const group = [...radio.closest('[role="radiogroup"]').querySelectorAll('[role="radio"]')];
      const next = group[(group.indexOf(radio) + nav + group.length) % group.length];
      e.preventDefault();
      next.click();
      requestAnimationFrame(() => $("#pop").querySelector(keyOf(next))?.focus());
      return;
    }
    if (e.target.matches(".city-opt, #city-find") && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      const all = $$("#pop .city-opt");
      const at = all.indexOf(e.target);
      e.preventDefault();
      all[Math.max(0, Math.min(all.length - 1, at + nav))]?.focus();
    }
  });
  // The posted switch in the rail is a radio group too.
  $("#rail").addEventListener("keydown", (e) => {
    const radio = e.target.closest(".posted-opt");
    const nav = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (!radio || !nav) return;
    const group = $$("#rail .posted-opt");
    const next = group[(group.indexOf(radio) + nav + group.length) % group.length];
    e.preventDefault();
    next.click();
    requestAnimationFrame(() => $(`#rail [data-posted="${next.dataset.posted}"]`)?.focus());
  });
  // Hovering a role lifts its company's pin on the map.
  $("#cards").addEventListener("pointerover", (e) => {
    const li = e.target.closest(".card[data-company]");
    pins?.highlight(li ? li.dataset.company : null);
  });
  $("#cards").addEventListener("pointerleave", () => pins?.highlight(null));
  $("#mapside").addEventListener("pointerover", (e) => pins?.highlight(e.target.closest("[data-company]")?.dataset.company ?? null));
  $("#mapside").addEventListener("pointerleave", () => pins?.highlight(null));
  $("#cards").addEventListener("focusin", (e) => {
    const li = e.target.closest(".card[data-company]");
    pins?.highlight(li ? li.dataset.company : null);
  });
  // Phone: arrow keys on a role title do what the swipes do.
  $("#cards").addEventListener("keydown", (e) => {
    if (!phone.matches || !e.target.matches(".card-open")) return;
    const r = byId(e.target.dataset.open);
    if (e.key === "ArrowRight") (e.preventDefault(), toggleTop(r));
    if (e.key === "ArrowLeft") (e.preventDefault(), later(r));
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (document.body.classList.contains("is-opening")) return skipOpening?.();
    if (!$("#menu").hidden || popState) return;
    if (!$("#sheet").hidden) {
      e.preventDefault();
      closeSheet();
    }
  });
  // "/" focuses search, as on most job boards; never while typing.
  document.addEventListener("keydown", (e) => {
    if (e.key === "/" && !e.target.closest("input, textarea, select, [contenteditable]")) {
      e.preventDefault();
      (state.view === "map" && !phone.matches ? $("#mq") : $("#q")).focus();
    }
  });
  for (const mq of [phone, docked])
    mq.addEventListener("change", () => {
      applyPanes();
      render();
      resizeMap();
    });
  void CITY_ZOOM;
}
