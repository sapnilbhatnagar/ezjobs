// EzJobs mobile companion, design review revision 4.
// Discovery, filtering, saving and prioritising on the phone; application work continues on web.
import { companies, allRoles, findRole, findCompany, readingFor, payShort, payLabel, ageLabel, distanceKm, distanceLabel, sampleSpot, teams } from './data.js';
import { reduced, Spring, animate, flipFrom, flyToken, burst, rollNumber, feedback } from './motion.js';
import { connectBridge, sendHandoff } from './bridge.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const app = $('#app');
const scale = () => app.getBoundingClientRect().width / app.offsetWidth || 1;
const journey = (step) => document.dispatchEvent(new CustomEvent('ez:journey', { detail: step }));
const logoSrc = (c) => `assets/logos/${c.id}.png`;
const logo = (c, cls = '') => `<span class="logo ${cls}"><img src="${logoSrc(c)}" alt=""></span>`;

/* Icons: stroked line art. No arrows, chevrons or ticks anywhere in the product UI. */
const paths = {
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 4.5 4.5"/>',
  map: '<path d="M3.5 6.2 9 4l6 2.2L20.5 4v13.8L15 20l-6-2.2-5.5 2.2Z"/><path d="M9 4v13.8M15 6.2V20"/>',
  bookmark: '<path d="M6.5 4.5h11v16l-5.5-4.1-5.5 4.1Z"/>',
  user: '<circle cx="12" cy="8.5" r="3.8"/><path d="M4.8 20.2a7.2 7.2 0 0 1 14.4 0"/>',
  sliders: '<path d="M4 7h5m4 0h7M4 17h9m4 0h3"/><circle cx="11" cy="7" r="2"/><circle cx="15" cy="17" r="2"/>',
  layers: '<rect x="4" y="3.5" width="13" height="12" rx="3"/><path d="M7.5 19.5h9a3.5 3.5 0 0 0 3.5-3.5V7"/>',
  locate: '<circle cx="12" cy="12" r="6.5"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3"/>',
  laptop: '<rect x="4.5" y="5" width="15" height="10.5" rx="2"/><path d="M2.5 19h19"/>',
  star: '<path d="m12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8Z"/>',
  clock: '<circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/>',
  globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.6 2.4 3.8 5.2 3.8 8.5s-1.2 6.1-3.8 8.5c-2.6-2.4-3.8-5.2-3.8-8.5s1.2-6.1 3.8-8.5Z"/>',
  sound: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4Z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/>',
  mute: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4Z"/><path d="m16 9.5 5 5m0-5-5 5"/>',
  close: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  list: '<path d="M9 7h11M9 12h11M9 17h11"/><circle cx="4.5" cy="7" r=".9" fill="currentColor"/><circle cx="4.5" cy="12" r=".9" fill="currentColor"/><circle cx="4.5" cy="17" r=".9" fill="currentColor"/>',
  ring: '<circle cx="12" cy="12" r="7"/>',
  dot: '<circle cx="12" cy="12" r="7" fill="currentColor"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5"/><circle cx="12" cy="7.8" r=".8" fill="currentColor"/>',
  route: '<circle cx="6" cy="18" r="2.2"/><circle cx="18" cy="6" r="2.2"/><path d="M8.2 18H14a3 3 0 0 0 0-6h-4a3 3 0 0 1 0-6h5.8"/>',
  more: '<circle cx="6" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="18" cy="12" r="1.3" fill="currentColor"/>',
};
export const icon = (name, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${paths[name] || ''}</svg>`;
$$('[data-icon]').forEach((el) => { el.innerHTML = icon(el.dataset.icon); });

/* State --------------------------------------------------------------------------------------- */

const STORE = 'ezjobs.design-review.v4';
const knownIds = new Set(allRoles.map((r) => r.id));
const defaults = () => ({ workplace: 'any', posted: 21, team: 'any', pay: 0 });
const state = {
  saved: new Set(['n1']), top: new Set(), later: new Set(), applications: new Set(), touched: new Set(), explored: new Set(),
  coachSeen: false, query: '', filters: defaults(), sort: 'newest',
  page: 'explore', route: null, companyId: null, openRole: null, history: [], detent: 'half', detentBeforeRead: null,
  mapStyle: 'warm', labels: true, pulse: true, savedTab: 'all', walk: null, aboutOpen: false,
};

function load() {
  try {
    const raw = localStorage.getItem(STORE) || localStorage.getItem('ezjobs.design-review.v3');
    if (!raw) return;
    const v = JSON.parse(raw);
    const ids = (a) => (Array.isArray(a) ? a.filter((id) => knownIds.has(id)) : []);
    for (const key of ['saved', 'top', 'later', 'applications', 'touched', 'explored']) if (Array.isArray(v[key])) state[key] = new Set(ids(v[key]));
    state.coachSeen = !!v.coachSeen;
    if (typeof v.sound === 'boolean') feedback.sound = v.sound;
    if (typeof v.haptics === 'boolean') feedback.haptics = v.haptics;
  } catch { /* Start fresh on unreadable storage. */ }
}

function persist(id) {
  if (id) state.touched.add(id);
  const value = {
    saved: [...state.saved], top: [...state.top], later: [...state.later], applications: [...state.applications],
    touched: [...state.touched], explored: [...state.explored], coachSeen: state.coachSeen, sound: feedback.sound, haptics: feedback.haptics,
  };
  try { localStorage.setItem(STORE, JSON.stringify(value)); } catch { snack('Storage is unavailable. Keep this tab open to keep your changes.'); }
  sendHandoff([...state.touched].map((rid) => ({
    id: rid, saved: state.saved.has(rid), priority: state.top.has(rid) ? 'top' : state.later.has(rid) ? 'later' : 'interested',
  })));
}

/* Filtering ----------------------------------------------------------------------------------- */

function roleMatches(r, f = state.filters, q = state.query) {
  if (f.workplace !== 'any' && r.workplace !== f.workplace) return false;
  if (r.hours > f.posted * 24) return false;
  if (f.team !== 'any' && r.team !== f.team) return false;
  if (f.pay && (!r.pay || r.pay[1] < f.pay)) return false;
  if (q) {
    const hay = `${r.title} ${r.team} ${r.workplace} ${r.company.name} ${r.company.area} ${r.company.sector}`.toLowerCase();
    return q.toLowerCase().split(/\s+/).filter(Boolean).every((w) => hay.includes(w));
  }
  return true;
}
const rolesOf = (c, f, q) => allRoles.filter((r) => r.company === c && roleMatches(r, f, q));
const newest = (roles) => Math.min(...roles.map((r) => r.hours));
function visibleCompanies(f, q) {
  const list = companies.filter((c) => rolesOf(c, f, q).length);
  return state.sort === 'nearest'
    ? list.sort((a, b) => distanceKm(sampleSpot.coords, a.coords) - distanceKm(sampleSpot.coords, b.coords))
    : list.sort((a, b) => newest(rolesOf(a, f, q)) - newest(rolesOf(b, f, q)));
}
const matchCount = (f = state.filters, q = state.query) => allRoles.filter((r) => roleMatches(r, f, q)).length;
const activeFilterCount = () => Object.entries(defaults()).filter(([k, v]) => state.filters[k] !== v).length;

const quick = {
  all: () => activeFilterCount() === 0,
  remote: () => state.filters.workplace === 'Remote',
  today: () => state.filters.posted === 1,
  design: () => state.filters.team === 'Design',
  engineering: () => state.filters.team === 'Engineering',
};
function toggleQuick(id) {
  const f = state.filters;
  if (id === 'all') state.filters = defaults();
  if (id === 'remote') f.workplace = f.workplace === 'Remote' ? 'any' : 'Remote';
  if (id === 'today') f.posted = f.posted === 1 ? 21 : 1;
  if (id === 'design') f.team = f.team === 'Design' ? 'any' : 'Design';
  if (id === 'engineering') f.team = f.team === 'Engineering' ? 'any' : 'Engineering';
  feedback.play('tap');
  applyFilters();
}

function applyFilters() {
  $$('.chip[data-quick]').forEach((b) => {
    const on = quick[b.dataset.quick]();
    if (b.getAttribute('aria-pressed') !== String(on) && on) animate(b, [{ transform: 'scale(.9)' }, { transform: 'none' }], { spring: 'pop' });
    b.setAttribute('aria-pressed', on);
  });
  const n = activeFilterCount();
  const badge = $('.chip-filters .chip-count');
  badge.hidden = !n; badge.textContent = n;
  $('.chip-filters').setAttribute('aria-label', n ? `Filters, ${n} on` : 'Filters');
  updatePins();
  layoutPins();
  updatePeek();
  if (state.route === 'list') renderRoute({ keepScroll: true });
  if (!$('.suggest').hidden) renderSuggest();
}

/* Map and pins -------------------------------------------------------------------------------- */

let map = null, pinFrame = 0, clusterKey = '', meEl = null;
const pinsLayer = $('#pins'), pinEls = new Map();
let clusters = [];
const START = { center: [-0.1062, 51.5166], zoom: 11.95 };
const GLOBE = { center: [-18, 34], zoom: 1.15 };
const FALLBACK = { west: -0.155, east: -0.005, north: 51.54, south: 51.497 };

function webgl() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}
const styleUrl = () => `https://tiles.openfreemap.org/styles/${state.mapStyle === 'minimal' ? 'positron' : 'liberty'}`;

function initMap(fromGlobe = false) {
  buildPins();
  if (!window.maplibregl || !webgl()) return useFallbackMap();
  try {
    map = new maplibregl.Map({
      container: 'map', style: styleUrl(), ...(fromGlobe ? GLOBE : START), attributionControl: false, fadeDuration: 0,
      renderWorldCopies: false, dragRotate: false, pitchWithRotate: false, minZoom: 0.8, maxZoom: 16.5,
    });
    map.touchZoomRotate.disableRotation();
    map.on('style.load', () => {
      tuneStyle();
      try { map.setProjection({ type: 'globe' }); } catch { /* Older engines keep the flat map. */ }
    });
    map.on('load', () => { labelZoom(); layoutPins(); });
    map.on('move', schedulePins);
    map.on('zoom', labelZoom);
    // A tap on open map lowers the reading sheet, keeping the selection, as in Google Maps.
    map.on('click', () => {
      closeSuggest();
      if (state.route === 'company' && state.detent !== 'peek' && !state.openRole) setDetent('peek');
      else if (state.route === 'list') closeSheet();
    });
    map.on('error', (e) => { if (!map.loaded() && /style|WebGL/i.test(String(e?.error?.message))) useFallbackMap(); });
  } catch { useFallbackMap(); }
}
function useFallbackMap() {
  map?.remove?.(); map = null;
  app.classList.add('map-fallback');
  layoutPins();
}
// The default "EzJobs" map: warm paper, fresh parks, clear water and soft roads, recoloured at
// runtime from the keyless OpenFreeMap style. Arrows, shields and points of interest are hidden.
const WARM = [
  [/^background$/, 'background-color', '#f4f1ea'],
  [/^park$|landcover_grass|landuse_pitch|landuse_track/, 'fill-color', '#d2e7c4'],
  [/landcover_wood/, 'fill-color', '#c3deb2'],
  [/^park_outline$/, 'line-opacity', 0],
  [/landuse_residential/, 'fill-color', '#efebe2'],
  [/landuse_cemetery/, 'fill-color', '#dbe6cf'],
  [/landuse_hospital/, 'fill-color', '#f6e6e6'],
  [/landuse_school/, 'fill-color', '#f3ead7'],
  [/^water$/, 'fill-color', '#aed6ee'],
  [/^waterway_(river|other|tunnel)$/, 'line-color', '#aed6ee'],
  [/^building$/, 'fill-color', '#e7e1d6'],
  [/_casing$/, 'line-color', '#e0d8ca'],
  [/^(road|bridge|tunnel)_(minor|street|link|service_track|motorway_link)$/, 'line-color', '#ffffff'],
  [/^(road|bridge|tunnel)_secondary_tertiary$/, 'line-color', '#fffaf0'],
  [/^(road|bridge|tunnel)_trunk_primary$/, 'line-color', '#fcefc8'],
  [/^(road|bridge|tunnel)_motorway$/, 'line-color', '#f8db92'],
  [/(major_rail|transit_rail)(_hatching)?$/, 'line-color', '#d2cbbe'],
  [/^natural_earth$/, 'raster-saturation', -0.25],
  [/^label_(city|town|village|other|state|country)/, 'text-color', '#2d2c32'],
  [/^label_|water_name|waterway_line_label/, 'text-halo-color', '#ffffff'],
  [/^highway-name/, 'text-color', '#7d766a'],
];
function tuneStyle() {
  const style = state.mapStyle;
  for (const layer of map.getStyle().layers) {
    const id = layer.id, set = (p, v) => { try { map.setPaintProperty(id, p, v); } catch { /* not every style has it */ } };
    if (layer.type === 'symbol' && /shield|one_way|oneway|arrow|poi|transit|aeroway|airport|housenum/.test(id)) {
      try { map.setLayoutProperty(id, 'visibility', 'none'); } catch { /* ignore */ }
      continue;
    }
    if (/building-3d|road_area_pattern/.test(id)) { try { map.setLayoutProperty(id, 'visibility', 'none'); } catch { /* ignore */ } continue; }
    if (style === 'warm') for (const [re, prop, value] of WARM) if (re.test(id) && prop.startsWith(layer.type === 'background' ? 'background' : layer.type === 'raster' ? 'raster' : layer.type === 'symbol' ? 'text' : layer.type)) set(prop, value);
    if (style === 'minimal') {
      if (layer.type === 'background') set('background-color', '#f6f5f1');
      if (layer.type === 'fill' && /water/.test(id)) set('fill-color', '#d6e6e7');
      if (layer.type === 'fill' && /park|grass|wood|landcover/.test(id)) set('fill-color', '#e3ecdc');
      if (layer.type === 'fill' && /building/.test(id)) set('fill-color', '#eceae5');
    }
  }
}
function fitAll(animated = true) {
  if (!map) return;
  if (map.getZoom() < 11.7) { map.easeTo({ ...START, offset: [0, 0], duration: reduced() ? 0 : 700 }); return; }
  const lngs = companies.map((c) => c.coords[0]), lats = companies.map((c) => c.coords[1]);
  map.fitBounds([[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]], {
    padding: { top: 150, bottom: 210, left: 46, right: 46 }, duration: animated && !reduced() ? 700 : 0, maxZoom: 13,
  });
}
function project(coords) {
  if (map) return map.project(coords);
  const w = app.clientWidth, h = app.clientHeight, top = 150, bottom = 210;
  return {
    x: 34 + ((coords[0] - FALLBACK.west) / (FALLBACK.east - FALLBACK.west)) * (w - 68),
    y: top + ((FALLBACK.north - coords[1]) / (FALLBACK.north - FALLBACK.south)) * (h - top - bottom),
  };
}
function labelZoom() {
  pinsLayer.classList.toggle('show-labels', !!map && map.getZoom() >= 12.9 && state.labels);
  app.classList.toggle('in-space', !!map && map.getZoom() < 4.4);
}
function showGlobe() {
  if (!map) return;
  feedback.play('open');
  map.flyTo({ ...GLOBE, duration: reduced() ? 0 : 2400, curve: 1.4, essential: true });
}
// The opening: the mark draws, then the camera dives from the globe into London.
function dive() {
  if (!map) { dropPins(); return; }
  const go = () => {
    pinsLayer.classList.add('diving');
    map.flyTo({ ...START, duration: 3400, curve: 1.42, essential: true });
    map.once('moveend', () => { pinsLayer.classList.remove('diving'); dropPins(); });
  };
  if (map.loaded()) go(); else map.once('load', go);
}

function buildPins() {
  for (const c of companies) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'pin';
    el.dataset.company = c.id;
    el.innerHTML = `<span class="pin-body"><span class="pin-tile"><img src="${logoSrc(c)}" alt=""></span><span class="pin-count"></span><span class="pin-stem"></span><span class="pin-label">${esc(c.name)}</span></span>`;
    el.addEventListener('click', () => selectCompany(c.id, { from: 'map' }));
    pinsLayer.append(el);
    pinEls.set(c.id, el);
  }
  meEl = document.createElement('div');
  meEl.className = 'me';
  meEl.hidden = true;
  meEl.innerHTML = '<i></i><span>Sample location</span>';
  pinsLayer.append(meEl);
  updatePins();
}
function updatePins() {
  for (const c of companies) {
    const el = pinEls.get(c.id), roles = rolesOf(c);
    const out = !roles.length;
    if (el.classList.contains('is-out') && !out) animate(el.querySelector('.pin-body'), [{ transform: 'scale(.3)', opacity: 0 }, { transform: 'none', opacity: 1 }], { spring: 'pop', delay: Math.random() * 120 });
    el.classList.toggle('is-out', out);
    el.tabIndex = out || el.classList.contains('in-cluster') ? -1 : 0;
    el.setAttribute('aria-hidden', out);
    el.querySelector('.pin-count').textContent = roles.length;
    el.classList.toggle('is-fresh', !out && newest(roles) <= 24);
    el.classList.toggle('is-explored', state.explored.has(c.id));
    el.setAttribute('aria-label', `${c.name}, ${roles.length} ${roles.length === 1 ? 'role' : 'roles'}, ${c.area}${state.explored.has(c.id) ? ', explored' : ''}`);
  }
  pinsLayer.classList.toggle('has-selection', !!state.companyId);
  pinsLayer.classList.toggle('pulse-off', !state.pulse);
  for (const [id, el] of pinEls) el.classList.toggle('is-selected', id === state.companyId);
}
function schedulePins() {
  if (!pinFrame) pinFrame = requestAnimationFrame(() => { pinFrame = 0; layoutPins(); });
}
function layoutPins() {
  const points = new Map(companies.map((c) => [c.id, project(c.coords)]));
  const live = companies.filter((c) => !pinEls.get(c.id).classList.contains('is-out'));
  const groups = [], used = new Set();
  for (const c of live) {
    if (used.has(c.id)) continue;
    used.add(c.id);
    const g = [c], p = points.get(c.id);
    if (c.id !== state.companyId) {
      for (const o of live) {
        if (used.has(o.id) || o.id === state.companyId) continue;
        const q = points.get(o.id);
        if (Math.hypot(p.x - q.x, p.y - q.y) < 46) { g.push(o); used.add(o.id); }
      }
    }
    groups.push(g);
  }
  const multi = groups.filter((g) => g.length > 1);
  const key = multi.map((g) => g.map((c) => c.id).sort().join(',')).sort().join('|');
  if (key !== clusterKey) { clusterKey = key; rebuildClusters(multi); }
  for (const c of companies) {
    const p = points.get(c.id);
    pinEls.get(c.id).style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0)`;
  }
  for (const cl of clusters) {
    const ps = cl.members.map((c) => points.get(c.id));
    const x = ps.reduce((s, p) => s + p.x, 0) / ps.length, y = ps.reduce((s, p) => s + p.y, 0) / ps.length;
    cl.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
  }
  if (meEl && !meEl.hidden) {
    const p = project(sampleSpot.coords);
    meEl.style.transform = `translate3d(${p.x}px, ${p.y}px, 0)`;
  }
}
function rebuildClusters(groups) {
  clusters.forEach((cl) => cl.el.remove());
  pinEls.forEach((el) => el.classList.remove('in-cluster'));
  clusters = groups.map((members) => {
    members.forEach((c) => pinEls.get(c.id).classList.add('in-cluster'));
    const roles = members.reduce((n, c) => n + rolesOf(c).length, 0);
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'cluster';
    el.setAttribute('aria-label', `${members.length} companies close together: ${members.map((c) => c.name).join(', ')}. ${roles} roles. Zoom in to separate them.`);
    el.innerHTML = `<span class="pin-body"><span class="stack">${members.slice(0, 3).map((c) => `<span class="pin-tile"><img src="${logoSrc(c)}" alt=""></span>`).join('')}</span><span class="pin-count">${members.length}</span></span>`;
    el.addEventListener('click', () => zoomInto(members));
    pinsLayer.insertBefore(el, meEl);
    return { el, members };
  });
  updatePins();
}
function zoomInto(members) {
  feedback.play('tap');
  if (!map) { openList(); return; }
  const lngs = members.map((c) => c.coords[0]), lats = members.map((c) => c.coords[1]);
  map.fitBounds([[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]], {
    padding: { top: 200, bottom: 260, left: 80, right: 80 }, maxZoom: 15.2, duration: reduced() ? 0 : 750,
  });
}
function focusMap(c, visible) {
  if (!map) return;
  const H = app.clientHeight, top = safeTop() + 130;
  const offsetY = Math.round((top + (H - visible)) / 2 - H / 2);
  map.easeTo({ center: c.coords, offset: [0, offsetY], zoom: Math.max(map.getZoom(), 13.1), duration: reduced() ? 0 : 700, essential: true });
}
function dropPins() {
  if (reduced()) return;
  let i = 0;
  for (const el of [...pinEls.values(), ...clusters.map((c) => c.el)]) el.style.setProperty('--i', i++);
  pinsLayer.classList.add('dropping');
  setTimeout(() => pinsLayer.classList.remove('dropping'), 1500);
}
function showMe() {
  meEl.hidden = false;
  layoutPins();
  if (map) map.easeTo({ center: sampleSpot.coords, zoom: 13.4, offset: [0, 0], duration: reduced() ? 0 : 700 });
  animate(meEl.querySelector('i'), [{ transform: 'scale(.2)' }, { transform: 'none' }], { spring: 'pop' });
  snack('Showing a sample location in Farringdon. Distances use this point.');
}

/* Peek card and top controls ------------------------------------------------------------------- */

function updatePeek() {
  const list = visibleCompanies(), roles = matchCount();
  const fresh = allRoles.filter((r) => r.hours <= 24 && roleMatches(r)).length;
  rollNumber($('#peek-companies'), list.length);
  $('#peek-noun').textContent = list.length === 1 ? 'company hiring' : 'companies hiring';
  $('#peek-sub').textContent = !list.length ? 'Try another filter' : fresh ? `${fresh} new today` : `${roles} ${roles === 1 ? 'role' : 'roles'}`;
  $('#peek-logos').innerHTML = list.slice(0, 3).map((c) => `<img src="${logoSrc(c)}" alt="">`).join('');
  renderReel();
}

/* The reel: the newest matching roles as cards over the map. Browsing it highlights each
   company's pin and brings it into view if needed; tapping opens the role in place. */
const reel = $('#reel');
let reelFocus = null, reelTouched = false, reelObserver = null;
function reelCardHtml(r) {
  const saved = state.saved.has(r.id);
  return `<article class="reel-card" role="listitem" data-reel="${r.id}" style="--brand: ${r.company.brand}">
    <button type="button" class="reel-open" data-reel-open="${r.id}" aria-label="${esc(r.title)} at ${esc(r.company.name)}. ${payShort(r)}, ${r.workplace}, ${ageLabel(r.hours)}. Open in place">
      ${logo(r.company)}
      <span class="reel-text"><b>${esc(r.title)}</b><small>${esc(r.company.name)} · ${esc(r.company.area)}</small><small class="reel-meta"><span class="pay">${payShort(r)}</span><span>${ageLabel(r.hours)}</span>${r.hours <= 24 ? '<span class="tag tag-new">New</span>' : ''}</small></span>
    </button>
    <button type="button" class="act-save" data-save="${r.id}" aria-pressed="${saved}" aria-label="${saved ? 'Saved' : 'Save'}: ${esc(r.title)}">${icon('bookmark')}</button>
  </article>`;
}
function renderReel() {
  const roles = allRoles.filter((r) => roleMatches(r)).sort((a, b) => a.hours - b.hours).slice(0, 8);
  reel.innerHTML = roles.map(reelCardHtml).join('') || '<p class="reel-empty">No roles match. Clear a filter to see more.</p>';
  reel.scrollLeft = 0;
  reelObserver?.disconnect();
  reelObserver = new IntersectionObserver((entries) => {
    const best = entries.filter((e) => e.isIntersecting && e.intersectionRatio > 0.7).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
    if (best && reelTouched) focusReel(best.target.dataset.reel);
  }, { root: reel, threshold: [0.7, 0.95] });
  $$('.reel-card', reel).forEach((card) => reelObserver.observe(card));
}
function focusReel(id) {
  if (reelFocus === id || state.route) return;
  reelFocus = id;
  const c = findRole(id).company;
  const target = clusters.find((cl) => cl.members.includes(c))?.el || pinEls.get(c.id);
  $$('.is-focus', pinsLayer).forEach((el) => el.classList.remove('is-focus'));
  target.classList.add('is-focus');
  feedback.play('tick');
  if (!map) return;
  const p = map.project(c.coords), H = app.clientHeight, W = app.clientWidth;
  const top = safeTop() + 140, bottom = $('.peek').offsetTop - 24;
  if (p.x < 30 || p.x > W - 30 || p.y < top || p.y > bottom) {
    map.easeTo({ center: c.coords, offset: [0, Math.round((top + bottom) / 2 - H / 2)], duration: reduced() ? 0 : 650 });
  }
}
function clearReelFocus() { reelFocus = null; $$('.is-focus', pinsLayer).forEach((el) => el.classList.remove('is-focus')); }
reel.addEventListener('pointerdown', () => { reelTouched = true; });
reel.addEventListener('wheel', () => { reelTouched = true; }, { passive: true });
reel.addEventListener('keydown', () => { reelTouched = true; });
function openFromReel(id) {
  const r = findRole(id);
  const first = $(`.reel-card[data-reel="${id}"] .logo`)?.getBoundingClientRect();
  clearReelFocus();
  selectCompany(r.company.id, { from: 'reel', first });
  setTimeout(() => { if (state.companyId === r.company.id && state.openRole !== id) toggleRole(id); }, reduced() ? 0 : 560);
}
function showPeek(on) {
  const peek = $('.peek');
  if (on === !peek.classList.contains('is-hidden')) return;
  peek.classList.toggle('is-hidden', !on);
  peek.inert = !on;
}

const input = $('#q');
function openSuggest() {
  const panel = $('.suggest');
  if (!panel.hidden) return;
  renderSuggest();
  panel.hidden = false;
  app.classList.add('searching');
  animate(panel, [{ opacity: 0, transform: 'translateY(-8px) scale(.98)' }, { opacity: 1, transform: 'none' }], { spring: 'snappy' });
}
function closeSuggest() {
  const panel = $('.suggest');
  if (panel.hidden) return;
  app.classList.remove('searching');
  panel.hidden = true;
}
function renderSuggest() {
  const q = state.query, list = visibleCompanies(), roles = matchCount();
  const tries = ['Product designer', 'Engineer', 'Data', 'Remote', 'Soho'];
  const named = companies.filter((c) => !q || c.name.toLowerCase().includes(q.toLowerCase())).slice(0, 4);
  $('.suggest').innerHTML = `
    <p class="suggest-count" aria-live="polite"><b>${roles} ${roles === 1 ? 'role' : 'roles'}</b> at ${list.length} ${list.length === 1 ? 'company' : 'companies'}</p>
    <div class="suggest-tries"><span>Try</span>${tries.map((t) => `<button type="button" class="try" data-try="${t}">${t}</button>`).join('')}</div>
    ${named.length ? `<ul class="suggest-companies">${named.map((c) => `<li><button type="button" data-company="${c.id}" data-from="search">${logo(c)}<span><b>${esc(c.name)}</b><small>${esc(c.area)} · ${rolesOf(c, defaults(), '').length} roles</small></span></button></li>`).join('')}</ul>` : ''}
    <button type="button" class="btn btn-primary btn-block" data-act="show-results" ${roles ? '' : 'disabled'}>Show ${roles} ${roles === 1 ? 'role' : 'roles'}</button>`;
}
function runSearch(value) {
  input.value = value;
  state.query = value.trim();
  $('.search-clear').hidden = !state.query;
  applyFilters();
}

/* Sheet ----------------------------------------------------------------------------------------- */

const sheet = $('#sheet'), sheetBody = $('#sheet-body');
const GRAB = 26;
const safeTop = () => parseFloat(getComputedStyle(app).getPropertyValue('--safe-top')) || 0;
const navSpace = () => app.clientHeight - $('.tabbar').offsetTop + 10;
const fullTop = () => safeTop() + (app.clientHeight < 640 ? 64 : 70);
const sheetH = () => app.clientHeight - fullTop();
const page = () => $('.sheet-page:not(.leaving)', sheetBody);

const ySpring = new Spring((y) => {
  sheet.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0)`;
  const visible = sheetH() - y;
  app.classList.toggle('sheet-tall', visible > 300);
  app.classList.toggle('sheet-top', fullTop() + y < 150);
});

function visibleFor(d) {
  const max = sheetH(), H = app.clientHeight;
  if (d === 'full') return max;
  const head = $('.sheet-head', page())?.offsetHeight || 120;
  if (d === 'peek') return Math.min(max, GRAB + head + navSpace() + 6);
  const cap = Math.round(H * (state.route === 'company' ? 0.66 : 0.58));
  if (state.route !== 'company') return Math.min(max, cap);
  const content = GRAB + (page()?.scrollHeight || 0);
  return Math.min(max, Math.max(GRAB + head + navSpace() + 60, Math.min(content, cap)));
}
const yFor = (d) => sheetH() - visibleFor(d);
function fitBody() { sheetBody.style.height = `${Math.max(80, visibleFor(state.detent) - GRAB)}px`; }

function setDetent(d, velocity = 0) {
  state.detent = d;
  sheetBody.style.height = `${sheetH() - GRAB}px`;
  $('.grabber').setAttribute('aria-label', d === 'full' ? 'Sheet expanded. Activate to make it smaller' : 'Activate to expand the sheet');
  return ySpring.to(yFor(d), velocity).then(() => { if (state.detent === d) fitBody(); });
}
function openSheet(d) {
  if (sheet.hidden) {
    sheet.hidden = false;
    const peek = $('.peek');
    ySpring.set(peek.classList.contains('is-hidden') ? sheetH() : Math.max(0, peek.offsetTop - fullTop()));
    app.classList.add('sheet-on');
    feedback.play('open');
  }
  showPeek(false);
  return setDetent(d);
}
function closeSheet() {
  if (sheet.hidden || !state.route) return;
  state.route = null;
  state.companyId = null;
  state.openRole = null;
  state.history = [];
  updatePins();
  layoutPins();
  feedback.play('close');
  app.classList.remove('sheet-tall', 'sheet-top');
  ySpring.to(sheetH() + 40, 0).then(() => {
    if (state.route) return;
    sheet.hidden = true;
    app.classList.remove('sheet-on');
    sheetBody.innerHTML = '';
  });
  if (state.page === 'explore') showPeek(true);
  if (state.walk) endWalk(true);
  $('.peek-head').focus({ preventScroll: true });
}
function back() {
  if (state.route === 'company' && state.history.at(-1) === 'list') {
    const from = $('.company-head .logo', page())?.getBoundingClientRect();
    const id = state.companyId;
    state.history.pop();
    state.companyId = null;
    state.openRole = null;
    state.route = 'list';
    renderRoute({ direction: 'back' });
    flipFrom($(`.company-row[data-company="${id}"] .logo`, page()), from);
    updatePins();
    layoutPins();
    setDetent('half');
    feedback.play('close');
  } else closeSheet();
}

function bindSheetDrag() {
  let drag = null;
  sheet.addEventListener('pointerdown', (e) => {
    const handle = e.target.closest('.sheet-grab, [data-drag]');
    if (!handle || e.button !== 0 || e.target.closest('a, input, button:not(.grabber)')) return;
    drag = { id: e.pointerId, y0: e.clientY, start: ySpring.value, last: e.clientY, t: performance.now(), v: 0, moved: false, handle, k: scale() };
  });
  window.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dy = (e.clientY - drag.y0) / drag.k;
    if (!drag.moved) {
      if (Math.abs(dy) < 6) return;
      drag.moved = true;
      ySpring.stop();
      drag.start = ySpring.value - dy;
      drag.handle.setPointerCapture?.(e.pointerId);
      sheet.classList.add('dragging');
      sheetBody.style.height = `${sheetH() - GRAB}px`;
    }
    const now = performance.now();
    drag.v = (((e.clientY - drag.last) / drag.k) / Math.max(8, now - drag.t)) * 1000;
    drag.last = e.clientY;
    drag.t = now;
    let y = drag.start + dy;
    if (y < 0) y = -Math.pow(-y, 0.72);
    ySpring.set(y);
  });
  const end = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    sheet.classList.remove('dragging');
    if (!d.moved) return;
    d.handle.dataset.dragged = '1';
    setTimeout(() => delete d.handle.dataset.dragged, 0);
    const projected = ySpring.value + d.v * 0.18;
    if (projected > yFor('peek') + 70) return closeSheet();
    const best = ['full', 'half', 'peek'].reduce((a, b) => (Math.abs(yFor(b) - projected) < Math.abs(yFor(a) - projected) ? b : a));
    setDetent(best, d.v);
    feedback.play('tap');
  };
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);
  $('.grabber').addEventListener('click', (e) => {
    if (e.currentTarget.dataset.dragged) return;
    setDetent(state.detent === 'full' ? 'half' : state.detent === 'half' ? 'full' : 'half');
  });
  // Scrolling the content at a partial height expands the sheet, as on iOS.
  sheetBody.addEventListener('scroll', () => {
    if (state.detent !== 'full' && sheetBody.scrollTop > 28 && !sheet.classList.contains('dragging')) setDetent('full');
    const head = $('.company-head', page());
    head?.classList.toggle('is-compact', sheetBody.scrollTop > 12);
  }, { passive: true });
}

/* Routes --------------------------------------------------------------------------------------- */

function renderRoute({ direction = null, keepScroll = false } = {}) {
  const html = state.route === 'list' ? listHtml() : companyHtml(findCompany(state.companyId));
  const old = page();
  const next = document.createElement('div');
  next.className = 'sheet-page';
  next.innerHTML = html;
  const scrollTop = sheetBody.scrollTop;
  if (old && direction && !reduced()) {
    old.classList.add('leaving');
    old.style.top = `${-scrollTop}px`;
    old.setAttribute('aria-hidden', 'true');
    old.inert = true;
    animate(old, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateX(${direction === 'back' ? 28 : -28}px)` }], { duration: 170, easing: 'ease-in' })
      .finished.then(() => old.remove());
  } else old?.remove();
  sheetBody.append(next);
  sheetBody.scrollTop = keepScroll ? scrollTop : 0;
  if (direction && !reduced()) animate(next, [{ opacity: 0, transform: `translateX(${direction === 'back' ? -28 : 28}px)` }, { opacity: 1, transform: 'none' }], { spring: 'gentle' });
  sheet.setAttribute('aria-label', state.route === 'list' ? 'Companies hiring' : `${findCompany(state.companyId).name}, roles`);
  hydrate(next);
}
function openList({ detent = 'half' } = {}) {
  const wasOpen = !sheet.hidden;
  if (wasOpen && state.route === 'list') return setDetent(detent);
  if (state.walk) endWalk(true);
  state.route = 'list';
  state.companyId = null;
  state.openRole = null;
  state.history = [];
  renderRoute({ direction: wasOpen ? 'back' : null });
  updatePins();
  layoutPins();
  openSheet(detent);
  if (!wasOpen) $('#sheet-title')?.focus({ preventScroll: true });
}
function selectCompany(id, { from = 'map', detent = 'half', first: origin = null } = {}) {
  const c = findCompany(id);
  if (!c) return;
  clearReelFocus();
  const first = origin || (from === 'list' || from === 'search' ? $(`[data-company="${id}"] .logo`)?.getBoundingClientRect() : null);
  if (state.page !== 'explore') goPage('explore', null, { silent: true });
  closeSuggest();
  if (from === 'list' && state.route === 'list') state.history = ['list'];
  else state.history = [];
  if (from !== 'walk' && state.walk) endWalk(true);
  const wasOpen = !sheet.hidden;
  state.route = 'company';
  state.companyId = id;
  state.openRole = null;
  state.aboutOpen = false;
  renderRoute({ direction: wasOpen ? 'forward' : null });
  if (first) flipFrom($('.company-head .logo', page()), first);
  else animate($('.company-head .logo', page()), [{ transform: 'scale(.6) rotate(-8deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { spring: 'bouncy' });
  updatePins();
  layoutPins();
  openSheet(detent).then(() => maybeCoach());
  focusMap(c, visibleFor(detent));
  pulsePin(id);
  if (!wasOpen) feedback.play('select');
  $('#sheet-title')?.focus({ preventScroll: true });
  journey('company');
}
function pulsePin(id) {
  const el = pinEls.get(id)?.querySelector('.pin-tile');
  animate(el, [{ transform: 'scale(1)' }, { transform: 'scale(1.32)' }, { transform: 'scale(1.18)' }], { duration: 420, easing: 'cubic-bezier(.3,1.6,.5,1)' });
}

function listHtml() {
  const list = visibleCompanies(), roles = matchCount();
  return `
  <header class="sheet-head list-head" data-drag>
    <div class="head-row">
      <div>
        <h2 id="sheet-title" tabindex="-1"><span class="roll">${list.length}</span> ${list.length === 1 ? 'company' : 'companies'} hiring</h2>
        <p class="sub">${state.query ? `“${esc(state.query)}” · ` : 'London · '}${roles} ${roles === 1 ? 'role' : 'roles'} posted in the last ${state.filters.posted === 1 ? '24 hours' : `${state.filters.posted} days`}</p>
      </div>
      <button class="icon-btn" type="button" data-act="close-sheet" aria-label="Close list">${icon('close')}</button>
    </div>
    <div class="seg" role="group" aria-label="Sort companies">
      <button type="button" data-sort="newest" aria-pressed="${state.sort === 'newest'}">Newest</button>
      <button type="button" data-sort="nearest" aria-pressed="${state.sort === 'nearest'}">Nearest</button>
      <i class="seg-pill" aria-hidden="true"></i>
    </div>
  </header>
  ${list.length ? `<ul class="company-list">${list.map((c, i) => {
    const rs = rolesOf(c);
    return `<li style="--i:${i}"><button type="button" class="company-row" data-company="${c.id}" data-from="list" style="--brand: ${c.brand}">
      ${logo(c)}
      <span class="cr-main"><b>${esc(c.name)}</b><span class="cr-meta">${esc(c.area)} · ${distanceLabel(c)}</span><span class="cr-roles">${rs.map((r) => esc(r.title)).join(', ')}</span></span>
      <span class="cr-side"><span class="cr-count">${rs.length} ${rs.length === 1 ? 'role' : 'roles'}</span>${newest(rs) <= 24 ? '<span class="new-tag">New</span>' : ''}</span>
    </button></li>`;
  }).join('')}</ul>` : emptyHtml()}
  <p class="foot-note">Sample companies and office positions for this review. Distances are from a sample location in Farringdon.</p>`;
}
function emptyHtml() {
  return `<div class="empty"><span class="empty-art" aria-hidden="true">${icon('search')}</span><h3>No roles match yet</h3><p>Try another word, or clear a filter to see every company.</p><button type="button" class="btn btn-soft" data-act="reset-filters">Clear filters</button></div>`;
}
function companyHtml(c) {
  const rs = c.roles.map((r) => findRole(r.id));
  const explored = state.explored.has(c.id);
  return `
  <header class="sheet-head company-head" data-drag style="--brand: ${c.brand}">
    <div class="ch-row">
      ${logo(c, 'logo-lg')}
      <div class="ch-text">
        <h2 id="sheet-title" tabindex="-1">${esc(c.name)}</h2>
        <p class="sub">${esc(c.area)} · ${distanceLabel(c)}</p>
      </div>
      <button class="icon-btn" type="button" data-act="back" aria-label="${state.history.at(-1) === 'list' ? 'Back to all companies' : `Close ${esc(c.name)}`}">${icon('close')}</button>
    </div>
    <div class="ch-more"><div class="ch-more-inner">
      <p class="ch-facts"><b>${rs.length} live roles</b><span>Newest ${ageLabel(newest(rs))}</span><span class="ch-sector">${esc(c.sector)}</span></p>
      <div class="assist">
        <a class="assist-chip" href="https://${c.domain}" target="_blank" rel="noopener">${icon('globe')}Website</a>
        <button type="button" class="assist-chip" data-act="explored" aria-pressed="${explored}">${icon(explored ? 'dot' : 'ring')}${explored ? 'Explored' : 'Mark explored'}</button>
        <button type="button" class="assist-chip" data-act="about" aria-expanded="${state.aboutOpen}" aria-controls="about-${c.id}">${icon('info')}About</button>
      </div>
      <div class="about" id="about-${c.id}" ${state.aboutOpen ? '' : 'hidden'}>
        <p><b>${esc(c.name)}</b> · ${esc(c.sector)}. Company research, hiring insights and the job portal open on the web, alongside your tracker.</p>
      </div>
    </div></div>
  </header>
  ${hintHtml()}
  <div class="role-list">${rs.map((r) => roleHtml(r)).join('')}</div>
  <p class="foot-note">Posted within 21 days. Older roles stay on the employer’s own site. Roles and pay here are illustrative.</p>`;
}
function hintHtml() {
  return `<div class="swipe-hint">
    <span class="hint-glyph" aria-hidden="true"><i></i></span>
    <p>Swipe <b>right</b> to prioritise, <b>left</b> for later.</p>
    <button type="button" class="hint-btn" data-act="coach">Show me</button>
  </div>`;
}

/* Role cards ------------------------------------------------------------------------------------ */

function roleHtml(r, { withCompany = false } = {}) {
  const saved = state.saved.has(r.id), top = state.top.has(r.id), later = state.later.has(r.id);
  const reading = readingFor(r);
  return `
  <div class="role ${top ? 'is-top' : ''} ${later ? 'is-later' : ''}" data-role="${r.id}">
    <div class="role-under" aria-hidden="true">
      <span class="under under-top">${icon('laptop')}<b>Apply on web</b></span>
      <span class="under under-later"><b>Later</b>${icon('clock')}</span>
    </div>
    <article class="role-card" aria-labelledby="rt-${r.id}">
      ${withCompany ? `<p class="role-co">${logo(r.company, 'logo-xs')}<span>${esc(r.company.name)} · ${esc(r.company.area)}</span></p>` : ''}
      <div class="role-row">
        <h3 class="role-title" id="rt-${r.id}"><button type="button" class="role-open" data-open="${r.id}" aria-expanded="false" aria-controls="rm-${r.id}" aria-describedby="rd-${r.id} swipe-keys" aria-keyshortcuts="ArrowRight ArrowLeft">${esc(r.title)}</button></h3>
        <div class="role-acts">
          <button type="button" class="act-save" data-save="${r.id}" aria-pressed="${saved}" aria-label="${saved ? 'Saved' : 'Save'}: ${esc(r.title)}">${icon('bookmark')}</button>
          <button type="button" class="act-web ${top ? 'is-on' : ''}" data-web="${r.id}" aria-label="${top ? 'In your web tracker. Options for' : 'Apply on web:'} ${esc(r.title)}">${icon(top ? 'star' : 'laptop')}<span>${top ? 'In tracker' : 'Apply on web'}</span></button>
        </div>
      </div>
      <p class="role-meta" id="rd-${r.id}"><span class="pay">${payShort(r)}</span><span>${r.workplace}</span><span class="age">${ageLabel(r.hours)}</span>${later ? '<span class="tag">Later</span>' : ''}${r.hours <= 24 && !later ? '<span class="tag tag-new">New</span>' : ''}</p>
      <div class="role-more" id="rm-${r.id}" inert>
        <div class="role-more-inner">
          <dl class="facts">
            <div><dt>Pay</dt><dd>${payLabel(r)}</dd></div>
            <div><dt>Workplace</dt><dd>${r.workplace}</dd></div>
            <div><dt>Team</dt><dd>${esc(r.team)}</dd></div>
            <div><dt>Level</dt><dd>${r.seniority}</dd></div>
          </dl>
          <h4>About the role</h4>
          <p>${reading.intro}</p>
          <h4>What you’ll do</h4>
          <ul>${reading.items.map((x) => `<li>${x}</li>`).join('')}</ul>
          <div class="web-note">${icon('laptop')}<p><b>Apply on web</b> adds this role to your web tracker at Prioritised, ready for your CV, notes and follow-ups. Nothing is sent to ${esc(r.company.name)}.</p></div>
          <div class="more-foot">
            <button type="button" class="text-btn" data-later="${r.id}">Keep for later</button>
            <button type="button" class="text-btn" data-open="${r.id}">Show less</button>
          </div>
          <p class="sample-note">Illustrative role for this design review · ${ageLabel(r.hours, true)}</p>
        </div>
      </div>
    </article>
  </div>`;
}

function syncRole(id, { morph = false } = {}) {
  const r = findRole(id);
  const saved = state.saved.has(id), top = state.top.has(id), later = state.later.has(id);
  for (const save of $$(`.act-save[data-save="${id}"]`)) {
    save.setAttribute('aria-pressed', saved);
    save.setAttribute('aria-label', `${saved ? 'Saved' : 'Save'}: ${r.title}`);
  }
  for (const wrap of $$(`.role[data-role="${id}"]`)) {
    wrap.classList.toggle('is-top', top);
    wrap.classList.toggle('is-later', later);
    const web = $('.act-web', wrap);
    const wasOn = web.classList.contains('is-on');
    web.classList.toggle('is-on', top);
    web.setAttribute('aria-label', `${top ? 'In your web tracker. Options for' : 'Apply on web:'} ${r.title}`);
    if (wasOn !== top) {
      web.innerHTML = `${icon(top ? 'star' : 'laptop')}<span>${top ? 'In tracker' : 'Apply on web'}</span>`;
      if (morph) animate(web, [{ transform: 'scale(.86)' }, { transform: 'none' }], { spring: 'pop' });
    }
    const meta = $('.role-meta', wrap);
    $$('.tag', meta).forEach((t) => t.remove());
    if (later) meta.insertAdjacentHTML('beforeend', '<span class="tag">Later</span>');
    else if (r.hours <= 24) meta.insertAdjacentHTML('beforeend', '<span class="tag tag-new">New</span>');
  }
  if (state.page === 'saved') refreshSavedCounts();
}

function toggleRole(id) {
  const scope = state.page === 'saved' ? $('#page-saved') : page();
  const target = scope && $(`.role[data-role="${id}"]`, scope);
  if (!target) return;
  const card = $('.role-card', target);
  const opening = !card.classList.contains('is-open');
  $$('.role-card.is-open').forEach((other) => { if (other !== card) setOpen(other, false); });
  setOpen(card, opening);
  state.openRole = opening ? id : null;
  feedback.play(opening ? 'open' : 'close');
  const inSheet = !!card.closest('#sheet');
  const scroller = inSheet ? sheetBody : card.closest('.page-scroll');
  if (opening) {
    dismissCoach();
    journey('role');
    if (inSheet && state.detent !== 'full') { state.detentBeforeRead = state.detent; setDetent('full'); }
    // Bring the card under the company header, then settle once the expansion has finished.
    const bringIntoView = (behavior) => {
      if (!card.classList.contains('is-open') || !scroller) return;
      const head = inSheet ? $('.sheet-head', page())?.offsetHeight || 0 : $('.page-head', scroller)?.offsetHeight || 0;
      const top = card.getBoundingClientRect().top / scale() - scroller.getBoundingClientRect().top / scale() + scroller.scrollTop - head - 10;
      if (Math.abs(scroller.scrollTop - top) > 4) scroller.scrollTo({ top: Math.max(0, top), behavior });
    };
    setTimeout(() => bringIntoView(reduced() ? 'auto' : 'smooth'), reduced() ? 0 : 140);
    if (!reduced()) setTimeout(() => bringIntoView('smooth'), 700);
  } else if (inSheet && state.detentBeforeRead && !$('.role-card.is-open', sheetBody)) {
    const d = state.detentBeforeRead;
    state.detentBeforeRead = null;
    setTimeout(() => { if (!state.openRole) setDetent(d); }, reduced() ? 0 : 260);
  }
}
function setOpen(card, open) {
  card.classList.toggle('is-open', open);
  const btn = $('.role-open', card);
  btn.setAttribute('aria-expanded', open);
  $('.role-more', card).inert = !open;
}

function toggleSave(id, btn) {
  const was = state.saved.has(id);
  if (was) {
    state.saved.delete(id);
    feedback.play('unsave');
    snack(state.applications.has(id) ? 'Removed from Saved. Its web tracker plan stays.' : 'Removed from Saved.', { label: 'Undo', run: () => toggleSave(id) });
  } else {
    state.saved.add(id);
    feedback.play('save');
    feedback.buzz(8);
    burst(btn);
    $$(`.act-save[data-save="${id}"]`).forEach((b) => animate(b, [{ transform: 'scale(1)' }, { transform: 'scale(1.3) rotate(-10deg)' }, { transform: 'none' }], { duration: 480, easing: 'cubic-bezier(.3,1.7,.5,1)' }));
    snack('Saved to your shortlist.');
    journey('save');
  }
  syncRole(id);
  updateCounts();
  persist(id);
}
function prioritise(id, from) {
  const r = findRole(id);
  const already = state.top.has(id), created = !state.applications.has(id);
  state.saved.add(id);
  state.top.add(id);
  state.later.delete(id);
  state.applications.add(id);
  syncRole(id, { morph: true });
  persist(id);
  feedback.play('prioritise');
  feedback.buzz(14);
  burst(from || $(`.role[data-role="${id}"] .act-web`), { count: 12 });
  const source = from || $(`.role[data-role="${id}"] .act-web`);
  flyToken($('.fly-layer'), source, $('.tab[data-page="saved"] .tab-icon'), `<img src="${logoSrc(r.company)}" alt="">`, {
    onLand: () => { bumpTab(); updateCounts(); feedback.play('land'); },
  });
  snack(already ? 'Already in your web tracker. Nothing was duplicated.'
    : created ? 'Added to your web tracker at Prioritised.' : 'Prioritised again. Your tracker work is unchanged.', { label: 'View', run: () => goPage('saved', 'tracker') });
  journey('prioritise');
}
function keepForLater(id) {
  const prev = { top: state.top.has(id), later: state.later.has(id), saved: state.saved.has(id) };
  state.saved.add(id);
  state.top.delete(id);
  state.later.add(id);
  syncRole(id, { morph: true });
  updateCounts();
  persist(id);
  feedback.play('later');
  feedback.buzz(8);
  snack(state.applications.has(id) ? 'Kept for later. Notes, stage and follow-ups stay in your tracker.' : 'Kept for later. It stays saved.', {
    label: 'Undo', run: () => restore(id, prev),
  });
  journey('later');
}
function restore(id, prev) {
  if (prev.top) { state.top.add(id); state.later.delete(id); } else { state.top.delete(id); if (prev.later) state.later.add(id); else state.later.delete(id); }
  if (prev.saved) state.saved.add(id); else state.saved.delete(id);
  syncRole(id, { morph: true });
  updateCounts();
  persist(id);
  feedback.play('tap');
}
function trackerMenu(id) {
  const r = findRole(id);
  openModal({
    title: 'In your web tracker',
    body: `<div class="menu-role">${logo(r.company)}<p><b>${esc(r.title)}</b><span>${esc(r.company.name)} · waiting at Prioritised</span></p></div>
      <p class="modal-lede">Prepare your CV, notes and follow-ups on the web. Opening the employer’s posting never marks it as applied.</p>`,
    actions: [
      { label: 'Open web tracker', kind: 'primary', run: () => openWeb() },
      { label: 'Keep for later', kind: 'soft', run: () => keepForLater(id) },
    ],
    note: 'Keeping it for later lowers its priority. Notes, stages and follow-ups are never deleted from here.',
  });
}
function openWeb() {
  persist();
  journey('web');
  document.dispatchEvent(new CustomEvent('ez:open-web', { detail: { path: '/tracker', count: state.applications.size } }));
}

/* Swipes and the coach --------------------------------------------------------------------------- */

let suppressClickUntil = 0;
function bindSwipes() {
  let g = null;
  app.addEventListener('pointerdown', (e) => {
    const card = e.target.closest('.role-card');
    if (!card || e.button !== 0 || card.classList.contains('is-open') || card.closest('.demo-role') || e.target.closest('a, .role-acts, .role-more')) return;
    g = { card, wrap: card.parentElement, id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, locked: false, armed: false, k: scale() };
  });
  app.addEventListener('pointermove', (e) => {
    if (!g || e.pointerId !== g.id) return;
    const dx = (e.clientX - g.x) / g.k, dy = (e.clientY - g.y) / g.k;
    if (!g.locked) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { g = null; return; }
      if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy) * 1.3) return;
      g.locked = true;
      g.card.setPointerCapture(e.pointerId);
      g.width = g.card.offsetWidth;
      g.threshold = Math.min(108, g.width * 0.3);
      g.wrap.classList.add('is-swiping');
      dismissCoach();
    }
    g.dx = dx;
    const limit = g.width * 0.45;
    const x = Math.abs(dx) > limit ? Math.sign(dx) * (limit + (Math.abs(dx) - limit) * 0.22) : dx;
    g.card.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0) rotate(${((x / g.width) * 2).toFixed(2)}deg)`;
    g.wrap.style.setProperty('--p', Math.min(1, Math.abs(dx) / g.threshold).toFixed(3));
    g.wrap.classList.toggle('to-right', dx > 0);
    g.wrap.classList.toggle('to-left', dx < 0);
    const armed = Math.abs(dx) >= g.threshold;
    if (armed !== g.armed) {
      g.armed = armed;
      g.wrap.classList.toggle('armed', armed);
      if (armed) { feedback.play('tick'); feedback.buzz(6); }
    }
  });
  const finish = (e, cancelled = false) => {
    if (!g || e.pointerId !== g.id) return;
    const s = g;
    g = null;
    if (!s.locked) return;
    suppressClickUntil = performance.now() + 450;
    if (s.card.hasPointerCapture(e.pointerId)) s.card.releasePointerCapture(e.pointerId);
    const commit = !cancelled && s.armed;
    const { wrap, card } = s;
    wrap.classList.remove('is-swiping');
    wrap.classList.add('settling');
    if (commit) wrap.classList.add(s.dx > 0 ? 'commit-right' : 'commit-left');
    card.style.transform = '';
    const done = () => {
      wrap.classList.remove('settling', 'to-right', 'to-left', 'armed', 'commit-right', 'commit-left');
      wrap.style.removeProperty('--p');
    };
    if (reduced()) done(); else setTimeout(done, 520);
    if (commit) {
      const id = wrap.dataset.role;
      if (s.dx > 0) prioritise(id, $('.act-web', wrap)); else keepForLater(id);
    }
  };
  app.addEventListener('pointerup', (e) => finish(e));
  app.addEventListener('pointercancel', (e) => finish(e, true));
  app.addEventListener('click', (e) => {
    if (performance.now() < suppressClickUntil && e.target.closest('.role-card')) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);
}
function maybeCoach() {
  if (state.coachSeen || state.route !== 'company' || state.detent === 'peek') return;
  setTimeout(() => { if (state.route === 'company' && !state.openRole && !state.coachSeen) playCoach(); }, reduced() ? 0 : 280);
}
function playCoach() {
  const scope = state.page === 'saved' ? $('#page-saved') : page();
  const wrap = scope && $('.role', scope);
  if (!wrap) return;
  dismissCoach();
  const tip = document.createElement('div');
  tip.className = 'coach-tip';
  tip.setAttribute('role', 'note');
  tip.innerHTML = `<p><b>Swipe right</b> to prioritise a role for web.<br><b>Swipe left</b> to keep it for later.</p><button type="button" class="coach-ok">Got it</button>`;
  wrap.before(tip);
  animate(tip, [{ opacity: 0, transform: 'translateY(6px) scale(.96)' }, { opacity: 1, transform: 'none' }], { spring: 'bouncy' });
  if (!reduced()) {
    wrap.classList.remove('coaching');
    void wrap.offsetWidth;
    wrap.classList.add('coaching');
    $('.role-card', wrap).addEventListener('animationend', () => wrap.classList.remove('coaching'), { once: true });
  }
  state.coachSeen = true;
  persist();
}
function dismissCoach() {
  $$('.coach-tip').forEach((t) => {
    if (t.classList.contains('out')) return;
    t.classList.add('out');
    setTimeout(() => t.remove(), reduced() ? 0 : 200);
  });
  $$('.role.coaching').forEach((w) => w.classList.remove('coaching'));
}

/* Pages: Saved and You ------------------------------------------------------------------------------ */

const savedIds = () => new Set([...state.saved, ...state.applications]);
function savedList(tab = state.savedTab) {
  const ids = [...savedIds()].filter((id) => (tab === 'tracker' ? state.applications.has(id) : tab === 'later' ? state.later.has(id) : true));
  const rank = (id) => (state.top.has(id) ? 0 : state.later.has(id) ? 2 : 1);
  return ids.map(findRole).sort((a, b) => rank(a.id) - rank(b.id) || a.hours - b.hours);
}
function goPage(next, tab = null, { silent = false } = {}) {
  if (tab) state.savedTab = tab;
  const prev = state.page;
  state.page = next;
  updateNav();
  closeSuggest();
  for (const name of ['saved', 'you']) {
    const el = $(`#page-${name}`);
    if (name === next) {
      const entering = el.hidden;
      el.hidden = false;
      if (prev !== next || tab) { el.innerHTML = name === 'saved' ? savedHtml() : youHtml(); hydrate(el); }
      if (entering) {
        animate(el, [{ opacity: 0, transform: 'translateY(22px) scale(.985)' }, { opacity: 1, transform: 'none' }], { spring: 'gentle' });
      }
    } else if (!el.hidden) {
      animate(el, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(14px)' }], { duration: 160, easing: 'ease-in' })
        .finished.then(() => { if (state.page !== name) el.hidden = true; });
      if (reduced()) el.hidden = true;
    }
  }
  const onPage = next !== 'explore';
  app.classList.toggle('on-page', onPage);
  for (const el of [$('#map'), pinsLayer, $('.top'), $('.map-ctrls'), $('.peek'), sheet]) el.inert = onPage;
  if (!onPage) showPeek(!state.route);
  if (!silent) feedback.play('tap');
  if (prev !== next) animate($(`.tab[data-page="${next}"] .tab-icon`), [{ transform: 'scale(1)' }, { transform: 'scale(1.28) translateY(-2px)' }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.3,1.6,.5,1)' });
  if (onPage && prev !== next) $(`#page-${next} h1`)?.focus({ preventScroll: true });
}
function savedHtml() {
  const all = savedIds().size, tracker = state.applications.size, later = [...savedIds()].filter((id) => state.later.has(id)).length;
  const list = savedList();
  const tabs = [['all', 'All', all], ['tracker', 'In tracker', tracker], ['later', 'Later', later]];
  return `<div class="page-scroll">
    <header class="page-head">
      <h1 tabindex="-1">Saved</h1>
      <p class="sub" data-saved-sub>${all} ${all === 1 ? 'role' : 'roles'} · ${tracker} in your web tracker</p>
    </header>
    <div class="seg seg-wide" role="group" aria-label="Show saved roles">
      ${tabs.map(([id, label, n]) => `<button type="button" data-savedtab="${id}" aria-pressed="${state.savedTab === id}">${label}<span class="seg-n" data-n="${id}">${n}</span></button>`).join('')}
      <i class="seg-pill" aria-hidden="true"></i>
    </div>
    ${tracker ? handoffHtml(tracker) : ''}
    ${list.length ? `${hintHtml()}<div class="role-list">${list.map((r) => roleHtml(r, { withCompany: true })).join('')}</div>` : savedEmpty()}
    <p class="foot-note">Saved roles stay readable after 21 days. Removing a save never deletes tracker work.</p>
  </div>`;
}
function handoffHtml(n) {
  return `<section class="handoff" aria-labelledby="handoff-title">
    <div class="handoff-art" aria-hidden="true"><span class="lt-screen"><i></i><i></i><i></i></span><span class="lt-base"></span></div>
    <div class="handoff-text">
      <h2 id="handoff-title"><span data-handoff-n>${n}</span> ${n === 1 ? 'role' : 'roles'} ready on the web</h2>
      <p>Open ezjobs.company on your computer to prepare each application, with notes, stages and follow-ups.</p>
      <button type="button" class="btn btn-primary btn-sm" data-act="open-web">${icon('laptop')}Open web tracker</button>
    </div>
  </section>`;
}
function savedEmpty() {
  const msg = {
    all: ['A little shortlist', 'Save roles while you explore. They wait here, even after 21 days.'],
    tracker: ['Nothing in your tracker yet', 'Apply on web, or swipe a role right, to start an application plan on the web.'],
    later: ['Nothing kept for later', 'Swipe a role left to keep it without the pressure.'],
  }[state.savedTab];
  return `<div class="empty"><span class="empty-art" aria-hidden="true">${icon(state.savedTab === 'later' ? 'clock' : state.savedTab === 'tracker' ? 'laptop' : 'bookmark')}</span><h3>${msg[0]}</h3><p>${msg[1]}</p><button type="button" class="btn btn-soft" data-act="explore">Explore roles</button></div>`;
}
function refreshSavedCounts() {
  const el = $('#page-saved');
  if (el.hidden) return;
  const all = savedIds().size, tracker = state.applications.size, later = [...savedIds()].filter((id) => state.later.has(id)).length;
  const sub = $('[data-saved-sub]', el);
  if (sub) sub.textContent = `${all} ${all === 1 ? 'role' : 'roles'} · ${tracker} in your web tracker`;
  rollNumber($('[data-n="all"]', el), all);
  rollNumber($('[data-n="tracker"]', el), tracker);
  rollNumber($('[data-n="later"]', el), later);
  const handoff = $('.handoff', el);
  if (tracker && !handoff) {
    $('.seg', el).insertAdjacentHTML('afterend', handoffHtml(tracker));
    animate($('.handoff', el), [{ opacity: 0, transform: 'translateY(-6px) scale(.97)' }, { opacity: 1, transform: 'none' }], { spring: 'bouncy' });
  } else if (handoff) rollNumber($('[data-handoff-n]', handoff), tracker);
  // A role that no longer belongs to the open tab leaves with a short collapse.
  if (state.savedTab !== 'all') {
    for (const wrap of $$('.role', el)) {
      const id = wrap.dataset.role;
      const fits = state.savedTab === 'tracker' ? state.applications.has(id) : state.later.has(id);
      if (!fits && !wrap.classList.contains('leaving')) {
        wrap.classList.add('leaving');
        setTimeout(() => {
          const a = animate(wrap, [{ opacity: 1, height: `${wrap.offsetHeight}px` }, { opacity: 0, height: '0px', marginTop: '-10px' }], { duration: 280, easing: 'cubic-bezier(.4,0,.2,1)' });
          a.finished.then(() => wrap.remove());
          if (reduced()) wrap.remove();
        }, 420);
      }
    }
  }
}
function youHtml() {
  const sw = (key, on, title, sub) => `<div class="row">
    <span class="row-text" id="lbl-${key}"><b>${title}</b><small>${sub}</small></span>
    <button type="button" class="switch" role="switch" aria-checked="${on}" aria-labelledby="lbl-${key}" data-toggle="${key}"><i></i></button>
  </div>`;
  const root = document.documentElement;
  return `<div class="page-scroll">
    <header class="page-head"><h1 tabindex="-1">You</h1><p class="sub">Your space on EzJobs</p></header>
    <section class="profile">
      <span class="avatar" aria-hidden="true">G</span>
      <div><b>Guest</b><p>Saved roles stay in this browser. Sign in to sync them to your account.</p></div>
      <button type="button" class="btn btn-soft btn-sm" data-act="signin">Sign in</button>
    </section>
    <section class="plan">
      <div><span class="eyebrow">Your plan</span><b>Free</b><p>1 in 4 companies open, with half of their roles.</p></div>
      <button type="button" class="btn btn-primary btn-sm" data-act="passes">See passes</button>
    </section>
    <h2 class="group-title">Feel</h2>
    <div class="group">
      ${sw('sound', feedback.sound, 'Interface sounds', 'Short pops on your actions. The mute stays on the map.')}
      ${sw('haptics', feedback.haptics, 'Haptics', 'A light tap when a swipe is ready, on supported phones.')}
      ${sw('motion', root.dataset.motion === 'reduced' || (root.dataset.motion !== 'full' && reduced()), 'Reduce motion', 'Removes springs, flights and swipe demos.')}
      ${sw('glass', root.dataset.glass === 'solid', 'Solid controls', 'Replaces glass with plain white.')}
    </div>
    <h2 class="group-title">Explore</h2>
    <div class="group">
      <button type="button" class="row" data-act="guide"><span class="row-text"><b>How swiping works</b><small>A short, replayable demonstration</small></span>${icon('info')}</button>
      <button type="button" class="row" data-act="city"><span class="row-text"><b>Cities</b><small>London is live. More are being collected.</small></span>${icon('globe')}</button>
    </div>
    <h2 class="group-title">Your data</h2>
    <div class="group">
      <button type="button" class="row" data-act="export"><span class="row-text"><b>Export saved roles</b><small>Downloads this review’s sample list as JSON</small></span></button>
      <button type="button" class="row" data-act="erase"><span class="row-text"><b>Clear sample state</b><small>Asks before clearing anything</small></span></button>
    </div>
    <p class="foot-note">Design review. No account, billing or employer data changes here.</p>
  </div>`;
}

/* Navigation, counts, snackbar ----------------------------------------------------------------------- */

function updateNav() {
  for (const tab of $$('.tab')) {
    const on = tab.dataset.page === state.page;
    if (on) tab.setAttribute('aria-current', 'page'); else tab.removeAttribute('aria-current');
  }
  moveTabPill();
}
function moveTabPill() {
  const active = $('.tab[aria-current="page"]'), pill = $('.tab-pill');
  if (!active || !pill) return;
  pill.style.transform = `translateX(${active.offsetLeft}px)`;
  pill.style.width = `${active.offsetWidth}px`;
}
function updateCounts() {
  const n = savedIds().size;
  const badge = $('.tab-badge');
  badge.hidden = !n;
  rollNumber(badge, n || '');
  $('.tab[data-page="saved"]').setAttribute('aria-label', n ? `Saved, ${n} roles` : 'Saved');
}
function bumpTab() {
  animate($('.tab[data-page="saved"] .tab-icon'), [{ transform: 'scale(1)' }, { transform: 'scale(1.35) rotate(-8deg)' }, { transform: 'none' }], { duration: 460, easing: 'cubic-bezier(.3,1.5,.5,1)' });
}

let snackTimer, snackAction;
function snack(text, action) {
  const el = $('.snack');
  clearTimeout(snackTimer);
  snackAction = action?.run;
  el.innerHTML = `<span>${esc(text)}</span>${action ? `<button type="button" class="snack-act">${action.label}</button>` : ''}`;
  el.classList.remove('show');
  void el.offsetWidth;
  el.classList.add('show');
  const hide = () => el.classList.remove('show');
  snackTimer = setTimeout(hide, action ? 4600 : 2800);
  el.onmouseenter = el.onfocusin = () => clearTimeout(snackTimer);
  el.onmouseleave = () => { snackTimer = setTimeout(hide, 1800); };
}

/* Modal sheets inside the phone ----------------------------------------------------------------------- */

const modalLayer = $('.modal-layer'), modal = $('.modal');
let modalReturn = null, modalActions = [], modalOnClose = null;
function openModal({ title, body, actions = [], note = '', className = '', onOpen, onClose }) {
  const wasOpen = !modalLayer.hidden;
  if (!wasOpen) modalReturn = document.activeElement;
  clearTimeout(snackTimer);
  $('.snack').classList.remove('show');
  modalOnClose = onClose;
  modalActions = actions;
  modal.className = `modal ${className}`;
  modal.innerHTML = `<div class="modal-grab" aria-hidden="true"></div>
    <header class="modal-head"><h2 id="modal-title">${title}</h2><button type="button" class="icon-btn" data-modal-close aria-label="Close">${icon('close')}</button></header>
    <div class="modal-body">${body}</div>
    ${actions.length ? `<div class="modal-actions">${actions.map((a, i) => `<button type="button" class="btn btn-${a.kind || 'soft'}" data-modal-action="${i}">${a.label}</button>`).join('')}</div>` : ''}
    ${note ? `<p class="modal-note">${note}</p>` : ''}`;
  if (!wasOpen) {
    modalLayer.hidden = false;
    for (const el of app.children) if (el !== modalLayer && !el.classList.contains('snack') && !el.classList.contains('fly-layer')) el.inert = true;
    animate($('.scrim', modalLayer), [{ opacity: 0 }, { opacity: 1 }], { duration: 200 });
    animate(modal, [{ transform: 'translateY(100%)' }, { transform: 'none' }], { spring: 'gentle' });
    feedback.play('open');
  }
  onOpen?.(modal);
  modal.focus({ preventScroll: true });
}
function closeModal() {
  if (modalLayer.hidden) return;
  const finish = () => {
    modalLayer.hidden = true;
    for (const el of app.children) el.inert = false;
    goPageInert();
    modalOnClose?.();
    modalOnClose = null;
    if (modalReturn?.isConnected) modalReturn.focus({ preventScroll: true });
  };
  if (reduced()) return finish();
  animate($('.scrim', modalLayer), [{ opacity: 1 }, { opacity: 0 }], { duration: 180 });
  animate(modal, [{ transform: 'none' }, { transform: 'translateY(105%)' }], { duration: 220, easing: 'cubic-bezier(.4,0,1,1)' }).finished.then(finish);
}
function goPageInert() {
  const onPage = state.page !== 'explore';
  for (const el of [$('#map'), pinsLayer, $('.top'), $('.map-ctrls'), $('.peek'), sheet]) el.inert = onPage;
}

let draft;
function openFilters() {
  draft = { ...state.filters };
  const group = (key, label, options) => `<fieldset class="choice"><legend>${label}</legend><div class="choice-row">${options.map(([v, t]) =>
    `<button type="button" data-choice="${key}" data-value="${v}" aria-pressed="${String(draft[key]) === String(v)}">${t}</button>`).join('')}</div></fieldset>`;
  openModal({
    title: 'Filters',
    className: 'modal-filters',
    body: group('workplace', 'Workplace', [['any', 'Any'], ['Remote', 'Remote'], ['Hybrid', 'Hybrid'], ['On site', 'On site']])
      + group('posted', 'Posted within', [[1, '24 hours'], [3, '3 days'], [7, '7 days'], [14, '14 days'], [21, '21 days']])
      + group('team', 'Team', [['any', 'Any team'], ...teams.map((t) => [t, t])])
      + group('pay', 'Listed pay', [[0, 'Any'], [50, '£50k+'], [70, '£70k+'], [90, '£90k+']])
      + '<p class="modal-note">EzJobs lists roles posted in the last 21 days. Older roles stay on employers’ own sites.</p>',
    actions: [
      { label: 'Reset', kind: 'soft', keep: true, run: () => { draft = defaults(); syncDraft(); } },
      { label: `Show ${matchCount(draft)} roles`, kind: 'primary', run: () => { state.filters = draft; applyFilters(); if (state.route !== 'company') openList(); snack('Filters updated.'); } },
    ],
  });
}
function syncDraft() {
  $$('[data-choice]', modal).forEach((b) => b.setAttribute('aria-pressed', String(draft[b.dataset.choice]) === b.dataset.value));
  const n = matchCount(draft);
  const btn = $('[data-modal-action="1"]', modal);
  btn.textContent = `Show ${n} ${n === 1 ? 'role' : 'roles'}`;
  btn.disabled = !n;
}
function openLayers() {
  openModal({
    title: 'Map options',
    body: `<div class="style-cards">
        ${[['warm', 'EzJobs'], ['minimal', 'Minimal'], ['street', 'Street']].map(([id, label]) => `<button type="button" class="style-card" data-style="${id}" aria-pressed="${state.mapStyle === id}"><span class="style-thumb thumb-${id}" aria-hidden="true"></span><span>${label}</span></button>`).join('')}
      </div>
      <div class="group">
        <div class="row"><span class="row-text" id="lbl-labels"><b>Company names</b><small>Shown when you zoom in</small></span><button type="button" class="switch" role="switch" aria-checked="${state.labels}" aria-labelledby="lbl-labels" data-toggle="labels"><i></i></button></div>
        <div class="row"><span class="row-text" id="lbl-pulse"><b>Hiring pulse</b><small>Rings companies with roles from the last day</small></span><button type="button" class="switch" role="switch" aria-checked="${state.pulse}" aria-labelledby="lbl-pulse" data-toggle="pulse"><i></i></button></div>
      </div>
      <div class="group">
        <button type="button" class="row" data-act="globe"><span class="row-text"><b>See the globe</b><small>Zoom out to every city EzJobs is collecting</small></span>${icon('globe')}</button>
        <button type="button" class="row" data-act="walk"><span class="row-text"><b>Walk the map</b><small>Visit each company, nearest first</small></span>${icon('route')}</button>
        <button type="button" class="row" data-act="locate"><span class="row-text"><b>Show my location</b><small>Uses a sample point in this review</small></span>${icon('locate')}</button>
      </div>
      <p class="modal-note">Satellite, 3D buildings and saved views stay on the web map.</p>`,
  });
}
function openCity() {
  openModal({
    title: 'Global Jobs',
    body: `<div class="city-live"><span class="live-dot" aria-hidden="true"></span><p><b>London</b><span>Live · roles from the last 21 days</span></p></div>
      <h3 class="modal-sub">Being collected next</h3>
      <p class="city-next">Manchester · Leeds · Milton Keynes · Dublin · Cork · Galway</p>
      <p class="modal-note">Cities go live once their coverage is ready.</p>`,
  });
}
function openGuide() {
  const r = findRole('d1');
  openModal({
    title: 'Swipe to prioritise',
    className: 'modal-guide',
    body: `<div class="guide-stage"><div class="demo-role">${roleHtml(r)}</div></div>
      <div class="legend">
        <div><span class="sw sw-top" aria-hidden="true">${icon('laptop')}</span><p><b>Swipe right · Apply on web</b>Adds the role to your web tracker at Prioritised.</p></div>
        <div><span class="sw sw-later" aria-hidden="true">${icon('clock')}</span><p><b>Swipe left · Later</b>Keeps it saved and lowers its priority.</p></div>
      </div>`,
    note: 'A swipe never deletes tracker work. With a keyboard, focus a role title and press the Right or Left arrow key. The buttons on each card do the same.',
    actions: [{ label: 'Replay', kind: 'soft', keep: true, run: () => playGuide() }, { label: 'Got it', kind: 'primary' }],
    onOpen: () => {
      const demo = $('.demo-role .role', modal);
      $$('[id]', demo).forEach((n) => n.removeAttribute('id'));
      $$('[aria-labelledby],[aria-describedby],[aria-controls]', demo).forEach((n) => { n.removeAttribute('aria-labelledby'); n.removeAttribute('aria-describedby'); n.removeAttribute('aria-controls'); });
      demo.inert = true;
      demo.setAttribute('aria-hidden', 'true');
      playGuide();
    },
  });
}
function playGuide() {
  const demo = $('.demo-role .role', modal);
  if (!demo || reduced()) return;
  demo.classList.remove('coaching');
  void demo.offsetWidth;
  demo.classList.add('coaching');
}
function openPasses() {
  openModal({
    title: 'EzJobs passes',
    body: `<p class="modal-lede">Unlock every company and role on the map. Existing EzJobs prices.</p>
      <div class="passes">${[['Weekly', '£3.99', 'About a coffee'], ['Monthly', '£11.99', 'Most chosen'], ['Quarterly', '£27.99', 'For a longer search']].map(([n, p, s], i) =>
        `<div class="pass ${i === 1 ? 'is-pick' : ''}"><span>${n}</span><b>${p}</b><small>${s}</small></div>`).join('')}</div>`,
    note: 'Design preview only. No checkout or payment starts here.',
  });
}
function confirmErase() {
  openModal({
    title: 'Clear sample state?',
    body: '<p class="modal-lede">This clears saved, prioritised and explored sample roles in this phone preview. Records already in the web tracker stay there until you remove them in the tracker.</p>',
    actions: [{ label: 'Keep everything', kind: 'soft' }, { label: 'Clear sample state', kind: 'ink', run: () => reset() }],
  });
}
function exportSaved() {
  const rows = savedList('all').map((r) => ({ role: r.title, company: r.company.name, priority: state.top.has(r.id) ? 'top' : state.later.has(r.id) ? 'later' : 'interested', inTracker: state.applications.has(r.id), sample: true }));
  const url = URL.createObjectURL(new Blob([JSON.stringify(rows, null, 2)], { type: 'application/json' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: 'ezjobs-review-saved.json' });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  snack('Exported your sample shortlist.');
}

/* Walk the map ------------------------------------------------------------------------------------------- */

function startWalk() {
  const order = visibleCompanies().sort((a, b) => distanceKm(sampleSpot.coords, a.coords) - distanceKm(sampleSpot.coords, b.coords)).map((c) => c.id);
  if (!order.length) return;
  state.walk = { order, i: 0 };
  app.classList.add('walking');
  renderWalk();
  selectCompany(order[0], { from: 'walk', detent: 'peek' });
  journey('walk');
}
function renderWalk() {
  const bar = $('.walk');
  if (!state.walk) { bar.hidden = true; return; }
  const { order, i } = state.walk, c = findCompany(order[i]);
  bar.hidden = false;
  bar.innerHTML = `<span class="walk-step"><small>Walk · stop ${i + 1} of ${order.length}</small><b>${esc(c.name)}</b></span>
    <button type="button" class="btn btn-soft btn-xs" data-walk="back" ${i ? '' : 'disabled'}>Back</button>
    <button type="button" class="btn btn-primary btn-xs" data-walk="next">${i === order.length - 1 ? 'Finish' : 'Next'}</button>
    <button type="button" class="icon-btn icon-btn-sm" data-walk="end" aria-label="End walk">${icon('close')}</button>
    <span class="walk-bar" style="--w:${((i + 1) / order.length) * 100}%" aria-hidden="true"></span>`;
}
function stepWalk(dir) {
  const w = state.walk;
  if (!w) return;
  if (dir === 'end') return endWalk();
  if (dir === 'next') {
    state.explored.add(w.order[w.i]);
    persist();
    updatePins();
    if (w.i === w.order.length - 1) { endWalk(); snack('Walk finished. Every company on the map is explored.'); return; }
    w.i++;
  } else if (dir === 'back' && w.i > 0) w.i--;
  renderWalk();
  selectCompany(w.order[w.i], { from: 'walk', detent: 'peek' });
}
function endWalk(silent) {
  state.walk = null;
  app.classList.remove('walking');
  renderWalk();
  if (!silent) snack('Walk ended. Explored companies stay marked.');
}

/* Shared hydration and events ----------------------------------------------------------------------------- */

function hydrate(scope) {
  for (const seg of $$('.seg', scope)) placeSegPill(seg, false);
  const head = $('.sheet-head', scope);
  if (head && scope.closest('#sheet')) {
    new ResizeObserver(() => sheetBody.style.setProperty('--head-h', `${head.offsetHeight}px`)).observe(head);
  }
  const pageHead = $('.page-head', scope);
  if (pageHead) scope.style.setProperty('--head-h', '0px');
  $$('.company-list li', scope).forEach((li) => { if (reduced()) li.style.animation = 'none'; });
}
function placeSegPill(seg, animated = true) {
  const on = $('[aria-pressed="true"]', seg), pill = $('.seg-pill', seg);
  if (!on || !pill) return;
  if (!animated) pill.style.transition = 'none';
  pill.style.transform = `translateX(${on.offsetLeft - 3}px)`;
  pill.style.width = `${on.offsetWidth}px`;
  if (!animated) requestAnimationFrame(() => { pill.style.transition = ''; });
}

function onAction(act, el) {
  switch (act) {
    case 'close-sheet': return closeSheet();
    case 'back': return back();
    case 'list': return openList();
    case 'filters': return openFilters();
    case 'layers': return openLayers();
    case 'locate': closeModal(); return showMe();
    case 'city': return openCity();
    case 'walk': closeModal(); return startWalk();
    case 'globe': closeModal(); closeSheet(); return showGlobe();
    case 'coach': return playCoach();
    case 'guide': return openGuide();
    case 'open-web': return openWeb();
    case 'passes': return openPasses();
    case 'signin': return openModal({ title: 'Sign in', body: '<p class="modal-lede">Signing in keeps your saved roles and tracker in sync across your phone and computer. This review does not collect credentials.</p>', actions: [{ label: 'Continue exploring', kind: 'primary' }] });
    case 'export': return exportSaved();
    case 'erase': return confirmErase();
    case 'explore': return goPage('explore');
    case 'reset-filters': state.filters = defaults(); runSearch(''); return;
    case 'show-results': closeSuggest(); input.blur(); return openList();
    case 'clear': runSearch(''); input.focus(); return;
    case 'sound': return setSound(!feedback.sound);
    case 'recenter': feedback.play('tap'); return fitAll();
    case 'explored': {
      const id = state.companyId;
      if (state.explored.has(id)) state.explored.delete(id); else state.explored.add(id);
      const on = state.explored.has(id);
      el.setAttribute('aria-pressed', on);
      el.innerHTML = `${icon(on ? 'dot' : 'ring')}${on ? 'Explored' : 'Mark explored'}`;
      animate(el, [{ transform: 'scale(.9)' }, { transform: 'none' }], { spring: 'pop' });
      feedback.play(on ? 'save' : 'unsave');
      updatePins();
      persist();
      return;
    }
    case 'about': {
      state.aboutOpen = !state.aboutOpen;
      const panel = $('.about', page());
      panel.hidden = !state.aboutOpen;
      el.setAttribute('aria-expanded', state.aboutOpen);
      if (state.aboutOpen) animate(panel, [{ opacity: 0, transform: 'translateY(-4px)' }, { opacity: 1, transform: 'none' }], { spring: 'snappy' });
      return;
    }
    default: return undefined;
  }
}
function setSound(on) {
  feedback.sound = on;
  const b = $('.sound-btn');
  b.innerHTML = icon(on ? 'sound' : 'mute');
  b.setAttribute('aria-pressed', !on);
  b.setAttribute('aria-label', on ? 'Mute interface sounds' : 'Turn interface sounds on');
  $$('[data-toggle="sound"]').forEach((s) => s.setAttribute('aria-checked', on));
  if (on) feedback.play('save');
  persist();
  document.dispatchEvent(new CustomEvent('ez:comfort'));
}
function toggleSetting(key, el) {
  const on = el.getAttribute('aria-checked') !== 'true';
  el.setAttribute('aria-checked', on);
  const root = document.documentElement;
  if (key === 'sound') return setSound(on);
  if (key === 'haptics') { feedback.haptics = on; if (on) feedback.buzz(10); persist(); }
  if (key === 'motion') root.dataset.motion = on ? 'reduced' : 'full';
  if (key === 'glass') root.dataset.glass = on ? 'solid' : 'glass';
  if (key === 'labels') { state.labels = on; labelZoom(); }
  if (key === 'pulse') { state.pulse = on; updatePins(); }
  feedback.play('tap');
  document.dispatchEvent(new CustomEvent('ez:comfort'));
}

app.addEventListener('click', (e) => {
  const t = e.target;
  if (t.closest('.snack-act')) { const run = snackAction; $('.snack').classList.remove('show'); snackAction = null; return run?.(); }
  if (t.closest('.modal-layer')) {
    if (t.closest('.scrim') || t.closest('[data-modal-close]')) return closeModal();
    const actionBtn = t.closest('[data-modal-action]');
    if (actionBtn) {
      const a = modalActions[+actionBtn.dataset.modalAction];
      if (!a?.keep) closeModal();
      a?.run?.();
      return;
    }
    const choice = t.closest('[data-choice]');
    if (choice) {
      const k = choice.dataset.choice, v = choice.dataset.value;
      draft[k] = ['posted', 'pay'].includes(k) ? Number(v) : v;
      animate(choice, [{ transform: 'scale(.92)' }, { transform: 'none' }], { spring: 'pop' });
      feedback.play('tap');
      return syncDraft();
    }
    const style = t.closest('[data-style]');
    if (style) {
      state.mapStyle = style.dataset.style;
      $$('[data-style]', modal).forEach((b) => b.setAttribute('aria-pressed', b === style));
      map?.setStyle(styleUrl());
      feedback.play('tap');
      return undefined;
    }
  }
  const toggle = t.closest('[data-toggle]');
  if (toggle) return toggleSetting(toggle.dataset.toggle, toggle);
  if (t.closest('.coach-ok')) return dismissCoach();
  const tryBtn = t.closest('[data-try]');
  if (tryBtn) { runSearch(tryBtn.dataset.try); return feedback.play('tap'); }
  const quickChip = t.closest('[data-quick]');
  if (quickChip) return toggleQuick(quickChip.dataset.quick);
  const sortBtn = t.closest('[data-sort]');
  if (sortBtn) { state.sort = sortBtn.dataset.sort; feedback.play('tap'); renderRoute({ keepScroll: false }); placeSegPill($('.seg', page()), false); return undefined; }
  const savedTab = t.closest('[data-savedtab]');
  if (savedTab) {
    state.savedTab = savedTab.dataset.savedtab;
    const seg = savedTab.closest('.seg');
    $$('[data-savedtab]', seg).forEach((b) => b.setAttribute('aria-pressed', b === savedTab));
    placeSegPill(seg);
    feedback.play('tap');
    const el = $('#page-saved');
    const list = savedList();
    const old = $('.role-list, .empty', el);
    const hint = $('.swipe-hint', el);
    const html = list.length ? `<div class="role-list">${list.map((r) => roleHtml(r, { withCompany: true })).join('')}</div>` : savedEmpty();
    if (list.length && !hint) old?.insertAdjacentHTML('beforebegin', hintHtml());
    if (!list.length) hint?.remove();
    old?.insertAdjacentHTML('afterend', html);
    old?.remove();
    const fresh = $('.role-list, .empty', el);
    animate(fresh, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { spring: 'gentle' });
    return undefined;
  }
  const walkBtn = t.closest('[data-walk]');
  if (walkBtn) { feedback.play('tap'); return stepWalk(walkBtn.dataset.walk); }
  const save = t.closest('[data-save]');
  if (save) return toggleSave(save.dataset.save, save);
  const reelOpen = t.closest('[data-reel-open]');
  if (reelOpen) return openFromReel(reelOpen.dataset.reelOpen);
  const web = t.closest('[data-web]');
  if (web) return state.top.has(web.dataset.web) ? trackerMenu(web.dataset.web) : prioritise(web.dataset.web, web);
  const later = t.closest('[data-later]');
  if (later) return keepForLater(later.dataset.later);
  const open = t.closest('[data-open]');
  if (open) return toggleRole(open.dataset.open);
  const company = t.closest('[data-company]');
  if (company && !company.classList.contains('pin')) return selectCompany(company.dataset.company, { from: company.dataset.from || 'list' });
  const tab = t.closest('.tab');
  if (tab) return goPage(tab.dataset.page);
  const act = t.closest('[data-act]');
  if (act) return onAction(act.dataset.act, act);
  // Tapping the body of a collapsed card opens it in place.
  const card = t.closest('.role-card');
  if (card && !t.closest('button, a') && !card.closest('.demo-role') && !card.classList.contains('is-open')) return toggleRole(card.parentElement.dataset.role);
  return undefined;
});

app.addEventListener('keydown', (e) => {
  if (e.target.matches('.role-open') && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
    e.preventDefault();
    const id = e.target.dataset.open;
    if (e.key === 'ArrowRight') prioritise(id); else keepForLater(id);
    return;
  }
  if (e.key === 'Tab' && !modalLayer.hidden) {
    const items = $$('button:not([disabled]), a[href], input', modal).filter((el) => !el.closest('[inert]'));
    if (!items.length) return;
    const first = items[0], last = items.at(-1);
    if (e.shiftKey && (document.activeElement === first || document.activeElement === modal)) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
  if (e.key !== 'Escape') return;
  if (!modalLayer.hidden) return closeModal();
  if (!$('.suggest').hidden) { closeSuggest(); input.blur(); return; }
  if (state.openRole) return toggleRole(state.openRole);
  if (state.page !== 'explore') return goPage('explore');
  if (state.route) back();
});

$('#search').addEventListener('submit', (e) => {
  e.preventDefault();
  closeSuggest();
  input.blur();
  openList();
});
input.addEventListener('focus', openSuggest);
input.addEventListener('input', () => runSearch(input.value));
document.addEventListener('pointerdown', (e) => { if (!e.target.closest('.top')) closeSuggest(); });

// The results preview can be tapped or dragged up into the list.
(() => {
  const peek = $('.peek-head');
  let start = null;
  peek.addEventListener('pointerdown', (e) => { start = { y: e.clientY, id: e.pointerId }; });
  peek.addEventListener('pointermove', (e) => {
    if (!start || e.pointerId !== start.id) return;
    if ((start.y - e.clientY) / scale() > 18) { start = null; openList(); }
  });
  peek.addEventListener('pointerup', () => { start = null; });
  peek.addEventListener('click', () => openList());
})();

/* Ripples: a soft ink drop from the touch point on tappable surfaces (Material 3 state layer). */
const RIPPLE = '.btn, .chip, .act-web, .act-save, .tab, .reel-open, .company-row, .row, .assist-chip, .peek-head, .ctrl, .choice-row button, .seg button, .style-card, .hint-btn, .try, .snack-act, .coach-ok';
app.addEventListener('pointerdown', (e) => {
  const host = e.target.closest(RIPPLE);
  if (!host || reduced() || host.disabled) return;
  const r = host.getBoundingClientRect(), k = scale();
  const size = Math.max(r.width, r.height) / k * 2.2;
  const dot = document.createElement('span');
  dot.className = 'ripple';
  dot.style.cssText = `width:${size}px;height:${size}px;left:${(e.clientX - r.left) / k - size / 2}px;top:${(e.clientY - r.top) / k - size / 2}px`;
  host.append(dot);
  const out = () => { dot.classList.add('out'); setTimeout(() => dot.remove(), 450); };
  host.addEventListener('pointerup', out, { once: true });
  host.addEventListener('pointerleave', out, { once: true });
  setTimeout(out, 900);
});

/* Intro --------------------------------------------------------------------------------------------------- */

function playIntro(force = false) {
  const el = $('.intro');
  let seen = false;
  try { seen = !!sessionStorage.getItem('ezjobs.review.intro'); } catch { /* ignore */ }
  if ((!force && seen) || reduced()) { el.hidden = true; dropPins(); return; }
  if (force && map) map.jumpTo(GLOBE);
  try { sessionStorage.setItem('ezjobs.review.intro', '1'); } catch { /* ignore */ }
  el.hidden = false;
  el.classList.remove('leave', 'play');
  void el.offsetWidth;
  el.classList.add('play');
  let ended = false;
  const finish = () => {
    if (ended) return;
    ended = true;
    el.classList.add('leave');
    dive();
    setTimeout(() => { el.hidden = true; el.classList.remove('leave', 'play'); }, 460);
  };
  const timer = setTimeout(finish, 1750);
  el.onclick = () => { clearTimeout(timer); finish(); };
}

/* Boot ------------------------------------------------------------------------------------------------------ */

function reset() {
  for (const key of ['saved', 'top', 'later', 'applications', 'explored']) state[key] = new Set();
  state.coachSeen = false;
  persist();
  for (const id of state.touched) syncRole(id);
  updateCounts();
  updatePins();
  if (state.route) renderRoute({ keepScroll: true });
  if (state.page !== 'explore') goPage(state.page, state.savedTab, { silent: true });
  snack('Sample state cleared. The web tracker keeps its records.');
}

load();
setSound(feedback.sound);
updateCounts();
updateNav();
let introSeen = false;
try { introSeen = !!sessionStorage.getItem('ezjobs.review.intro'); } catch { /* ignore */ }
initMap(!introSeen && !reduced());
updatePeek();
applyFilters();
bindSheetDrag();
bindSwipes();
connectBridge();
playIntro();
requestAnimationFrame(moveTabPill);

sheet.style.top = `${fullTop()}px`;
new ResizeObserver(() => {
  sheet.style.top = `${fullTop()}px`;
  map?.resize();
  layoutPins();
  moveTabPill();
  if (state.route) { ySpring.set(yFor(state.detent)); fitBody(); }
  $$('.seg').forEach((s) => placeSegPill(s, false));
}).observe(app);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return;
  if (ySpring.frame) ySpring.set(ySpring.target);
  dismissCoach();
});

// The review shell drives a few states directly.
window.ezReview = {
  company: (id = 'deliveroo') => { closeModal(); goPage('explore', null, { silent: true }); selectCompany(id, { from: 'map' }); },
  role: (id = 'd1') => {
    closeModal();
    const r = findRole(id);
    if (state.companyId !== r.company.id || state.page !== 'explore') window.ezReview.company(r.company.id);
    setTimeout(() => { if (state.openRole !== id) toggleRole(id); }, reduced() ? 0 : 420);
  },
  coach: () => {
    closeModal();
    if (state.route !== 'company' || state.page !== 'explore') window.ezReview.company('deliveroo');
    setTimeout(playCoach, reduced() ? 0 : 520);
  },
  saved: () => { closeModal(); goPage('saved'); },
  guide: () => openGuide(),
  web: () => openWeb(),
  reset,
  intro: () => playIntro(true),
  sound: (on) => setSound(on),
  get soundOn() { return feedback.sound; },
  get mapZoom() { return map ? +map.getZoom().toFixed(2) : null; },
};
