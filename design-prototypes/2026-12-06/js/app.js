// "Straight to roles": the prototype of the new `/` (6 December 2026).
// The first screen is roles: live counts, filters with counts, applied chips, a role list beside a
// docked map, and the map as an equal view. Built on the live public catalogue; nothing is sent.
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
  money,
  sound,
  guest,
  WORKPLACES,
} from "./data.js";
import { readPosting } from "./enrich.js";
import { POSTED, SORTS, readState, writeState, matching, counts, chips, bestRelaxation, sorted, companiesOf, workplaceOf, clone, emptyState } from "./facets.js";
import { createMap, Pins, placesOf, denseBounds } from "./map.js";
import { factsList, namedList, payContext, postingHtml, placeWord as placeIn, lvlLabel as levelIn } from "./facts.js";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const phone = matchMedia("(max-width: 600px)");
const docked = matchMedia("(min-width: 1280px)");
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const PAGE = 40;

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

/* ---------- Boot ---------- */
for (const el of $$("[data-icon]")) el.innerHTML = icon[el.dataset.icon]?.() ?? "";
for (const el of $$("[data-close]")) el.innerHTML = icon.close(18);
paintSound();
boot();

async function boot() {
  const initial = new URLSearchParams(location.search).get("city") || "london";
  renderSkeleton();
  [cities] = await Promise.all([loadCities()]);
  await switchCity(initial, location.search);
  wire();
}

async function switchCity(id, search = "") {
  const city = cities.find((c) => c.id === id) ?? cities[0];
  index = await loadCity(city.id);
  index.cityInfo = city;
  const totals = {};
  for (const r of index.roles) totals[r.family] = (totals[r.family] ?? 0) + 1;
  familyOrder = Object.keys(totals)
    .map(Number)
    .sort((a, b) => (a === -1) - (b === -1) || totals[b] - totals[a]);
  state = search ? readState(search, index) : { ...emptyState(city.id), view: state.view };
  state.city = city.id;
  $("#q").value = state.q;
  $("#city-chip").textContent = city.label;
  limit = PAGE;
  render();
  if (pins) {
    pins.select(null);
    fitToRoles(true);
  }
  // The posting text of open roles: pay, workplace, years and tools, read once per city.
  readPostings(city.id, index.roles).then(() => {
    for (const r of index.roles) delete r._hay;
    render();
  });
}

function renderSkeleton() {
  $("#cards").innerHTML = Array.from({ length: 6 }, () => `<li class="card skeleton" aria-hidden="true"><article></article></li>`).join("");
  $("#res-head").innerHTML = `<h1 class="res-title">Loading roles</h1>`;
}

/* ---------- State ---------- */
function set(change, { keepLimit = false } = {}) {
  change(state);
  if (!keepLimit) limit = PAGE;
  render();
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
  const x = extra();
  const list = matching(index.roles, state, x);
  const c = counts(index.roles, state, x);
  renderFacets($("#rail"), c, "rail");
  if ($("#filters-dialog").open) renderFacets($("#filters-body"), c, "dialog");
  $("#filters-show").textContent = `Show ${plural(list.length, "role")}`;
  const active = chips(state, index).filter((ch) => ch.key !== "q").length;
  $(".filters-count").hidden = !active;
  $(".filters-count").textContent = active;
  renderQuick(c);
  renderHead(list);
  renderTabs(list);
  renderChips();
  renderTools();
  renderNote();
  if (state.tab === "companies") renderCompanies(list);
  else if (state.tab === "saved") renderSaved();
  else renderRoles(list);
  paintSwitch();
  if (pins) pins.setPlaces(placesOf(matching(index.roles, state)));
  history.replaceState(null, "", `app.html${writeState(state, index)}`);
  document.title = `${n(list.length)} roles in ${index.cityInfo.label} · EzJobs prototype`;
  announce(`${plural(list.length, "role")} at ${plural(companiesOf(list).length, "company", "companies")}`);
  if (isMapShown()) ensureMap();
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

function famLabel(f) {
  return f === -1 ? "Other roles" : index.families[f];
}
const lvlLabel = (l) => levelIn(index, l);

function opt(group, value, label, count, pressed, note = "") {
  const zero = !count && !pressed;
  return `<li><button type="button" class="opt ${zero ? "zero" : ""}" data-group="${group}" data-value="${h(value)}" aria-pressed="${pressed}" ${zero ? "disabled" : ""}>
    <i class="box" aria-hidden="true"></i><span class="opt-label">${h(label)}${note ? ` <small>${h(note)}</small>` : ""}</span><span class="opt-count">${n(count ?? 0)}</span></button></li>`;
}

function renderFacets(host, c, where) {
  const anyChip = chips(state, index).some((ch) => ch.key !== "q");
  const fams = famOpen ? familyOrder : familyOrder.filter((f, i) => i < 10 || state.fam.includes(f));
  const read = index.roles.filter((r) => r.read).length;
  host.innerHTML = `
    <div class="facets" data-where="${where}">
      ${where === "rail" ? `<div class="facet-top"><h2 class="label">Filters</h2>${anyChip ? `<button type="button" class="link-btn" data-clear>Clear all</button>` : ""}</div>` : ""}
      <section class="facet">
        <h3 class="facet-h" id="${where}-posted">Posted within</h3>
        <div class="posted" role="radiogroup" aria-labelledby="${where}-posted">
          ${POSTED.map(
            (o) => `<button type="button" role="radio" class="posted-opt" data-posted="${o.days}" aria-checked="${state.posted === o.days}">
              <span>${o.label}</span><b>${n(c.posted[o.days] ?? 0)}</b></button>`,
          ).join("")}
        </div>
      </section>
      <section class="facet">
        <h3 class="facet-h">Role type</h3>
        <ul class="opts">${fams.map((f) => opt("fam", f, famLabel(f), c.fam[f], state.fam.includes(f))).join("")}</ul>
        ${familyOrder.length > 10 ? `<button type="button" class="link-btn" data-more-fams aria-expanded="${famOpen}">${famOpen ? "Show fewer" : `Show all ${familyOrder.length} role types`}</button>` : ""}
      </section>
      <section class="facet">
        <h3 class="facet-h">Level</h3>
        <ul class="opts">${[...index.levels.map((_, i) => i), -1].map((l) => opt("lvl", l, lvlLabel(l), c.lvl[l], state.lvl.includes(l))).join("")}</ul>
        <p class="facet-note">From words in the title.</p>
      </section>
      <section class="facet">
        <h3 class="facet-h">Workplace</h3>
        <ul class="opts">${WORKPLACES.map((w) => opt("wp", w, w, c.wp[w], state.wp.includes(w))).join("")}</ul>
        <p class="facet-note">Where the job board says nothing, EzJobs reads the posting text.</p>
      </section>
      <section class="facet">
        <h3 class="facet-h">More</h3>
        <ul class="opts">
          ${opt("pay", 1, "Pay stated", c.pay, state.pay)}
          ${opt("visa", 1, "Licensed visa sponsors", c.visa, state.visa)}
          ${opt("open", 1, "Open on Free", c.open, state.open)}
        </ul>
        <p class="facet-note">Pay is read from ${n(read)} open postings so far. A sponsor licence means the employer can sponsor; it does not mean a role is sponsored.</p>
      </section>
    </div>`;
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
    ${q("visa", 1, "Visa sponsors", c.visa, state.visa)}
    ${q("open", 1, "Open on Free", c.open, state.open)}
    ${q("pay", 1, "Pay stated", c.pay, state.pay)}`;
}

function renderHead(list) {
  const city = index.cityInfo.label;
  const companies = companiesOf(list).length;
  const day = index.roles.filter((r) => r.ageH < 24).length;
  const checked = index.pulse?.checked_at ?? index.builtAt;
  const saved = state.tab === "saved";
  $("#res-head").innerHTML = `
    <h1 class="res-title">
      ${
        saved
          ? `<span class="res-n">${n(savedRoles().length)}</span> saved ${savedRoles().length === 1 ? "role" : "roles"}`
          : state.tab === "companies"
            ? `<span class="res-n">${n(companies)}</span> ${companies === 1 ? "company" : "companies"} <span class="res-sub">hiring for ${plural(list.length, "role")} ${state.inview && mapBounds ? "in view" : `in ${h(city)}`}</span>`
            : `<span class="res-n">${n(list.length)}</span> ${list.length === 1 ? "role" : "roles"} <span class="res-sub">at ${plural(companies, "company", "companies")} ${state.inview && mapBounds ? "in view" : `in ${h(city)}`}</span>`
      }
    </h1>
    <p class="res-live"><span class="live-dot" aria-hidden="true"></span><span>Live · <strong>${n(day)}</strong> in the last 24 hours · checked ${h(ago(checked) ?? "recently")}${index.live === false ? " · offline snapshot" : ""}</span></p>
    <p class="res-fresh">Roles posted in the last 21 days, newest first. Older roles are left out.</p>`;
}

function savedRoles() {
  return index.roles.filter((r) => guest.saved.has(r.id));
}

function renderTabs(list) {
  const tabs = [
    ["roles", "Roles", list.length],
    ["companies", "Companies", companiesOf(list).length],
    ["saved", "Saved", savedRoles().length],
  ];
  const i = Math.max(0, tabs.findIndex(([id]) => id === state.tab));
  $("#res-tabs").style.setProperty("--n", 3);
  $("#res-tabs").style.setProperty("--i", i);
  $("#res-tabs").innerHTML =
    `<span class="seg-thumb" aria-hidden="true"></span>` +
    tabs.map(([id, label, count]) => `<button type="button" data-tab="${id}" aria-pressed="${state.tab === id}">${label} <span class="tab-n">${n(count)}</span></button>`).join("");
}

function renderChips() {
  const list = state.tab === "saved" ? [] : chips(state, index);
  $("#res-chips").hidden = !list.length;
  $("#res-chips").innerHTML =
    list.map((ch) => `<button type="button" class="chip" data-chip="${h(ch.key)}" aria-label="Remove filter: ${h(ch.label)}">${h(ch.label)}${icon.close(14)}</button>`).join("") +
    (list.length > 1 ? `<button type="button" class="link-btn" data-clear>Clear all</button>` : "");
}

function renderTools() {
  if (state.tab === "saved") {
    $("#res-tools").innerHTML = "";
    return;
  }
  $("#res-tools").innerHTML = `
    <label class="sort"><span class="sort-word">Sort</span>
      <select id="sort">${SORTS.map((s) => `<option value="${s.id}" ${state.sort === s.id ? "selected" : ""}>${s.label}</option>`).join("")}</select>
    </label>
    <button type="button" class="btn btn-ghost btn-sm" id="alert-btn">${icon.bell(16)} Email me roles like these</button>`;
}

function renderNote() {
  $("#free-note").hidden = state.tab === "saved";
  $("#free-note").innerHTML = `On Free, 1 in 4 companies is open with half of its roles. Locked roles still show their type, level and place. <button type="button" class="link-btn" data-pass>See passes</button>`;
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
const placeWord = (r) => placeIn(r, index.cityInfo.label);
function card(r) {
  if (tier(r) === 2)
    return `<li class="card card-locked" data-id="${r.id}" data-company="${h(r.company.id)}">
      <button type="button" class="locked-row" data-pass="${r.id}" aria-label="${h(`${r.company.name}: a ${r.familyLabel} role, locked on Free. See passes`)}">
        ${logoTile(r.company, 34)}
        <span class="locked-main"><strong>${h(r.company.name)}</strong><span>${h(r.familyLabel)}${r.level >= 0 ? ` · ${h(lvlLabel(r.level))}` : ""} · ${h(placeWord(r))}</span></span>
        <span class="locked-when">${h(when(r))}</span>
        <span class="locked-cta">${icon.lock(14)} Open with a pass</span>
      </button></li>`;
  const saved = guest.saved.has(r.id);
  const top = guest.top.has(r.id);
  const label = `${r.title} at ${r.company.name}`;
  return `<li class="card ${top ? "is-top" : ""}" data-id="${r.id}" data-company="${h(r.company.id)}">
    <article>
      <div class="card-top">
        ${logoTile(r.company, 40)}
        <div class="card-co"><button type="button" class="co-name" data-company-open="${h(r.company.id)}">${h(r.company.name)}</button><span class="co-place">${h(placeWord(r))}</span></div>
        ${r.company.sponsor ? `<span class="tag-visa" title="On the Home Office register of licensed sponsors">Visa sponsor</span>` : ""}
      </div>
      <h3 class="card-title"><button type="button" class="card-open" data-open="${r.id}" aria-haspopup="dialog">${h(r.title)}</button></h3>
      ${tags(r)}
      <p class="card-meta"><span class="when">${h(when(r))}</span>${isNew(r) ? `<span class="new">New</span>` : ""}${top ? `<span class="top-tag">Top pick</span>` : ""}</p>
      <div class="card-foot">
        <button type="button" class="icon-btn save" data-save="${r.id}" aria-pressed="${saved}" aria-label="${saved ? "Saved" : "Save"}: ${h(label)}">${icon.save(18, saved)}</button>
        <button type="button" class="icon-btn" data-menu="${r.id}" aria-haspopup="menu" aria-label="More for ${h(label)}">${icon.more(18)}</button>
        <span class="spacer"></span>
        ${
          r.locked
            ? `<button type="button" class="btn btn-ghost btn-sm" data-pass="${r.id}">${icon.lock(14)} Open with a pass</button>`
            : `<a class="btn btn-primary btn-sm" href="${h(r.url)}" target="_blank" rel="noopener" data-apply="${r.id}" aria-label="Apply for ${h(label)} on the company's own site (opens a new tab)">Apply</a>`
        }
      </div>
    </article>
    <div class="swipe-tray" aria-hidden="true"><span class="tray-right">Top pick</span><span class="tray-left">Later</span></div>
  </li>`;
}

function renderRoles(list) {
  const ordered = sorted(list, state.sort, new Map(companiesOf(list).map((c) => [c.id, c.roles.length])));
  if (!ordered.length) return renderEmpty();
  const shown = ordered.slice(0, limit);
  let html = "";
  let dividers = 0;
  shown.forEach((r, i) => {
    if (i > 0 && tier(r) > 0 && tier(shown[i - 1]) === 0) {
      const locked = ordered.filter((x) => tier(x) > 0).length;
      html += `<li class="divider"><span>Open with a pass · ${plural(locked, "role")}</span></li>`;
      dividers++;
    }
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
  void dividers;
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
    if (i > 0 && c.locked && !arr[i - 1].locked) html += `<li class="divider"><span>Open with a pass · ${plural(all.filter((x) => x.locked).length, "company", "companies")}</span></li>`;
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
  const i = state.view === "map" ? 1 : 0;
  $(".view-switch").style.setProperty("--i", i);
  for (const b of $$(".view-switch button")) b.setAttribute("aria-pressed", String(b.dataset.view === state.view));
  $("#map-pill").textContent = state.view === "map" ? "List" : "Map";
  for (const b of $$(".tabbar button")) b.toggleAttribute("aria-current", b.dataset.tab === (state.tab === "saved" ? "saved" : "roles"));
  $("#inview").setAttribute("aria-pressed", String(state.inview));
}
function paintSound() {
  const b = $("#sound-btn");
  b.innerHTML = sound.on ? icon.sound(18) : icon.mute(18);
  b.setAttribute("aria-pressed", String(sound.on));
  b.setAttribute("aria-label", sound.on ? "Mute interface sounds" : "Turn interface sounds on");
}
const isMapShown = () => (phone.matches ? state.view === "map" : state.view === "map" || docked.matches);

/* ---------- Map ---------- */
let mapStarting = null;
async function ensureMap() {
  if (lmap || mapStarting) return mapStarting;
  mapStarting = (async () => {
    while (!window.maplibregl) await new Promise((r) => setTimeout(r, 50));
    const city = index.cityInfo;
    lmap = await createMap($("#map"), {
      center: [city.lng, city.lat],
      zoom: city.zoom ?? 13,
      onMove: (map) => {
        mapBounds = map.getBounds();
        if (state.inview) render();
      },
    });
    pins = new Pins(lmap, {
      onPlace: (place, el) => {
        sound.play("tap");
        if (place.locked) return openPass(place.newest, el);
        openCompany(place.id, el);
      },
    });
    pins.setPlaces(placesOf(matching(index.roles, state)));
    fitToRoles(false);
    mapBounds = lmap.map.getBounds();
    $("#map-loading").hidden = true;
  })();
  return mapStarting;
}
function fitToRoles(animate) {
  if (!lmap) return;
  const places = placesOf(matching(index.roles, state));
  if (!places.length) return;
  lmap.map.fitBounds(denseBounds(places), { padding: 40, maxZoom: 13.6, duration: animate && !reduced() ? 900 : 0 });
}
function resizeMap() {
  if (lmap) requestAnimationFrame(() => lmap.map.resize());
}

/* ---------- Sheet: a role or a company ---------- */
// On wide screens the sheet sits over the map and the list stays usable beside it (not modal).
// Below that it covers the page, so everything behind it is made inert until it closes.
const BEHIND = ".top, .quick, .shell, .map-pill, .tabbar";
function showSheet(html, from) {
  opener = from ?? document.activeElement;
  const sheet = $("#sheet");
  $("#sheet-body").innerHTML = html;
  $("#sheet-body").scrollTop = 0;
  for (const el of $$("[data-close]", sheet)) el.innerHTML = icon.close(18);
  const modal = !docked.matches;
  sheet.setAttribute("aria-modal", String(modal));
  sheet.hidden = false;
  $("#scrim").hidden = !modal;
  for (const el of $$(BEHIND)) el.inert = modal;
  document.body.classList.add("has-sheet");
  if (!reduced()) sheet.animate([{ transform: "translateY(18px)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 380, easing: "cubic-bezier(.16,1,.3,1)" });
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
  const city = index.cityInfo.label;
  const like = sorted(
    index.roles.filter((x) => x.family === r.family && x.id !== r.id && !guest.isHidden(x)),
    "newest",
    new Map(),
  ).slice(0, 4);
  const sameCompany = index.roles.filter((x) => x.company.id === r.company.id && x.id !== r.id);
  const familyCount = index.roles.filter((x) => x.family === r.family).length;
  const sponsorFamily = index.roles.filter((x) => x.family === r.family && x.company.sponsor).length;
  const saved = guest.saved.has(r.id);
  const top = guest.top.has(r.id);
  const lockedTitle = tier(r) === 2;
  const title = lockedTitle ? `${r.familyLabel} role at ${r.company.name}` : r.title;
  const text = read?.hasText ? read.text : null;
  return `
    <div class="sheet-head">
      ${logoTile(r.company, 44)}
      <div class="sheet-co">
        ${r.company.locked ? `<strong>${h(r.company.name)}</strong>` : `<button type="button" class="co-name" data-company-open="${h(r.company.id)}">${h(r.company.name)}</button>`}
        <span>${h(placeWord(r))}</span>
      </div>
      <button type="button" class="icon-btn" data-close aria-label="Close"></button>
    </div>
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
      <a class="cross-link" href="role.html?city=${h(index.cityInfo.id)}&id=${h(r.id)}">The role’s own page, for sharing and search</a>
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
    <div class="sheet-head">
      ${logoTile(c, 52)}
      <div class="sheet-co"><span>${h(placeWord(roles[0]))}</span></div>
      <button type="button" class="icon-btn" data-close aria-label="Close"></button>
    </div>
    <h2 class="sheet-title" id="sheet-title" tabindex="-1">${h(c.name)}</h2>
    <p class="sheet-when">${plural(roles.length, "role")} in ${h(index.cityInfo.label)} · newest ${h(ago(ordered[0].when) ?? "")}${c.sponsor ? ` · <span class="tag-visa">Visa sponsor</span>` : ""}</p>
    <div class="sheet-actions">
      <button type="button" class="btn btn-ghost" data-follow="${h(id)}" aria-pressed="${following}">${icon.bell(16)} ${following ? "Following" : "Follow company"}</button>
      ${c.careers ? `<a class="btn btn-ghost" href="${h(c.careers)}" target="_blank" rel="noopener">Job portal</a>` : ""}
    </div>
    <section class="sheet-sec"><h3>Hiring for</h3><ul class="named">${families.map(([f, k]) => `<li>${h(f)} · ${n(k)}</li>`).join("")}</ul></section>
    ${pays.length ? `<section class="sheet-sec"><h3>Pay stated here</h3><p>${h(pays.map((r) => payText(r)).join(" · "))}</p><p class="muted">From ${plural(pays.length, "posting")} that state yearly pay.</p></section>` : ""}
    ${c.sponsor ? `<section class="sheet-sec"><h3>Visa sponsor licence</h3><p>${h(c.sponsor.name)}${c.sponsor.rating ? `, ${h(c.sponsor.rating)}` : ""}${c.sponsor.routes?.length ? `. Routes: ${h(c.sponsor.routes.join(", "))}` : ""}.</p><p class="muted">From the Home Office register of licensed sponsors. A licence means the employer can sponsor; it does not mean a role is sponsored.</p></section>` : ""}
    <section class="sheet-sec"><h3>Roles</h3><ul class="minis">${ordered.slice(0, 30).map(roleRow).join("")}</ul></section>
    <section class="sheet-sec" id="not-listed"></section>`;
  showSheet(html, from);
  const summary = await companySummary(index.cityInfo.id, id);
  if (summary && $("#not-listed")) {
    const older = Math.max(0, summary.open - summary.fresh);
    const elsewhere = summary.places?.filter((p) => !/london|manchester/i.test(p.place)) ?? [];
    $("#not-listed").innerHTML = older || elsewhere.length || summary.board_total
      ? `<div class="not-listed"><h3>Not listed on EzJobs</h3>
          <p>${older ? `${plural(older, "older role")} in ${h(index.cityInfo.label)} (posted more than 21 days ago). ` : ""}${elsewhere.length ? `${plural(elsewhere.reduce((t, p) => t + p.count, 0), "role")} in other places. ` : ""}${summary.board_total ? `${plural(summary.board_total, "role")} on its board in all.` : ""}</p>
          ${c.careers ? `<a href="${h(c.careers)}" target="_blank" rel="noopener">See them on the job portal</a>` : ""}</div>`
      : "";
  }
}

/* ---------- Menus and dialogs ---------- */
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
    if (e.key === "ArrowDown") (all[(at + 1) % all.length]).focus();
    else if (e.key === "ArrowUp") (all[(at - 1 + all.length) % all.length]).focus();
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
    { label: "Open the role’s page", icon: icon.copy(16), run: () => (location.href = `role.html?city=${index.cityInfo.id}&id=${r.id}`) },
    { label: "Copy link", icon: icon.copy(16), run: () => copyLink(r) },
  ]);
}

function openPass(r, from) {
  sound.play("open");
  const d = $("#pass-dialog");
  d.innerHTML = `
    <div class="dialog-head"><h2 id="pass-title">Open every company and role</h2><button type="button" class="icon-btn" data-close aria-label="Close">${icon.close(18)}</button></div>
    <div class="dialog-body">
      <p>${r ? `This ${h(r.familyLabel)} role${r.company.locked ? " and its company" : ""} open with a pass, with every description and apply link in ${h(index.cityInfo.label)}.` : "A pass opens every company, description and apply link."}</p>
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
        <p class="alert-summary"><strong>${h(summary.length ? summary.join(" · ") : "Every role")}</strong> in ${h(index.cityInfo.label)}</p>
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
  if (!d.open) return;
  d.close();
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
    { label: "How EzJobs works (moves to /about)", run: () => (location.href = "index.html#about") },
    { label: "Salaries", run: () => (location.href = "salaries.html") },
    { label: "This week in London", run: () => (location.href = "report.html") },
    { label: "Pricing", run: () => openPass(null, button) },
  ]);
}

function cityMenu(button) {
  openMenu(
    button,
    cities.map((c) => ({
      label: `${c.label}${c.roles ? ` · ${n(c.roles)} roles` : ""}`,
      run: () => {
        closeSheet();
        switchCity(c.id);
      },
    })),
  );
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
  if (action) $("[data-undo]", t).onclick = () => {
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
  if (!docked.matches) set((s) => (s.view = "map"));
  await ensureMap();
  resizeMap();
  if (r.office) lmap.map.flyTo({ center: [r.office.lng, r.office.lat], zoom: 15.2, duration: reduced() ? 0 : 900 });
  pins.select(r.company.id);
}
async function copyLink(r) {
  const url = new URL(`role.html?city=${index.cityInfo.id}&id=${r.id}`, location.href).href;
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

/* ---------- Wiring ---------- */
function wire() {
  let typing = 0;
  $("#q").addEventListener("input", (e) => {
    clearTimeout(typing);
    typing = setTimeout(() => set((s) => (s.q = e.target.value.trim())), 140);
  });
  $("#search-form").addEventListener("submit", (e) => {
    e.preventDefault();
    set((s) => (s.q = $("#q").value.trim()));
    $("#results").focus({ preventScroll: false });
  });
  $("#city-chip").addEventListener("click", (e) => cityMenu(e.currentTarget));
  $("#filters-btn").addEventListener("click", (e) => openFilters(e.currentTarget));
  $("#account-btn").addEventListener("click", (e) => accountMenu(e.currentTarget));
  $("#sound-btn").addEventListener("click", () => {
    sound.on = !sound.on;
    paintSound();
    sound.play("tap");
  });
  for (const b of $$(".view-switch button"))
    b.addEventListener("click", () => {
      sound.play("tap");
      set((s) => (s.view = b.dataset.view));
      resizeMap();
    });
  $("#map-pill").addEventListener("click", () => {
    sound.play("tap");
    set((s) => (s.view = s.view === "map" ? "list" : "map"));
    resizeMap();
  });
  $("#inview").addEventListener("click", () => {
    sound.play("tap");
    if (lmap) mapBounds = lmap.map.getBounds();
    set((s) => (s.inview = !s.inview));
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
    if (d.group) {
      sound.play("tap");
      const v = d.value;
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
      return set((s) => (s.posted = t.classList.contains("qchip") && s.posted === days ? 0 : days));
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
    if (d.tab && t.closest("#res-tabs")) {
      sound.play("tap");
      return set((s) => (s.tab = d.tab));
    }
    if ("more" in d) {
      const y = scrollY;
      limit += PAGE;
      render();
      window.scrollTo(0, y);
      return;
    }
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
    if (e.target.id === "sort") set((s) => (s.sort = e.target.value));
  });
  document.addEventListener("click", (e) => {
    if (e.target.closest("#alert-btn")) openAlerts(e.target.closest("#alert-btn"));
  });
  // Hovering a role lifts its company's pin on the docked map.
  $("#cards").addEventListener("pointerover", (e) => {
    const li = e.target.closest(".card[data-company]");
    pins?.highlight(li ? li.dataset.company : null);
  });
  $("#cards").addEventListener("pointerleave", () => pins?.highlight(null));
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
    if (!$("#menu").hidden) return;
    if (!$("#sheet").hidden) {
      e.preventDefault();
      closeSheet();
    }
  });
  // "/" focuses search, as on most job boards; never while typing.
  document.addEventListener("keydown", (e) => {
    if (e.key === "/" && !e.target.closest("input, textarea, select, [contenteditable]")) {
      e.preventDefault();
      $("#q").focus();
    }
  });
  for (const mq of [phone, docked])
    mq.addEventListener("change", () => {
      render();
      resizeMap();
    });
  void clone;
  void money;
}
