// Live public data for the "straight to roles" prototype (6 December 2026). Everything comes from
// the redacted free view production serves, through the local server (server.mjs). Locked
// companies arrive as "Company #N" with no name, logo or link, exactly as on the free product.
import { readPosting } from "./enrich.js";

async function json(url) {
  const response = await fetch(url);
  if (!response.ok) throw Object.assign(new Error(String(response.status)), { status: response.status });
  return response.json();
}

/* ---------- Logos, after the product's BrandMark rules ---------- */
let reviewed = {};
const reviewedReady = json("/data/logo-domains.json")
  .then((list) => (reviewed = list))
  .catch(() => {});
const BOARD = /^https:\/\/(jobs\.ashbyhq\.com|jobs\.(eu\.)?lever\.co|(job-)?boards(\.eu)?\.greenhouse\.io)\/[A-Za-z0-9._-]+/;
const OTHER_BOARD = /(greenhouse\.io|ashbyhq\.com|lever\.co|smartrecruiters\.com|workable\.com|recruitee\.com|teamtailor\.com|personio\.[a-z]+|bamboohr\.com|myworkdayjobs\.com)/i;
export function logoSrc(company) {
  if (!company || company.locked) return null;
  const domain = reviewed[company.name];
  if (domain) return `/api/logo?domain=${encodeURIComponent(domain)}`;
  const site = company.website || "";
  if (BOARD.test(site)) return `/api/logo?board=${encodeURIComponent(site)}`;
  if (OTHER_BOARD.test(site)) return null;
  try {
    const host = new URL(/^[a-z]+:/i.test(site) ? site : `https://${site}`).hostname.replace(/^www\./, "");
    return /^[a-z0-9.-]+\.[a-z]{2,63}$/i.test(host) ? `/api/logo?domain=${encodeURIComponent(host)}` : null;
  } catch {
    return null;
  }
}

/* ---------- The city index ---------- */
const HOUR = 3600e3;
const WORKPLACES = ["Remote", "Hybrid", "On-site", "UK-wide", "Not stated"];
export { WORKPLACES };
/** The workplace words that apply in a city: "UK-wide" only means something in the UK. */
export const workplacesFor = (cityInfo) => (cityInfo?.country === "GB" || cityInfo?.id === "world" ? WORKPLACES : WORKPLACES.filter((w) => w !== "UK-wide"));

function placeOf(role) {
  if (role.scope === "country") return role.workplace === "Remote" ? "Remote (UK)" : "UK-wide";
  return role.office?.precision === "city" ? null : role.office?.area || null;
}

/** Load a city: roles, families, levels, pulse. Each role gets its primary family (the most
 *  specific family it belongs to), a level, a workplace word and its age. */
export async function loadCity(city) {
  await reviewedReady;
  const data = await json(`/proto/roles?city=${encodeURIComponent(city)}`);
  const size = data.families.map(() => 0);
  for (const r of data.roles) for (const f of r.families) size[f]++;
  const now = Date.now();
  // Fresh roles only: a snapshot read later still shows nothing older than 21 days.
  const fresh = (r) => {
    const t = Date.parse(r.posted ?? r.seen ?? "");
    return !Number.isFinite(t) || now - t <= 21 * 24 * HOUR;
  };
  const roles = data.roles.filter(fresh).map((r) => {
    const family = r.families.length ? [...r.families].sort((a, b) => size[a] - size[b] || a - b)[0] : -1;
    const when = r.posted ?? r.seen;
    const lockNo = r.company.locked ? Number(/^lk-(\d+)-/.exec(r.company.id)?.[1] ?? 0) : 0;
    const company = { ...r.company, name: r.company.locked ? `Company #${lockNo}` : r.company.name, lockNo };
    return {
      ...r,
      company,
      family,
      familyLabel: family >= 0 ? data.families[family] : "Other roles",
      levelLabel: r.level >= 0 ? data.levels[r.level] : "Mid or not stated",
      wp: r.scope === "country" ? "UK-wide" : WORKPLACES.includes(r.workplace) && r.workplace !== "UK-wide" ? r.workplace : "Not stated",
      place: placeOf(r),
      ageH: when ? Math.max(0, (now - Date.parse(when)) / HOUR) : Infinity,
      when,
      spotted: !r.posted,
      // Filled in when the posting text has been read (open roles only).
      read: null,
    };
  });
  return { ...data, roles };
}

/** EzJobs is a global job search (7 December 2026). The founder's nine countries, in picker order. */
export const REGIONS = ["United Kingdom", "Ireland", "Germany", "Netherlands", "Spain", "Portugal", "Croatia", "United States", "India"];
/** Everywhere: every city at once. The default scope of the Job List and the globe of the Job Map. */
export const EVERYWHERE = { id: "world", label: "Everywhere", short: "Everywhere", country: "WORLD", region: null, currency: null, lat: 34, lng: -30, zoom: 1.6 };
export async function loadCities() {
  try {
    return (await json("/proto/cities")).cities;
  } catch {
    return [
      { id: "london", label: "London", short: "London", region: "United Kingdom", currency: "GBP", lat: 51.518, lng: -0.111, zoom: 13.6, country: "GB", live: true },
      { id: "manchester", label: "Manchester", short: "Manchester", region: "United Kingdom", currency: "GBP", lat: 53.4808, lng: -2.2426, zoom: 13, country: "GB", live: true },
    ];
  }
}

/** Read the posting text of every open role in the city (pay, workplace, years, skills). */
export async function readPostings(city, roles) {
  const details = await json(`/proto/details?city=${encodeURIComponent(city)}`).catch(() => ({}));
  let read = 0;
  for (const role of roles) {
    const d = details[role.id];
    if (!d || d.locked) continue;
    role.read = readPosting(d, role);
    read++;
  }
  return read;
}

/** One open role's text, on demand. */
export async function roleText(id) {
  try {
    return await json(`/proto/detail?id=${encodeURIComponent(id)}`);
  } catch (error) {
    if (error.status === 402) return { locked: true };
    return null;
  }
}

/** What the company sheet knows about the whole employer (older roles, other places). */
export async function companySummary(city, companyId) {
  try {
    const page = await json(`/api/catalogue?city=${encodeURIComponent(city)}&company=${encodeURIComponent(companyId)}&limit=1`);
    return page.company_summary ?? null;
  } catch {
    return null;
  }
}

/* ---------- Words ---------- */
const MIN = 60e3,
  DAY = 24 * HOUR;
export function ago(iso, now = Date.now()) {
  const t = Date.parse(iso ?? "");
  if (!Number.isFinite(t)) return null;
  const age = Math.max(0, now - t);
  if (age < 5 * MIN) return "just now";
  if (age < HOUR) return `${Math.floor(age / MIN)} min ago`;
  if (age < DAY) {
    const h = Math.floor(age / HOUR);
    return `${h} ${h === 1 ? "hour" : "hours"} ago`;
  }
  const d = Math.floor(age / DAY);
  return d === 1 ? "yesterday" : `${d} days ago`;
}
export const when = (role) => (role.when ? `${role.spotted ? "Spotted" : "Posted"} ${ago(role.when)}` : "");
// "New since your last visit" (founder decision P2, 7 December 2026): no email to start with. This
// browser keeps when you last came (one visit per browser session); roles posted since then are
// marked New. On a first visit New means the last 24 hours.
const VISIT = "ezjobs.proto.last-visit";
export const lastVisit = (() => {
  try {
    const held = sessionStorage.getItem(VISIT);
    if (held) return held === "first" ? null : Number(held);
    const prev = Number(localStorage.getItem(VISIT)) || null;
    sessionStorage.setItem(VISIT, prev ? String(prev) : "first");
    localStorage.setItem(VISIT, String(Date.now()));
    return prev;
  } catch {
    return null;
  }
})();
/** Posted in the last 24 hours: the "today" counts. */
export const isToday = (role) => role.ageH < 24;
/** Marked New: posted since your last visit, or in the last 24 hours on a first visit. */
export const isNew = (role) => (lastVisit ? Date.now() - role.ageH * 3600e3 > lastVisit : role.ageH < 24);
export const n = (v) => Number(v).toLocaleString("en-GB");
export const plural = (count, one, many = `${one}s`) => `${n(count)} ${count === 1 ? one : many}`;
const SYMBOL = { GBP: "£", USD: "$", EUR: "€", INR: "₹", CHF: "CHF ", SEK: "SEK ", DKK: "DKK ", PLN: "PLN " };
export function money(value, currency = "GBP") {
  return `${SYMBOL[currency] ?? ""}${new Intl.NumberFormat("en-GB", { maximumFractionDigits: 1, notation: value >= 10000 ? "compact" : "standard" }).format(value)}`;
}
/** Pay as the employer stated it, or null. */
export function payText(role) {
  const p = role.read?.pay;
  if (!p) return null;
  const per = p.period === "year" ? "" : p.period === "day" ? " a day" : " an hour";
  return p.min === p.max ? `${money(p.min, p.currency)}${per}` : `${money(p.min, p.currency)} to ${money(p.max, p.currency)}${per}`;
}
export const escapeHtml = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/* ---------- Icons (no arrows, chevrons or ticks) ---------- */
const svg = (s, body, extra = "") =>
  `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${body}</svg>`;
export const icon = {
  lock: (s = 16) => svg(s, '<rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  close: (s = 16) => svg(s, '<path d="M6 6l12 12M18 6L6 18"/>'),
  plus: (s = 16) => svg(s, '<path d="M12 5v14M5 12h14"/>'),
  minus: (s = 16) => svg(s, '<path d="M5 12h14"/>'),
  more: (s = 18) => svg(s, '<circle cx="5" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="19" cy="12" r="1.4" fill="currentColor"/>'),
  save: (s = 18, on = false) => svg(s, '<path d="M7 4h10a1 1 0 0 1 1 1v15l-6-4-6 4V5a1 1 0 0 1 1-1z"/>', on ? 'fill="currentColor"' : ""),
  search: (s = 18) => svg(s, '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>'),
  bell: (s = 18) => svg(s, '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>'),
  sound: (s = 18) => svg(s, '<path d="M4 10v4h4l5 4V6L8 10z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/>'),
  mute: (s = 18) => svg(s, '<path d="M4 10v4h4l5 4V6L8 10z"/><path d="M17 10l4 4M21 10l-4 4"/>'),
  filters: (s = 18) => svg(s, '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>'),
  pin: (s = 16) => svg(s, '<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>'),
  star: (s = 16, on = false) => svg(s, '<path d="M12 3.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>', on ? 'fill="currentColor"' : ""),
  eyeOff: (s = 16) => svg(s, '<path d="M3 3l18 18"/><path d="M10.6 6.1A9.8 9.8 0 0 1 12 6c5 0 8.5 4.5 9.5 6-.4.6-1.2 1.7-2.4 2.8M6.6 6.7C4.6 8 3.2 9.9 2.5 12c1 1.5 4.5 6 9.5 6 1.6 0 3-.4 4.3-1.1"/>'),
  copy: (s = 16) => svg(s, '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>'),
  palette: (s = 18) => svg(s, '<path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.2 0 1.8-.8 1.8-1.7 0-1-.8-1.4-.8-2.4 0-1 .8-1.7 1.9-1.7h2.1a3.5 3.5 0 0 0 3.5-3.6C20.5 7 16.7 3.5 12 3.5z"/><circle cx="7.6" cy="11" r="1.2" fill="currentColor"/><circle cx="10.5" cy="7.4" r="1.2" fill="currentColor"/><circle cx="15" cy="7.6" r="1.2" fill="currentColor"/>'),
  globe: (s = 16) => svg(s, '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.6 2.6 3.6 5.4 3.6 8.5s-1 5.9-3.6 8.5c-2.6-2.6-3.6-5.4-3.6-8.5s1-5.9 3.6-8.5z"/>'),
  panel: (s = 18) => svg(s, '<rect x="3.5" y="4.5" width="17" height="15" rx="3"/><path d="M9.5 4.5v15"/>'),
  layers: (s = 18) => svg(s, '<path d="m12 3.5 8.5 4.7-8.5 4.7-8.5-4.7z"/><path d="m3.5 12.2 8.5 4.7 8.5-4.7"/><path d="m3.5 16 8.5 4.6 8.5-4.6"/>'),
  focus: (s = 18) => svg(s, '<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2.4" fill="currentColor"/><path d="M12 1.8v3M12 19.2v3M1.8 12h3M19.2 12h3"/>'),
  list: (s = 16) => svg(s, '<path d="M8.5 6.5h11M8.5 12h11M8.5 17.5h11"/><circle cx="4.5" cy="6.5" r="1" fill="currentColor"/><circle cx="4.5" cy="12" r="1" fill="currentColor"/><circle cx="4.5" cy="17.5" r="1" fill="currentColor"/>'),
  map: (s = 16) => svg(s, '<path d="M3.5 6.2 9 4l6 2.2 5.5-2.2v13.8L15 20l-6-2.2-5.5 2.2z"/><path d="M9 4v13.8M15 6.2V20"/>'),
  place: (s = 14) => svg(s, '<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>'),
  pause: (s = 16) => svg(s, '<path d="M9 6v12M15 6v12"/>'),
  play: (s = 16) => svg(s, '<path d="M8 5.5v13l10-6.5z" fill="currentColor"/>'),
};

/** A logo tile: the company's real icon over its initial; locked companies get a lock. */
export function logoTile(company, size = 40, extra = "") {
  const radius = Math.round(size * 0.28);
  if (!company || company.locked)
    return `<span class="logo-tile locked ${extra}" style="width:${size}px;height:${size}px;border-radius:${radius}px" aria-hidden="true">${icon.lock(Math.round(size * 0.42))}</span>`;
  const src = logoSrc(company);
  const initial = escapeHtml((company.name || "#")[0]);
  return `<span class="logo-tile ${extra}" style="width:${size}px;height:${size}px;border-radius:${radius}px;font-size:${Math.round(size * 0.4)}px" aria-hidden="true">${initial}${
    src ? `<img src="${src}" alt="" loading="lazy" decoding="async" onload="if(this.naturalWidth<32)this.remove()" onerror="this.remove()">` : ""
  }</span>`;
}

/* ---------- Sounds: short, gesture-only pops behind a visible mute, as in the product ---------- */
let audio = null;
export const sound = {
  get on() {
    try {
      return localStorage.getItem("ezjobs.proto.sound") !== "off";
    } catch {
      return true;
    }
  },
  set on(v) {
    try {
      localStorage.setItem("ezjobs.proto.sound", v ? "on" : "off");
    } catch {
      /* The choice lasts for this visit. */
    }
  },
  play(kind = "tap") {
    if (!this.on) return;
    try {
      audio ??= new AudioContext();
      const t = audio.currentTime;
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      const f = { tap: 620, open: 520, save: 880, close: 380, swipe: 700 }[kind] ?? 600;
      osc.type = "sine";
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 1.6, t + 0.06);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.16, t + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
      osc.connect(gain).connect(audio.destination);
      osc.start(t);
      osc.stop(t + 0.16);
    } catch {
      /* Sound is optional. */
    }
  },
};

/* ---------- Guest state, kept in this browser only (as the product does for guests) ---------- */
function stored(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") ?? fallback;
  } catch {
    return fallback;
  }
}
function store(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* Private mode: the state lasts for this visit. */
  }
}
export const guest = {
  saved: new Set(stored("ezjobs.proto.saved", [])),
  top: new Set(stored("ezjobs.proto.top", [])),
  hiddenRoles: new Set(stored("ezjobs.proto.hidden-roles", [])),
  hiddenCompanies: new Set(stored("ezjobs.proto.hidden-companies", [])),
  persist() {
    store("ezjobs.proto.saved", [...this.saved]);
    store("ezjobs.proto.top", [...this.top]);
    store("ezjobs.proto.hidden-roles", [...this.hiddenRoles]);
    store("ezjobs.proto.hidden-companies", [...this.hiddenCompanies]);
  },
  isHidden(role) {
    return this.hiddenRoles.has(role.id) || this.hiddenCompanies.has(role.company.id);
  },
};
