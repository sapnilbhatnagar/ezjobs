// Review shell: view switching, phone sizing, comfort controls, the journey checklist and the
// animated handoff into the existing web product.
import { WEB_ORIGIN, onBridge } from './bridge.js';
import { animate } from './motion.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const root = document.documentElement;
const device = $('#device'), slot = $('.device-slot'), frame = $('#web-frame');
const sizes = { compact: [320, 693], standard: [390, 844], large: [430, 932] };
let view = 'mobile', webPath = '/map', webLoaded = '', webStale = false, bridge = { ready: false, unavailable: false, lastSaved: 0 }, seenSave = 0;

/* Views ------------------------------------------------------------------------------------- */

function setView(next, { path } = {}) {
  const prev = view;
  view = next;
  document.body.dataset.view = next;
  for (const b of $$('.shell-tabs [data-view]')) b.setAttribute('aria-pressed', b.dataset.view === next);
  for (const panel of $$('[data-panel]')) {
    const on = panel.dataset.panel === next;
    if (on && panel.hidden) {
      panel.hidden = false;
      if (prev !== next) animate(panel, [{ opacity: 0, transform: 'translateY(10px) scale(.995)' }, { opacity: 1, transform: 'none' }], { spring: 'gentle' });
    } else if (!on) panel.hidden = true;
  }
  if (next === 'web') loadWeb(path || webPath);
  if (next === 'identity') drawMark();
  if (next === 'mobile') fit();
  history.replaceState(null, '', `?view=${next === 'web' ? 'desktop' : next}`);
}
$$('.shell-tabs [data-view]').forEach((b) => b.addEventListener('click', () => setView(b.dataset.view)));

function loadWeb(path) {
  webPath = path;
  for (const b of $$('[data-web-path]')) b.setAttribute('aria-pressed', b.dataset.webPath === path);
  $('.web-offline').hidden = !bridge.unavailable;
  if (bridge.unavailable) return;
  if (webLoaded !== path || webStale) {
    frame.src = `${WEB_ORIGIN}${path}?rv=${palette}`;
    webLoaded = path;
    webStale = false;
  }
}
$$('[data-web-path]').forEach((b) => b.addEventListener('click', () => loadWeb(b.dataset.webPath)));

onBridge((status) => {
  bridge = status;
  if (status.lastSaved && status.lastSaved !== seenSave) { seenSave = status.lastSaved; webStale = true; }
  if (view === 'web') $('.web-offline').hidden = !status.unavailable;
});

// The phone's "Open web tracker" arrives here. A short curtain explains the jump between devices.
document.addEventListener('ez:open-web', (e) => {
  const curtain = $('.curtain');
  $('[data-curtain-n]').textContent = e.detail?.count ?? 0;
  webStale = true;
  curtain.hidden = false;
  curtain.classList.remove('out');
  setView('web', { path: '/tracker' });
  let closed = false;
  const shown = performance.now(), minimum = matchMedia('(prefers-reduced-motion: reduce)').matches || root.dataset.motion === 'reduced' ? 500 : 1300;
  const close = () => {
    if (closed) return;
    const wait = minimum - (performance.now() - shown);
    if (wait > 0) { setTimeout(close, wait); return; }
    closed = true;
    curtain.classList.add('out');
    setTimeout(() => { curtain.hidden = true; }, 380);
  };
  frame.addEventListener('load', () => setTimeout(close, 650), { once: true });
  setTimeout(close, 3200);
});

/* Phone sizing ------------------------------------------------------------------------------- */

function fit() {
  if (innerWidth <= 600) {
    device.style.removeProperty('--s');
    slot.style.width = slot.style.height = '';
    return;
  }
  const [w, h] = sizes[device.dataset.size];
  const outerW = w + 24, outerH = h + 24;
  const s = Math.min(1, (innerHeight - 64 - 40) / outerH);
  device.style.setProperty('--s', s.toFixed(4));
  slot.style.width = `${outerW * s}px`;
  slot.style.height = `${outerH * s}px`;
}
addEventListener('resize', fit);
$$('button[data-size]').forEach((b) => b.addEventListener('click', () => {
  device.dataset.size = b.dataset.size;
  $$('button[data-size]').forEach((x) => x.setAttribute('aria-pressed', x === b));
  fit();
}));

/* Palettes ---------------------------------------------------------------------------------- */

const PALETTES = {
  rose: { note: 'Deep raspberry actions with white labels; ink for selected chips.', swatches: [['#db2e6a', 'Raspberry', 'actions · white label 4.55:1'], ['#fff0f5', 'Blush', 'soft selections'], ['#1d1c21', 'Ink', 'text and selected chips'], ['#ffffff', 'Paper', 'reading surfaces']] },
  nomad: { note: 'Revision 4. The Nomadtable-sampled coral with charcoal labels.', swatches: [['#fa516e', 'Coral', 'actions · charcoal label 4.8:1'], ['#fff0f3', 'Blush', 'soft selections'], ['#232326', 'Charcoal', 'text'], ['#ffffff', 'Paper', 'reading surfaces']] },
  ink: { note: 'Monochrome. Charcoal actions; coral only in the mark and badges.', swatches: [['#1d1c21', 'Ink', 'actions · white label 16.9:1'], ['#fa516e', 'Coral', 'mark and badges only'], ['#f2f1f4', 'Mist', 'soft selections'], ['#ffffff', 'Paper', 'reading surfaces']] },
  lagoon: { note: "Default. Deep teal, calm and trustworthy, with an amber dot. White labels 5.5:1.", swatches: [["#0f766e", "Lagoon", "actions \u00b7 white label 5.5:1"], ["#ecf7f5", "Mist", "soft selections"], ["#f59e0b", "Amber", "mark dot and live status"], ["#1d1c21", "Ink", "text"]] },
  fern: { note: "Fresh green: growth and go. Ink selected chips. White labels 5.3:1.", swatches: [["#1f7a4d", "Fern", "actions \u00b7 white label 5.3:1"], ["#eef7f0", "Sprout", "soft selections"], ["#1d1c21", "Ink", "text and selected chips"], ["#ffffff", "Paper", "reading surfaces"]] },
  terracotta: { note: "Warm clay orange, energetic and human. White labels 5.2:1.", swatches: [["#c2410c", "Terracotta", "actions \u00b7 white label 5.2:1"], ["#fdf1ea", "Sand", "soft selections"], ["#1d1c21", "Ink", "text and selected chips"], ["#ffffff", "Paper", "reading surfaces"]] },
  plum: { note: "Rich plum, premium and distinctive. White labels 8.0:1.", swatches: [["#7b2d8e", "Plum", "actions \u00b7 white label 8.0:1"], ["#f6eef9", "Orchid", "soft selections"], ["#f0507a", "Rose", "mark dot only"], ["#1d1c21", "Ink", "text"]] },
  saffron: { note: "Sunny yellow with ink labels, bold like a map pin. Ink label 9.4:1.", swatches: [["#f5b700", "Saffron", "actions \u00b7 ink label 9.4:1"], ["#fff8e1", "Cream", "soft selections"], ["#1d1c21", "Ink", "text and selected chips"], ["#ffffff", "Paper", "reading surfaces"]] },
  iris: { note: 'Today’s production violet, for comparison.', swatches: [['#6352cc', 'Iris', 'actions · white label 5.8:1'], ['#f1eefc', 'Lilac', 'soft selections'], ['#232326', 'Charcoal', 'text'], ['#ffffff', 'Paper', 'reading surfaces']] },
};
let palette = 'lagoon';
// Lagoon is the default from 26 October 2026; earlier saved choices are reset once.
try { if (localStorage.getItem('ezjobs.review.palette.v') === '2' && PALETTES[localStorage.getItem('ezjobs.review.palette')]) palette = localStorage.getItem('ezjobs.review.palette'); localStorage.setItem('ezjobs.review.palette.v', '2'); } catch { /* ignore */ }
function setPalette(id) {
  palette = id;
  root.dataset.palette = id;
  try { localStorage.setItem('ezjobs.review.palette', id); } catch { /* ignore */ }
  $$('button[data-palette]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.palette === id));
  const p = PALETTES[id];
  $('.palette').innerHTML = `<p class="palette-note">${p.note}</p>${p.swatches.map(([c, name, use]) => `<span style="--c:${c}"><i></i>${name}<small>${c.toUpperCase()} · ${use}</small></span>`).join('')}`;
  frame.contentWindow?.postMessage({ type: 'ezjobs-review-palette', id }, WEB_ORIGIN);
}
$$('button[data-palette]').forEach((b) => b.addEventListener('click', () => setPalette(b.dataset.palette)));

/* Comfort controls ----------------------------------------------------------------------------- */

const systemReduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
function syncComfort() {
  const motion = root.dataset.motion || (systemReduced ? 'reduced' : 'full');
  const glass = root.dataset.glass || (matchMedia('(prefers-reduced-transparency: reduce)').matches ? 'solid' : 'glass');
  $$('button[data-motion]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.motion === motion));
  $$('button[data-glass]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.glass === glass));
  const sound = window.ezReview?.soundOn ?? true;
  $$('button[data-sound]').forEach((b) => b.setAttribute('aria-pressed', (b.dataset.sound === 'on') === sound));
}
$$('button[data-motion]').forEach((b) => b.addEventListener('click', () => { root.dataset.motion = b.dataset.motion; syncComfort(); }));
$$('button[data-glass]').forEach((b) => b.addEventListener('click', () => { root.dataset.glass = b.dataset.glass; syncComfort(); }));
$$('button[data-sound]').forEach((b) => b.addEventListener('click', () => { window.ezReview?.sound(b.dataset.sound === 'on'); syncComfort(); }));
document.addEventListener('ez:comfort', syncComfort);

$$('[data-shell]').forEach((b) => b.addEventListener('click', () => {
  const act = b.dataset.shell;
  if (act === 'draw') return drawMark();
  if (view !== 'mobile') setView('mobile');
  if (act === 'intro') window.ezReview?.intro();
  if (act === 'guide') window.ezReview?.guide();
  if (act === 'reset') { window.ezReview?.reset(); done.clear(); saveJourney(); renderJourney(); }
}));

/* Journey checklist ---------------------------------------------------------------------------- */

const STEPS = ['company', 'role', 'save', 'prioritise', 'later', 'web'];
const done = new Set();
try { JSON.parse(sessionStorage.getItem('ezjobs.review.journey') || '[]').forEach((s) => done.add(s)); } catch { /* ignore */ }
const saveJourney = () => { try { sessionStorage.setItem('ezjobs.review.journey', JSON.stringify([...done])); } catch { /* ignore */ } };
function renderJourney() {
  for (const b of $$('[data-step]')) b.classList.toggle('done', done.has(b.dataset.step));
  $('[data-done]').textContent = done.size;
  $('.journey-bar').style.setProperty('--pct', `${(done.size / STEPS.length) * 100}%`);
}
document.addEventListener('ez:journey', (e) => {
  if (!STEPS.includes(e.detail) || done.has(e.detail)) return;
  done.add(e.detail);
  saveJourney();
  renderJourney();
});
const beckon = (selector, delay) => setTimeout(() => {
  const el = $(selector);
  if (!el) return;
  el.classList.remove('beckon');
  void el.offsetWidth;
  el.classList.add('beckon');
  el.addEventListener('animationend', () => el.classList.remove('beckon'), { once: true });
}, delay);
$$('[data-step]').forEach((b) => b.addEventListener('click', () => {
  if (view !== 'mobile') setView('mobile');
  const r = window.ezReview;
  if (!r) return;
  switch (b.dataset.step) {
    case 'company': r.company('monzo'); break;
    case 'role': r.role('m1'); break;
    case 'save': r.company('deliveroo'); beckon('#sheet .sheet-page:not(.leaving) .act-save', 650); break;
    case 'prioritise': r.coach(); beckon('#sheet .sheet-page:not(.leaving) .act-web', 3400); break;
    case 'later': r.coach(); break;
    case 'web': r.saved(); beckon('#page-saved .handoff .btn, #page-saved [data-savedtab="tracker"]', 500); break;
    default: break;
  }
}));

/* Identity -------------------------------------------------------------------------------------- */

function drawMark() {
  const stage = $('.id-mark-stage');
  stage.classList.remove('drawing');
  void stage.offsetWidth;
  stage.classList.add('drawing');
}

/* Boot ------------------------------------------------------------------------------------------- */

const initial = new URLSearchParams(location.search).get('view');
setPalette(palette);
renderJourney();
syncComfort();
fit();
if (initial === 'desktop' || initial === 'web') setView('web');
else if (initial === 'identity') setView('identity');
