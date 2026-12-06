// Filters with live counts (R3), applied chips (R4) and the empty state's best relaxation.
// Counts are disjunctive, as on RemJobs: a group's own choices never shrink that group's
// counts, so you can see what ticking a second option would add. Choices within a group are
// OR; groups are AND. In the product the same counts come from one SQL function (plan C2).
import { WORKPLACES, guest } from "./data.js";

export const POSTED = [
  { days: 0, label: "21 days" },
  { days: 14, label: "14 days" },
  { days: 7, label: "7 days" },
  { days: 3, label: "3 days" },
  { days: 1, label: "24 hours" },
];
export const SORTS = [
  { id: "newest", label: "Newest first" },
  { id: "company", label: "Most roles at the company" },
  { id: "pay", label: "Pay stated first" },
];

export const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export function emptyState(city = "london") {
  return { city, q: "", posted: 0, fam: [], lvl: [], wp: [], pay: false, visa: false, open: false, sort: "newest", view: "list", tab: "roles", inview: false };
}

/** Read the state from the address, so every view can be shared. */
export function readState(search, index) {
  const p = new URLSearchParams(search);
  const s = emptyState(p.get("city") || "london");
  s.q = (p.get("q") ?? "").slice(0, 120);
  const posted = Number(p.get("posted"));
  if (POSTED.some((o) => o.days === posted)) s.posted = posted;
  const list = (key) => (p.get(key) ?? "").split(",").filter(Boolean);
  if (index) {
    const fams = index.families.map(slug);
    s.fam = list("family").map((v) => (v === "other" ? -1 : fams.indexOf(v))).filter((v) => v >= -1 && (v === -1 || v < fams.length));
    const lvls = index.levels.map(slug);
    s.lvl = list("level").map((v) => (v === "mid" ? -1 : lvls.indexOf(v))).filter((v) => v >= -1 && v < lvls.length);
  }
  s.wp = list("work").map((v) => WORKPLACES.find((w) => slug(w) === v)).filter(Boolean);
  s.pay = p.get("pay") === "1";
  s.visa = p.get("visa") === "1";
  s.open = p.get("open") === "1";
  if (SORTS.some((o) => o.id === p.get("sort"))) s.sort = p.get("sort");
  if (p.get("view") === "map") s.view = "map";
  if (["companies", "saved", "hidden"].includes(p.get("tab"))) s.tab = p.get("tab");
  s.inview = p.get("inview") === "1";
  return s;
}

export function writeState(s, index) {
  const p = new URLSearchParams();
  if (s.city !== "london") p.set("city", s.city);
  if (s.q) p.set("q", s.q);
  if (s.posted) p.set("posted", String(s.posted));
  if (s.fam.length) p.set("family", s.fam.map((f) => (f === -1 ? "other" : slug(index.families[f]))).join(","));
  if (s.lvl.length) p.set("level", s.lvl.map((l) => (l === -1 ? "mid" : slug(index.levels[l]))).join(","));
  if (s.wp.length) p.set("work", s.wp.map(slug).join(","));
  if (s.pay) p.set("pay", "1");
  if (s.visa) p.set("visa", "1");
  if (s.open) p.set("open", "1");
  if (s.sort !== "newest") p.set("sort", s.sort);
  if (s.view === "map") p.set("view", "map");
  if (s.tab !== "roles") p.set("tab", s.tab);
  if (s.inview) p.set("inview", "1");
  const q = p.toString();
  return q ? `?${q}` : "";
}

/** The workplace a role counts under: the board's word, else what its text says. */
export const workplaceOf = (r) => (r.wp === "Not stated" && r.read?.workplace ? r.read.workplace.value : r.wp);

function haystack(r) {
  return (r._hay ??= [
    r.locked && r.title === "Locked role" ? "" : r.title,
    r.company.locked ? "" : r.company.name,
    r.familyLabel,
    r.team,
    r.place ?? "",
    r.read ? [...r.read.tools, ...r.read.skills].join(" ") : "",
  ]
    .join(" ")
    .toLowerCase());
}
// Words of the city being browsed ("new", "york") say nothing about a role, so they are dropped.
const tokens = (q, city = "") =>
  q
    .toLowerCase()
    .replace(/[^a-z0-9+#&. ]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 1 && !["in", "at", "the", "and", "jobs", "job", "roles", "role", "london", "manchester", ...city.split("-")].includes(t));

const GROUPS = {
  q: (r, s) => {
    const t = tokens(s.q, s.city);
    if (!t.length) return true;
    const h = haystack(r);
    return t.every((w) => h.includes(w) || (w.endsWith("s") && h.includes(w.slice(0, -1))));
  },
  posted: (r, s) => !s.posted || r.ageH < s.posted * 24,
  fam: (r, s) => !s.fam.length || s.fam.includes(r.family),
  lvl: (r, s) => !s.lvl.length || s.lvl.includes(r.level),
  wp: (r, s) => !s.wp.length || s.wp.includes(workplaceOf(r)),
  pay: (r, s) => !s.pay || !!r.read?.pay,
  visa: (r, s) => !s.visa || !!r.company.sponsor,
  open: (r, s) => !s.open || !r.locked,
};
const KEYS = Object.keys(GROUPS);

export function passes(r, s, except = null, extra = null) {
  for (const k of KEYS) if (k !== except && !GROUPS[k](r, s)) return false;
  return extra ? extra(r) : true;
}

/** Roles matching the state, with hidden ones left out (and listed separately). */
export function matching(roles, s, extra = null) {
  return roles.filter((r) => !guest.isHidden(r) && passes(r, s, null, extra));
}

/** Disjunctive counts for every group. */
export function counts(roles, s, extra = null) {
  const visible = roles.filter((r) => !guest.isHidden(r));
  const out = { posted: {}, fam: {}, lvl: {}, wp: {}, pay: 0, visa: 0, open: 0 };
  for (const o of POSTED) out.posted[o.days] = 0;
  for (const r of visible) {
    if (passes(r, s, "posted", extra)) for (const o of POSTED) if (!o.days || r.ageH < o.days * 24) out.posted[o.days]++;
    if (passes(r, s, "fam", extra)) out.fam[r.family] = (out.fam[r.family] ?? 0) + 1;
    if (passes(r, s, "lvl", extra)) out.lvl[r.level] = (out.lvl[r.level] ?? 0) + 1;
    if (passes(r, s, "wp", extra)) {
      const w = workplaceOf(r);
      out.wp[w] = (out.wp[w] ?? 0) + 1;
    }
    if (passes(r, { ...s, pay: true }, null, extra)) out.pay++;
    if (passes(r, { ...s, visa: true }, null, extra)) out.visa++;
    if (passes(r, { ...s, open: true }, null, extra)) out.open++;
  }
  return out;
}

/** Applied filters as removable chips. */
export function chips(s, index) {
  const out = [];
  if (s.q) out.push({ key: "q", label: `“${s.q}”`, remove: (t) => (t.q = "") });
  if (s.posted) out.push({ key: "posted", label: `Last ${POSTED.find((o) => o.days === s.posted).label}`, remove: (t) => (t.posted = 0) });
  for (const f of s.fam) out.push({ key: `fam:${f}`, label: f === -1 ? "Other roles" : index.families[f], remove: (t) => (t.fam = t.fam.filter((x) => x !== f)) });
  for (const l of s.lvl) out.push({ key: `lvl:${l}`, label: l === -1 ? "Mid or not stated" : index.levels[l], remove: (t) => (t.lvl = t.lvl.filter((x) => x !== l)) });
  for (const w of s.wp) out.push({ key: `wp:${w}`, label: w, remove: (t) => (t.wp = t.wp.filter((x) => x !== w)) });
  if (s.pay) out.push({ key: "pay", label: "Pay stated", remove: (t) => (t.pay = false) });
  if (s.visa) out.push({ key: "visa", label: "Licensed visa sponsors", remove: (t) => (t.visa = false) });
  if (s.open) out.push({ key: "open", label: "Open on Free", remove: (t) => (t.open = false) });
  return out;
}

const clone = (s) => ({ ...s, fam: [...s.fam], lvl: [...s.lvl], wp: [...s.wp] });
export { clone };

/** The one chip whose removal brings back the most roles, for the empty state. */
export function bestRelaxation(roles, s, index, extra = null) {
  let best = null;
  for (const chip of chips(s, index)) {
    const t = clone(s);
    chip.remove(t);
    const gained = matching(roles, t, extra).length;
    if (gained && (!best || gained > best.gained)) best = { chip, gained };
  }
  return best;
}

/** Order roles: open ones lead on Free, then the chosen sort. */
export function sorted(list, sort, companyCounts) {
  const tier = (r) => (!r.locked ? 0 : r.company.locked ? 2 : 1);
  const payMax = (r) => r.read?.pay?.max ?? -1;
  return [...list].sort(
    (a, b) =>
      tier(a) - tier(b) ||
      (sort === "company" ? (companyCounts.get(b.company.id) ?? 0) - (companyCounts.get(a.company.id) ?? 0) : 0) ||
      (sort === "pay" ? Number(!!b.read?.pay) - Number(!!a.read?.pay) || payMax(b) - payMax(a) : 0) ||
      a.ageH - b.ageH ||
      a.id.localeCompare(b.id),
  );
}

/** Companies from a list of roles. */
export function companiesOf(list) {
  const map = new Map();
  for (const r of list) {
    let c = map.get(r.company.id);
    if (!c) {
      c = { ...r.company, roles: [], newest: r, office: r.office };
      map.set(r.company.id, c);
    }
    c.roles.push(r);
    if (r.ageH < c.newest.ageH) c.newest = r;
  }
  return [...map.values()];
}
