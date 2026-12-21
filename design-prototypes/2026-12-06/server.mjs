// EzJobs prototype, 6 December 2026: "straight to roles". A static server for the review pages
// plus a read-only proxy to the live public catalogue (the redacted free view anyone gets), so
// the prototype shows real roles without touching production code. Run from the repository root:
//   node design-prototypes/2026-12-06/server.mjs   then open http://127.0.0.1:4322
//
// What it adds on top of the public API, for the prototype only:
// - /proto/roles?city=  every fresh role in the city, each tagged with the product's own title
//   families (src/lib/queryIntent.ts) and a level. Tags come from the same public title search
//   the product runs (?roles=[...]), so locked roles are tagged without their titles ever being
//   seen here. Cached for 10 minutes; a dated snapshot in data/ stands in when offline.
// - /proto/detail?id=   one open role's detail (the product returns 402 for locked ones).
// - /proto/details?city= every open role's detail, fetched two at a time and cached in .cache/,
//   for the pay, skills and workplace read from posting text. Employer text is never committed.
// - /proto/cities        every city: London and Manchester live from the catalogue, then the US,
//   Indian and European cities collected from public job boards by collect.mjs (data/world-*.json).
// - Product paths, as RemJobs and the rebuilt product use them: / (roles), /map, /company (the
//   companies), /company/<id>, /job/<id>, /salaries, /report. The review page is /review.
import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../..");
const PORT = Number(process.env.PORT ?? 4322);
const LIVE = "https://www.ezjobs.company";
const roots = {
  "/vendor/": path.join(repo, "node_modules/maplibre-gl/dist"),
  "/fonts/": path.join(repo, "design-prototypes/shared/fonts"),
  "/media/": path.join(repo, "design-prototypes/shared/media"),
  "/brand/": path.join(repo, "public"),
  "/remjobs/": path.join(repo, "docs/screenshots/remjobs"),
};
const mime = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".woff2": "font/woff2",
  ".md": "text/plain; charset=utf-8",
};
const CITY = /^[a-z0-9-]{1,40}$/;
const ID = /^[a-z0-9-]{1,180}$/;

/* ---------- Upstream ---------- */
async function upstream(pathAndQuery) {
  const response = await fetch(LIVE + pathAndQuery, {
    signal: AbortSignal.timeout(15000),
    headers: { "User-Agent": "EzJobs design prototype (read only)" },
  });
  return response;
}
async function upstreamJson(pathAndQuery) {
  const response = await upstream(pathAndQuery);
  if (!response.ok) throw Object.assign(new Error(`upstream ${response.status}`), { status: response.status });
  return response.json();
}
const qs = (o) => new URLSearchParams(Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined))).toString();

/** Every page of a public search. */
async function allPages(params) {
  const items = [];
  let cursor = null;
  for (let i = 0; i < 40; i++) {
    const page = await upstreamJson(`/api/catalogue?${qs({ ...params, limit: "100", cursor: cursor ? JSON.stringify(cursor) : undefined })}`);
    items.push(...page.items);
    cursor = page.next_cursor;
    if (!cursor) break;
  }
  return items;
}

/* ---------- The product's own vocabularies, read from source so they stay in step ---------- */
async function families() {
  const source = await fs.readFile(path.join(repo, "src/lib/queryIntent.ts"), "utf8");
  const block = source.slice(source.indexOf("const roles: Family[]"), source.indexOf("const sectors: Family[]"));
  return [...block.matchAll(/\{\s*label:\s*"([^"]+)",\s*triggers:\s*\[[^\]]*\],\s*titles:\s*\[([^\]]*)\]\s*\}/g)].map((m) => ({
    label: m[1],
    titles: [...m[2].matchAll(/"([^"]+)"/g)].map((t) => t[1]),
  }));
}
// Levels by title words, matched the way the product matches families (word-start prefixes).
const LEVELS = [
  { label: "Intern or graduate", titles: ["intern", "graduate", "apprentice", "trainee", "entry", "placement"] },
  { label: "Junior", titles: ["junior", "jr", "associate"] },
  { label: "Senior", titles: ["senior", "sr"] },
  { label: "Lead or principal", titles: ["lead", "principal", "staff"] },
  { label: "Head or director", titles: ["head", "director", "vp", "vice president", "chief"] },
];

/* ---------- Cities collected from public job boards (collect.mjs) ---------- */
let worldList = null;
async function world() {
  if (worldList) return worldList;
  try {
    worldList = JSON.parse(await fs.readFile(path.join(here, "data/world-cities.json"), "utf8"));
  } catch {
    worldList = { cities: [] };
  }
  const age = (Date.now() - Date.parse(worldList.builtAt ?? 0)) / 864e5;
  if (age > 1) console.warn(`The US, Indian and European cities were collected ${Math.floor(age)} days ago. Run collect.mjs to refresh them.`);
  return worldList;
}
const isWorld = async (id) => (await world()).cities.some((c) => c.id === id);
let worldSources = null;
async function worldSource(id) {
  worldSources ??= JSON.parse(await fs.readFile(path.join(here, ".cache/world/sources.json"), "utf8").catch(() => "{}"));
  return worldSources[id] ?? null;
}
const unescapeHtml = (s) => String(s ?? "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
/** An open role's text from its board: cached by collect.mjs, or read once and cached. */
async function worldDetail(id) {
  const src = await worldSource(id);
  if (!src) return { locked: true };
  const file = path.join(here, ".cache/world/text", `${id}.json`);
  let text = null;
  try {
    text = JSON.parse(await fs.readFile(file, "utf8"));
  } catch {
    if (src.provider === "greenhouse") {
      const r = await fetch(`https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(src.slug)}/jobs/${encodeURIComponent(src.jobId)}`, { signal: AbortSignal.timeout(15000) });
      if (r.ok) text = { description: unescapeHtml((await r.json()).content), excerpt: "" };
    } else if (src.provider === "smartrecruiters") {
      const r = await fetch(`https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(src.slug)}/postings/${encodeURIComponent(src.jobId)}`, { signal: AbortSignal.timeout(15000) });
      if (r.ok) {
        const sections = (await r.json()).jobAd?.sections ?? {};
        text = { description: ["jobDescription", "qualifications", "additionalInformation"].map((k) => sections[k]?.text ?? "").join("\n"), excerpt: "" };
      }
    }
    text ??= { description: "", excerpt: "" };
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, JSON.stringify(text));
  }
  return { id, description: text.description ?? "", excerpt: text.excerpt ?? "", salary_min: text.salary_min ?? null, salary_max: text.salary_max ?? null, currency: text.currency ?? null, status: "open" };
}

/* ---------- City index ---------- */
const cache = new Map();
async function buildCity(city) {
  const [all, fams, pulse] = await Promise.all([
    allPages({ city }),
    families(),
    upstreamJson(`/api/catalogue?${qs({ pulse: "1", city })}`).catch(() => null),
  ]);
  const tag = async (groups) => {
    const out = new Map();
    // Two at a time: gentle on the live site, quick enough for a review.
    let next = 0;
    const worker = async () => {
      while (next < groups.length) {
        const index = next++;
        const items = await allPages({ city, roles: JSON.stringify(groups[index].titles.slice(0, 16)) }).catch(() => []);
        for (const item of items) out.set(item.id, [...(out.get(item.id) ?? []), index]);
      }
    };
    await Promise.all([worker(), worker()]);
    return out;
  };
  const familyTags = await tag(fams);
  const levelTags = await tag(LEVELS);
  const roles = all.map((r) => {
    const office = r.offices?.find((o) => o.city_id === city) ?? r.offices?.[0] ?? null;
    return {
      id: r.id,
      title: r.title,
      locked: !!r.locked,
      team: r.team,
      workplace: r.workplace,
      seniority: r.seniority,
      scope: r.location_scope ?? "city",
      where: r.location_label ?? "",
      posted: r.posted_precision === "unknown" ? null : r.published_at,
      seen: r.first_seen_at ?? null,
      url: r.source_url || "",
      payMin: r.salary_min,
      payMax: r.salary_max,
      currency: r.currency,
      // The product orders families from specific to general, so the first tag is the best fit.
      families: (familyTags.get(r.id) ?? []).sort((a, b) => a - b),
      level: (levelTags.get(r.id) ?? []).sort((a, b) => b - a)[0] ?? -1,
      company: {
        id: r.company?.id,
        name: r.company?.name,
        website: r.company?.website ?? "",
        careers: r.company?.careers_url ?? "",
        sponsor: r.company?.sponsor?.name ? r.company.sponsor : null,
        locked: String(r.company?.id ?? "").startsWith("lk-"),
      },
      office: office
        ? { id: office.id, lat: office.lat, lng: office.lng, area: office.area, precision: office.location_precision }
        : null,
    };
  });
  return {
    city,
    builtAt: new Date().toISOString(),
    live: true,
    families: fams.map((f) => f.label),
    levels: LEVELS.map((l) => l.label),
    pulse,
    roles,
  };
}
// Live UK cities: the dated snapshot answers at once and the live catalogue is read in the
// background, so a slow upstream never holds the page (it once took minutes to time out).
const building = new Map();
function refresh(id) {
  if (building.has(id)) return building.get(id);
  const job = buildCity(id)
    .then(async (data) => {
      cache.set(id, { at: Date.now(), data });
      // A dated public snapshot for offline review. Excerpts and descriptions are never in it.
      await fs.writeFile(path.join(here, `data/snapshot-roles-${id}.json`), JSON.stringify({ ...data, live: false }));
      return data;
    })
    .catch((error) => {
      console.warn(`Live catalogue unavailable for ${id} (${error.message}); the snapshot stays.`);
      return null;
    })
    .finally(() => building.delete(id));
  building.set(id, job);
  return job;
}
/** Everywhere: every city's roles in one list, each tagged with its city (7 December 2026: EzJobs
 *  is a global job search). A company with roles in two cities appears once per city's source. */
async function everywhere() {
  const hit = cache.get("world");
  if (hit && Date.now() - hit.at < 5 * 60e3) return hit.data;
  const list = (await cities()).cities;
  const parts = await Promise.all(list.map((c) => city(c.id).then((d) => [c, d], () => [c, null])));
  const first = parts.find(([, d]) => d)?.[1];
  const roles = [];
  const seen = new Map();
  for (const [c, d] of parts) {
    if (!d) continue;
    for (const r of d.roles) {
      // A posting that names two cities is listed once, in the first, and still counts for
      // every city it names (alsoIn), so a city's count matches its bubble on the globe.
      const kept = seen.get(r.id);
      if (kept) {
        if (kept.cityId !== c.id && !kept.alsoIn.includes(c.id)) kept.alsoIn.push(c.id);
        continue;
      }
      const row = { ...r, cityId: c.id, cityLabel: c.short ?? c.label, cityCountry: c.country, cityCurrency: c.currency, alsoIn: [] };
      seen.set(r.id, row);
      roles.push(row);
    }
  }
  roles.sort((a, b) => Date.parse(b.posted ?? b.seen ?? 0) - Date.parse(a.posted ?? a.seen ?? 0));
  const data = { city: "world", builtAt: new Date().toISOString(), live: false, world: true, families: first?.families ?? [], levels: first?.levels ?? [], pulse: null, roles };
  cache.set("world", { at: Date.now(), data });
  return data;
}
async function city(id) {
  if (id === "world") return everywhere();
  const hit = cache.get(id);
  if (hit && Date.now() - hit.at < 10 * 60e3) return hit.data;
  const snapshot = await fs.readFile(path.join(here, `data/snapshot-roles-${id}.json`), "utf8").then(JSON.parse, () => null);
  if (await isWorld(id)) {
    if (!snapshot) throw new Error(`no snapshot for ${id}`);
    cache.set(id, { at: Date.now(), data: snapshot });
    return snapshot;
  }
  if (snapshot) {
    cache.set(id, { at: Date.now() - 9 * 60e3, data: hit?.data ?? snapshot });
    refresh(id);
    return hit?.data ?? snapshot;
  }
  const data = await refresh(id);
  if (!data) throw new Error(`no data for ${id}`);
  return data;
}

/* ---------- Open role details (never written into the repository) ---------- */
const detailDir = path.join(here, ".cache/details");
async function detail(id) {
  if (id.startsWith("w-") || ((await worldSource(id)) && !id.startsWith("lk-"))) return worldDetail(id);
  const file = path.join(detailDir, `${id}.json`);
  try {
    return JSON.parse(await fs.readFile(file, "utf8"));
  } catch {
    /* Not cached yet. */
  }
  const response = await upstream(`/api/catalogue?${qs({ id })}`);
  if (response.status === 402) return { locked: true };
  if (!response.ok) throw Object.assign(new Error(`upstream ${response.status}`), { status: response.status });
  const role = await response.json();
  const kept = {
    id: role.id,
    description: role.description ?? null,
    excerpt: role.excerpt ?? "",
    salary_min: role.salary_min,
    salary_max: role.salary_max,
    currency: role.currency,
    status: role.status,
  };
  await fs.mkdir(detailDir, { recursive: true });
  await fs.writeFile(file, JSON.stringify(kept));
  return kept;
}
const warming = new Map();
async function details(id) {
  if (id === "world") {
    // Every city in turn, two at a time, so the live catalogue is not hammered.
    const list = (await cities()).cities;
    const out = {};
    for (let i = 0; i < list.length; i += 2) for (const part of await Promise.all(list.slice(i, i + 2).map((c) => details(c.id).catch(() => ({}))))) Object.assign(out, part);
    return out;
  }
  const data = await city(id);
  const open = data.roles.filter((r) => !r.locked).map((r) => r.id);
  const out = {};
  let next = 0;
  const worker = async () => {
    while (next < open.length) {
      const rid = open[next++];
      try {
        out[rid] = await detail(rid);
      } catch {
        /* Skip a role that fails; the page says how many it read. */
      }
    }
  };
  await Promise.all(data.world ? [worker(), worker(), worker(), worker()] : [worker(), worker()]);
  return out;
}

/** Every city, for the city picker and the globe. */
async function cities() {
  const live = await upstreamJson("/api/catalogue?geographies=1")
    .then((list) => list.filter((c) => c.roles > 0).map((c) => ({ id: c.id, label: c.label, short: c.label, country: c.country_code ?? "GB", region: "United Kingdom", currency: "GBP", lat: c.lat, lng: c.lng, zoom: c.zoom, roles: c.roles, companies: c.companies, live: true })))
    .catch(() => [
      { id: "london", label: "London", short: "London", country: "GB", region: "United Kingdom", currency: "GBP", lat: 51.518, lng: -0.111, zoom: 13.6, live: true },
      { id: "manchester", label: "Manchester", short: "Manchester", country: "GB", region: "United Kingdom", currency: "GBP", lat: 53.4808, lng: -2.2426, zoom: 13, live: true },
    ]);
  const w = await world();
  return { builtAt: w.builtAt ?? null, cities: [...live, ...w.cities.map((c) => ({ ...c, live: false }))] };
}

/* ---------- HTTP ---------- */
function send(res, status, body, type = mime[".json"], cacheControl = "no-store") {
  res.writeHead(status, { "Content-Type": type, "Cache-Control": cacheControl });
  res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

http
  .createServer(async (req, res) => {
    try {
      const url = new URL(req.url, "http://localhost");
      if (req.method !== "GET") return send(res, 405, {});
      // The public, read-only endpoints the free product already serves.
      if (url.pathname === "/api/logo" || url.pathname === "/api/catalogue") {
        const response = await upstream(url.pathname + url.search);
        const body = Buffer.from(await response.arrayBuffer());
        return send(res, response.status, body, response.headers.get("content-type") ?? "application/octet-stream", url.pathname === "/api/logo" ? "public, max-age=86400" : "no-store");
      }
      if (url.pathname === "/proto/cities") return send(res, 200, await cities());
      if (url.pathname === "/proto/roles") {
        const id = url.searchParams.get("city") ?? "london";
        if (!CITY.test(id)) return send(res, 400, { error: "city" });
        return send(res, 200, await city(id));
      }
      if (url.pathname === "/proto/detail") {
        const id = url.searchParams.get("id") ?? "";
        if (!ID.test(id)) return send(res, 400, { error: "id" });
        const role = await detail(id);
        return send(res, role.locked ? 402 : 200, role);
      }
      if (url.pathname === "/proto/details") {
        const id = url.searchParams.get("city") ?? "london";
        if (!CITY.test(id)) return send(res, 400, { error: "city" });
        if (!warming.has(id)) warming.set(id, details(id).finally(() => setTimeout(() => warming.delete(id), 60e3)));
        return send(res, 200, await warming.get(id));
      }
      if (url.pathname === "/data/logo-domains.json") {
        const source = await fs.readFile(path.join(repo, "src/data/logoDomains.ts"), "utf8");
        const pairs = Object.fromEntries([...source.matchAll(/^\s*"([^"]+)":\s*"([^"]+)",?$/gm)].map((m) => [m[1], m[2]]));
        return send(res, 200, pairs);
      }
      // Product paths: the page for each, with the id read from the path by the page itself.
      const PATHS = [
        [/^\/(?:map|company)?\/?$/, "/app.html"],
        [/^\/company\/[a-z0-9-]{1,180}\/?$/, "/company.html"],
        [/^\/job\/[a-z0-9-]{1,180}\/?$/, "/role.html"],
        [/^\/salaries\/?$/, "/salaries.html"],
        [/^\/report\/?$/, "/report.html"],
        [/^\/review\/?$/, "/index.html"],
      ];
      const page = PATHS.find(([re]) => re.test(url.pathname));
      let route = page ? page[1] : decodeURIComponent(url.pathname);
      let root = here;
      for (const [prefix, dir] of Object.entries(roots))
        if (route.startsWith(prefix)) {
          root = dir;
          route = route.slice(prefix.length - 1);
          break;
        }
      if (route.startsWith("/.cache") || route.endsWith(".mjs")) return send(res, 404, "Not found", "text/plain");
      const file = path.resolve(root, "." + route);
      if (!file.startsWith(root + path.sep) && file !== root) return send(res, 403, "Forbidden", "text/plain");
      const data = await fs.readFile(file);
      return send(res, 200, data, mime[path.extname(file)] ?? "application/octet-stream");
    } catch (error) {
      if (error.code === "ENOENT") return send(res, 404, "Not found", "text/plain");
      console.warn(error.message);
      return send(res, 502, { error: "The live catalogue could not be reached." });
    }
  })
  .listen(PORT, "127.0.0.1", () => console.log(`EzJobs prototype (6 December 2026): http://127.0.0.1:${PORT}`));
