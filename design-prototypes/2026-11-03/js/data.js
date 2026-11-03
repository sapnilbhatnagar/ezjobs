// Live public data for the prototype: the same redacted free view production serves, through the
// local proxy (server.mjs). Locked companies arrive as "Company #N" with no name, logo or links,
// exactly as on the free map. When the network is unavailable, a dated snapshot stands in.
const API = "/api/catalogue";

async function json(url) {
  const response = await fetch(url);
  if (!response.ok) throw Object.assign(new Error(String(response.status)), { status: response.status });
  return response.json();
}

let reviewed = {};
const reviewedReady = json("/data/logo-domains.json")
  .then((list) => (reviewed = list))
  .catch(() => {});

const BOARD = /^https:\/\/(jobs\.ashbyhq\.com|jobs\.(eu\.)?lever\.co|(job-)?boards(\.eu)?\.greenhouse\.io)\/[A-Za-z0-9._-]+/;
const OTHER_BOARD = /(greenhouse\.io|ashbyhq\.com|lever\.co|smartrecruiters\.com|workable\.com|recruitee\.com|teamtailor\.com|personio\.[a-z]+|bamboohr\.com|myworkdayjobs\.com)/i;

/** Where a company's logo comes from, after the product's BrandMark rules. */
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

function toRole(r) {
  return {
    id: r.id,
    title: r.locked ? "Locked role" : r.title,
    team: r.team,
    workplace: r.workplace,
    locked: !!r.locked,
    url: r.source_url || "",
    posted: r.posted_precision === "unknown" ? null : r.published_at,
    seen: r.first_seen_at,
    salaryMin: r.salary_min,
    salaryMax: r.salary_max,
    currency: r.currency,
    seniority: r.seniority,
    scope: r.location_scope,
    where: r.location_label,
    description: r.description ?? null,
    company: {
      id: r.company?.id,
      name: r.company?.name,
      website: r.company?.website,
      locked: !!r.company?.locked || String(r.company?.id ?? "").startsWith("lk-"),
    },
  };
}

function toPlace(item) {
  const job = item.job;
  const c = job?.company;
  const office = job?.offices?.[0];
  if (!c || !office || !Number.isFinite(office.lat) || !Number.isFinite(office.lng)) return null;
  const locked = !!c.locked || String(c.id).startsWith("lk-");
  const lockNo = locked ? Number(/^lk-(\d+)-/.exec(c.id)?.[1] ?? 0) : 0;
  return {
    key: item.office_id || office.id,
    id: c.id,
    name: locked ? `Company #${lockNo}` : c.name,
    locked,
    lockNo,
    lat: office.lat,
    lng: office.lng,
    area: office.area,
    precision: office.location_precision,
    roles: Math.max(1, item.role_count || 1),
    website: c.website || "",
    careers: c.careers_url || "",
    sponsor: c.sponsor?.name ? c.sponsor : null,
    mark: (c.name || "#")[0],
    newest: toRole(job),
  };
}

/** The London map and pulse. */
export async function loadCity() {
  await reviewedReady;
  let page,
    live = true;
  try {
    page = await json(`${API}?map=1&city=london`);
  } catch {
    page = await json("data/snapshot-map.json");
    live = false;
  }
  let pulse = null;
  try {
    pulse = await json(`${API}?pulse=1&city=london`);
  } catch {
    pulse = await json("data/snapshot-pulse.json").catch(() => null);
  }
  const places = page.items.map(toPlace).filter(Boolean);
  return { places, roles: page.roles, companies: page.companies, pulse, live };
}

export async function companyRoles(id) {
  const page = await json(`${API}?city=london&company=${encodeURIComponent(id)}&limit=40`);
  return { roles: page.items.map(toRole), total: page.total, summary: page.company_summary ?? null };
}

export async function roleDetail(id) {
  try {
    return { role: toRole(await json(`${API}?id=${encodeURIComponent(id)}`)) };
  } catch (error) {
    if (error.status === 402) return { locked: true };
    throw error;
  }
}

/** Titles first, as the product's search does (it reads a query into title prefixes); a query
 *  that names no title falls back to the broad text search. */
export async function searchRoles(query) {
  const q = query.toLowerCase().replace(/[^a-z0-9 &-]/g, " ").replace(/\s+/g, " ").trim().slice(0, 40);
  if (q.length > 1) {
    const titled = await json(`${API}?city=london&roles=${encodeURIComponent(JSON.stringify([q]))}&limit=40`).catch(() => null);
    if (titled?.items?.length) return { roles: titled.items.map(toRole), total: titled.total, titled: true };
  }
  const page = await json(`${API}?city=london&query=${encodeURIComponent(query)}&limit=40`);
  return { roles: page.items.map(toRole), total: page.total, titled: false };
}

/* ---------- Words ---------- */
const MIN = 60e3,
  HOUR = 60 * MIN,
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
export const hoursSince = (iso) => {
  const t = Date.parse(iso ?? "");
  return Number.isFinite(t) ? (Date.now() - t) / HOUR : Infinity;
};
export const isNew = (iso) => hoursSince(iso) < 24;
export function pay(role) {
  const symbol = role.currency === "GBP" ? "£" : role.currency === "USD" ? "$" : role.currency === "EUR" ? "€" : role.currency ? `${role.currency} ` : "";
  const fmt = (v) => new Intl.NumberFormat("en-GB", { maximumFractionDigits: 1, notation: "compact" }).format(v);
  if (role.salaryMin != null && role.salaryMax != null)
    return role.salaryMin === role.salaryMax ? `${symbol}${fmt(role.salaryMin)}` : `${symbol}${fmt(role.salaryMin)}–${fmt(role.salaryMax)}`;
  if (role.salaryMin != null) return `From ${symbol}${fmt(role.salaryMin)}`;
  if (role.salaryMax != null) return `Up to ${symbol}${fmt(role.salaryMax)}`;
  return null;
}
export function workplace(role) {
  if (role.scope === "country") return role.workplace === "Remote" ? "Remote (UK)" : "UK-wide";
  return role.workplace && role.workplace !== "Not stated" ? role.workplace : null;
}
export const escapeHtml = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/** A logo tile: the company's real icon over its initial; locked companies get a lock. */
export function logoTile(company, size = 40, extra = "") {
  const radius = Math.round(size * 0.28);
  if (!company || company.locked)
    return `<span class="logo-tile locked ${extra}" style="width:${size}px;height:${size}px;border-radius:${radius}px" aria-hidden="true">${lockIcon(Math.round(size * 0.42))}</span>`;
  const src = logoSrc(company);
  const initial = escapeHtml((company.name || "#")[0]);
  return `<span class="logo-tile ${extra}" style="width:${size}px;height:${size}px;border-radius:${radius}px;font-size:${Math.round(size * 0.4)}px" aria-hidden="true">${initial}${
    src ? `<img src="${src}" alt="" loading="lazy" decoding="async" onload="if(this.naturalWidth<32)this.remove()" onerror="this.remove()">` : ""
  }</span>`;
}
export const lockIcon = (s = 16) =>
  `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>`;

/** Sounds: short, gesture-only pops behind a visible mute, as in the product. */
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
