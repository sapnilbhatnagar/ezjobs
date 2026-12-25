// The job index: roles from employers and career sites outside the live catalogue. It answers in the
// catalogue's own shape. Each list is complete without the other, so one can fail on its own.
import { searchWords, titleHas } from "../../shared/jobIndex/words";
import { DEFAULT_POSTED, FRESH_DAYS, OLDEST_POSTED } from "../../shared/postingWindows";
import { sessionFor, ServiceError } from "./backend";
import type { CataloguePage, CatalogueRole } from "./catalogueTypes";
import { isIndexRole } from "./shortlist";
import type { Geography } from "./useCatalogue";

export const indexEdge = import.meta.env.VITE_JOB_INDEX_URL || "https://ezjobs-index.sapnilbhatnagar07.workers.dev";
export type RankedRole = CatalogueRole & { rank?: number };
type Token = () => Promise<string | undefined>;

async function read<T>(path: string, signal?: AbortSignal, token?: string, budget = 4000): Promise<T | null> {
  // The page asks for its first list before the app has loaded.
  signal?.throwIfAborted();
  const waiting = !token && typeof window !== "undefined" ? window.ezJobsFirst : undefined;
  const first = waiting?.get(path.slice(1));
  if (first) {
    const early = await first;
    signal?.throwIfAborted();
    waiting?.delete(path.slice(1));
    if (early) return (await early.json()) as T;
  }
  const limit = AbortSignal.timeout(budget);
  const response = await fetch(indexEdge + path, {
    credentials: "omit", referrerPolicy: "no-referrer", redirect: "error",
    signal: signal ? AbortSignal.any([signal, limit]) : limit,
    headers: token ? { Authorization: "Bearer " + token } : undefined,
  });
  if (response.status === 404) return null;
  if (!response.ok) throw Error("index_unavailable");
  return (await response.json()) as T;
}

/** Only the options the index understands leave the browser. Everything else returns no roles there. */
const known = ["city", "country", "query", "roles", "team", "workplace", "company", "min_salary", "senior_only", "sponsor_only", "tech_only", "since", "posted_days", "sort", "facets", "limit", "cursor", "sector", "stage", "located_only", "access", "employers"];
export function indexQuery(params: Record<string, unknown>) {
  const query = new URLSearchParams();
  for (const key of known) {
    const value = params[key];
    if (value === undefined || value === null || value === "" || value === false) continue;
    query.set(key, key === "posted_days" && Number(value) < 1 ? "hour" : typeof value === "object" ? JSON.stringify(value) : String(value));
  }
  return query.toString();
}
export async function indexPage(params: Record<string, unknown>, signal?: AbortSignal, token?: Token) {
  const page = await read<CataloguePage>("/roles?" + indexQuery(params), signal, params.access === "full" ? await token?.() : undefined);
  page?.items.forEach(remember);
  return page;
}
export async function indexRole(id: string, access?: "full", signal?: AbortSignal, token?: Token) {
  const role = await read<CatalogueRole>(`/role/${id}${access ? "?access=full" : ""}`, signal, access ? await token?.() : undefined, 8000);
  if (role) remember(role);
  return role;
}

// A guest's saved role has to outlive the advert, so the browser keeps its own copy of the few
// roles someone has saved or tracked. Signed-in accounts keep theirs on the server.
const KEPT = "ezjobs.kept-roles", DAY = 86400000;
const seen = new Map<string, CatalogueRole>();
const remember = (role: CatalogueRole) => { if (seen.size > 2000) seen.clear(); seen.set(role.id, { ...seen.get(role.id), ...role, excerpt: role.excerpt || seen.get(role.id)?.excerpt || "" }); };
export function keptRoles(): Record<string, CatalogueRole> {
  try {
    const kept = JSON.parse(localStorage.getItem(KEPT) ?? "{}");
    return kept && typeof kept === "object" && !Array.isArray(kept) ? kept : {};
  } catch { return {}; }
}
export function keepLocally(ids: Iterable<string>) {
  const wanted = [...new Set(ids)].filter(isIndexRole), before = keptRoles(), after: Record<string, CatalogueRole> = {};
  for (const id of wanted.slice(-500)) { const role = seen.get(id) ?? before[id]; if (role) after[id] = role; }
  const next = JSON.stringify(after);
  if (next !== JSON.stringify(before)) localStorage.setItem(KEPT, next);
}
/** Stores a role in the signed-in account before it is saved or tracked there. Safe to repeat. */
const stored = new Set<string>();
export async function keepInAccount(id: string, userId: string) {
  const key = userId + ":" + id;
  if (stored.has(key)) return;
  const session = await sessionFor(userId);
  const response = await fetch("/api/account", {
    method: "POST", signal: AbortSignal.timeout(20000), body: JSON.stringify({ keep: id }),
    headers: { "Content-Type": "application/json", ...(session ? { Authorization: "Bearer " + session.access_token } : {}) },
  });
  // The workspace gives up on the final codes and keeps trying after any other.
  if (!response.ok) throw new ServiceError(((await response.json().catch(() => null)) as { error?: string } | null)?.error ?? "This change could not be saved.",
    ({ 400: "22023", 402: "42501", 404: "P0002", 429: "22023" } as Record<number, string>)[response.status] ?? String(response.status));
  stored.add(key);
}
/** Saved roles, from the index while they are listed and from this browser afterwards. */
export async function savedIndexRoles(ids: string[], access?: "full", signal?: AbortSignal, token?: Token): Promise<CatalogueRole[]> {
  const kept = keptRoles(), found = new Map<string, CatalogueRole>(), bearer = access ? await token?.() : undefined;
  const answered = new Set<string>();
  for (let at = 0; at < ids.length && at < 500; at += 20) {
    const batch = ids.slice(at, at + 20);
    try {
      const page = await read<CatalogueRole[]>(`/roles?ids=${encodeURIComponent(JSON.stringify(batch))}${access ? "&access=full" : ""}`, signal, bearer, 8000);
      if (!Array.isArray(page)) continue;
      for (const role of page) { remember(role); found.set(role.id, role); }
      for (const id of batch) answered.add(id);
    } catch (error) { if (signal?.aborted) throw error; }
  }
  return ids.flatMap((id) => {
    const role = found.get(id) ?? kept[id];
    if (!role) return [];
    // For 21 days a role leaves the index only when its employer takes it down. An older one also leaves
    // when the employer's list was not confirmed lately, so its absence says nothing.
    const gone = answered.has(id) && !found.has(id) && Date.now() - Date.parse(role.published_at) < FRESH_DAYS * DAY;
    return [gone ? { ...role, status: "closed" as const } : role];
  });
}

export interface Source { rows: RankedRole[]; next: CataloguePage["next_cursor"] }
/** Joins two lists that are already in order, without changing the order of either. */
export function interleave(live: Source, wide: Source, limit: number, rank: (role: RankedRole) => number) {
  const items: RankedRole[] = [], shown = new Set<string>();
  let a = 0, b = 0;
  while (items.length < limit) {
    const x = live.rows[a], y = wide.rows[b];
    // A list with more pages but nothing loaded could still hold the next role.
    if ((!x && live.next) || (!y && wide.next) || (!x && !y)) break;
    const role = !y || (x && rank(x) >= rank(y)) ? (a++, x!) : (b++, y);
    if (!shown.has(role.id)) { shown.add(role.id); items.push(role); }
  }
  return { items, live: { ...live, rows: live.rows.slice(a) }, wide: { ...wide, rows: wide.rows.slice(b) } };
}
/** The live search ranks by pay, or title matches first and then newest. The index sends its own rank. */
export function ranking(sort?: string, query?: string) {
  const words = sort === "salary" ? [] : searchWords(query ?? "");
  return (role: RankedRole) => role.rank ?? (sort === "salary" ? role.salary_min || -1 : Date.parse(role.published_at) / 1000 + (titleHas(role.title, words) ? 1e10 : 0));
}
const add = (a: Record<string, number> = {}, b: Record<string, number> = {}) => {
  const out = { ...a };
  for (const [key, value] of Object.entries(b)) out[key] = (out[key] ?? 0) + value;
  return out;
};
/** Totals and filter counts for both lists together. No role is in both. */
export function sumPages(live: CataloguePage | null, wide: CataloguePage | null): Pick<CataloguePage, "total" | "companies" | "today" | "facets"> {
  const facets = [live?.facets, wide?.facets].filter((f) => !!f), own = live?.facets?.posted;
  return {
    total: (live?.total ?? 0) + (wide?.total ?? 0),
    companies: live && live.companies == null ? undefined : (live?.companies ?? 0) + (wide?.companies ?? 0),
    today: live && live.today == null ? undefined : (live?.today ?? 0) + (wide?.today ?? 0),
    // The live catalogue has nothing older than 45 days, so all of its roles are part of six months.
    facets: facets.length ? { posted: add(add(own, wide?.facets?.posted), { [OLDEST_POSTED]: own?.[DEFAULT_POSTED] ?? 0 }), work: add(live?.facets?.work, wide?.facets?.work), hours: add(live?.facets?.hours, wide?.facets?.hours), industry: add(live?.facets?.industry, wide?.facets?.industry) } : live?.facets,
  };
}

/** What the index adds to the map for one place and set of filters. */
export interface IndexAtlas {
  total: number; companies: number;
  cities: [id: string, country: string, roles: number, companies: number][];
  countries: [code: string, lat: number | null, lng: number | null, roles: number, companies: number][];
  employers: [id: string, name: string, site: string, roles: number][];
}
export const indexAtlas = (params: Record<string, unknown>, signal?: AbortSignal) => read<IndexAtlas>("/atlas?" + indexQuery(params), signal, undefined, 6000);

/** Towns and countries the index covers, joined to the catalogue's own cities. */
export interface Places { countries: { code: string; name: string; roles: number; tech?: number }[]; cities: { id: string; label: string; country_code: string; lat: number; lng: number; roles: number; tech?: number }[] }
let places: Promise<Places | null> | undefined;
export function indexPlaces() {
  return places ??= read<Places>("/places").catch(() => { places = undefined; return null; });
}
type Scope = Pick<Geography, "country" | "country_code" | "roles" | "tech"> & { id: string };
/** Without a count from both sides there is no number to show. */
const techOf = (own: { tech?: number } | undefined, extra: { tech?: number }) => (extra.tech === undefined || (own && own.tech === undefined) ? undefined : (own?.tech ?? 0) + extra.tech);
export function joinPlaces(own: { cities: Geography[]; regional: Scope[] }, extra: Places) {
  const names = new Map(extra.countries.map((c) => [c.code, c.name])), known = new Map(own.cities.map((c) => [c.id, c])), more = new Map<string, (typeof extra.cities)[number]>(), added = new Map<string, Geography>();
  for (const c of extra.cities) {
    const mine = known.get(c.id);
    if (mine?.country_code === c.country_code) more.set(c.id, c);
    // A second town with the same address elsewhere is found by its country or by typing its name.
    else if (!mine && !added.has(c.id)) added.set(c.id, { ...c, country: names.get(c.country_code) ?? c.country_code, timezone: "", currency: "", zoom: 11, unmapped: true });
  }
  const mapped = new Set(own.cities.map((c) => c.country_code)), regions = new Map(own.regional.map((c) => [c.country_code, c]));
  return {
    cities: [...own.cities.map((c) => { const also = more.get(c.id); return also ? { ...c, roles: (c.roles ?? 0) + also.roles, tech: techOf(c, also) } : c; }), ...added.values()].sort((a, b) => (b.roles ?? 0) - (a.roles ?? 0)),
    // A country with mapped cities is counted by its cities, as before.
    regional: [...own.regional.filter((c) => !names.has(c.country_code)), ...extra.countries.filter((c) => !mapped.has(c.code)).map((c) => ({ id: "country:" + c.code, country: c.name, country_code: c.code, roles: (regions.get(c.code)?.roles ?? 0) + c.roles, tech: techOf(regions.get(c.code), c) })),
      ...own.regional.filter((c) => names.has(c.country_code) && mapped.has(c.country_code))],
  };
}
