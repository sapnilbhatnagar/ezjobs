// The Job List's second source. Takes the same options as /api/catalogue and answers in the same
// shape, so the browser can merge both. Only roles the live catalogue does not hold are returned.
import { CITY_ALIASES } from "../../server/cityAliases.ts";
import { levelOf, PRECISION, precisionOf, SENIOR, SPONSOR, teamOf, TEAMS, WORK, workOf, FREE, type RecordRow } from "../../shared/jobIndex/codec.ts";
import { isLand } from "../../shared/jobIndex/reach.ts";
import type { Filter, JobIndex } from "../../shared/jobIndex/engine.ts";
import { fold, searchWords } from "../../shared/jobIndex/words.ts";
import { postedParam, POSTED_WINDOWS } from "../../shared/postingWindows.ts";

const HOUR = 3600, DAY = 86400;
/** Questions this index cannot answer truthfully get no roles, never unfiltered ones. */
const unanswered = ["sector", "stage", "west", "south", "east", "north"];
export const EMPTY = Symbol("no roles");

/** A catalogue city also covers its suburbs and other spellings, as its own search does. */
function cityPlaces(ix: JobIndex, id: string, country?: string) {
  const near = (CITY_ALIASES[id] ?? []).map((name) => { const [town, region] = name.split(","); return [fold(town.trim()), region?.trim()] as const; });
  const own = ix.head.places.filter(([, slug]) => slug === id), lands = new Set((country ? own.filter(([land]) => ix.head.countries[land][0] === country) : own).map(([land]) => land));
  const out = new Set<number>();
  ix.head.places.forEach(([land, slug, name, region], i) => { if (slug && lands.has(land) && (slug === id || near.some(([town, state]) => town === fold(name) && (!state || state === region)))) out.add(i); });
  return out;
}

/** null = an invalid request, EMPTY = a valid question this index has nothing for. */
export function searchFilter(ix: JobIndex, p: URLSearchParams): Filter | typeof EMPTY | null {
  const f: Filter = { wide: true }, city = p.get("city") ?? "world", query = p.get("query") ?? "", now = Date.now() / 1000;
  if (query.length > 160 || !/^(?:[a-z0-9-]{1,80}|country:[A-Z]{2})$/.test(city)) return null;
  if (unanswered.some((key) => p.has(key)) || p.get("located_only") === "true") return EMPTY;
  if (city.startsWith("country:")) { const land = ix.byCode.get(city.slice(8)); if (land === undefined) return EMPTY; f.country = land; }
  else if (city !== "world") { f.places = cityPlaces(ix, city, p.get("country") ?? undefined); if (!f.places.size) return EMPTY; }
  if (p.has("roles")) {
    let roles: unknown;
    try { roles = JSON.parse(p.get("roles")!); } catch { return null; }
    if (!Array.isArray(roles) || roles.length > 16 || roles.some((r) => typeof r !== "string" || !/^[a-z0-9][a-z0-9 &-]{0,40}$/.test(r))) return null;
    f.prefixes = roles;
  }
  const words = searchWords(query);
  if (words.length) f.words = words;
  else if (query.trim() && !f.prefixes) return EMPTY;
  const team = p.get("team");
  if (team) { const at = TEAMS.indexOf(team as "Design"); if (at < 1) return EMPTY; f.team = at; }
  const company = p.get("company");
  if (company) { const at = ix.byCompany.get(company); if (at === undefined) return EMPTY; f.company = at; }
  if (p.get("senior_only") === "true") f.senior = true;
  if (p.get("sponsor_only") === "true") f.sponsor = true;
  const pay = Number(p.get("min_salary") ?? 0);
  if (!Number.isFinite(pay)) return null;
  if (pay > 0) f.minPay = pay;
  if (p.has("since")) { const at = Date.parse(p.get("since")!) / 1000; if (!(at > now - 21 * DAY - HOUR) || at > now) return null; f.since = at; f.dated = true; }
  return f;
}

/** The same age bands as the catalogue. Undated roles only count from 21 days. */
const bands = [0, 1, 3, 7, 14, 21, 30, 45], limits = [HOUR, DAY, 3 * DAY, 7 * DAY, 14 * DAY, 21 * DAY];
function band(age: number, precision: number) {
  if (precision === 2) return age <= limits[5] ? 5 : -1;
  for (let i = precision === 0 ? 0 : 1; i < limits.length; i++) if (age <= limits[i]) return i;
  return -1;
}
const iso = (s: number) => new Date(s * 1000).toISOString();

export type Records = (rows: number[]) => Promise<Map<number, RecordRow>>;
/** One page of roles. "full" is true only after a pass has been checked. */
export async function roleList(ix: JobIndex, filter: Filter | typeof EMPTY, p: URLSearchParams, records: Records, full = false, now = Date.now() / 1000) {
  const limit = Number(p.get("limit") ?? 40), window = p.get("posted_days"), chosen = window ? POSTED_WINDOWS.find((w) => postedParam(w.days) === window) : undefined, sort = p.get("sort") ?? "recent";
  if (!Number.isInteger(limit) || limit < 1 || limit > 100 || (window && !chosen) || !["recent", "salary"].includes(sort)) return null;
  const work = p.get("workplace") ?? "", facets = p.get("facets") === "true" && !p.has("cursor");
  const empty = { items: [] as unknown[], total: 0, companies: 0, today: 0, next_cursor: null as null | { score: number; id: string }, facets: undefined as unknown };
  if (filter === EMPTY || (work && !WORK.slice(1).includes(work as "Remote"))) return empty;
  const { posted, flags, company, payMin } = ix.c, most = !window || !chosen || chosen.days >= 45 ? 7 : bands.indexOf(chosen.days < 1 ? 0 : chosen.days);
  const byBand = new Array<number>(8).fill(0), byWork: Record<string, number> = { "": 0, Remote: 0, Hybrid: 0, "On-site": 0 }, hours: Record<number, number> = {}, firms = new Set<number>();
  let rows: number[] = [], today = 0;
  for (const i of ix.select(filter)) {
    const precision = precisionOf(flags[i]), age = now - posted[i], b = band(age, precision), kind = WORK[workOf(flags[i])], fits = !work || kind === work;
    if (b < 0 || age < 0) continue;
    if (fits) byBand[b]++;
    if (b <= most) { byWork[""]++; if (kind in byWork) byWork[kind]++; }
    if (!fits || b > most) continue;
    rows.push(i); firms.add(company[i]);
    if (precision !== 2) { if (age <= DAY) today++; const hour = Math.floor(posted[i] / HOUR); hours[hour] = (hours[hour] ?? 0) + 1; }
  }
  // The same order as the live search: by pay, or title matches first and then newest.
  const titled = sort === "recent" && filter.words?.length ? ix.titled(filter.words) : null;
  const total = rows.length, score = (i: number) => (sort === "salary" ? payMin[i] * 100 || -1 : posted[i] + (titled?.(i) ? 1e10 : 0));
  if (sort === "salary" || titled) rows.sort((a, b) => score(b) - score(a) || posted[b] - posted[a] || (ix.id(a) < ix.id(b) ? -1 : 1));
  // Employers the live catalogue already counts for this question are not counted twice.
  if (firms.size) for (const i of ix.select({ ...filter, wide: false })) if (!ix.isWide(i)) firms.delete(company[i]);
  if (p.has("cursor")) {
    let cursor: { score: number; id: string };
    try { cursor = JSON.parse(p.get("cursor")!); } catch { return null; }
    if (!cursor || !Number.isFinite(cursor.score) || typeof cursor.id !== "string" || cursor.id.length > 180) return null;
    // Continue after the last role shown. If a newer index dropped it, continue from its date or pay.
    const at = ix.find(cursor.id), from = at === null ? -1 : rows.indexOf(at);
    rows = from >= 0 ? rows.slice(from + 1) : rows.filter((i) => score(i) < cursor.score);
  }
  const page = rows.slice(0, limit), last = page.at(-1);
  let sum = 0;
  // A free role's card has its application link, so only those need their stored record.
  const kept = await records(page.filter((i) => full || flags[i] & FREE));
  return {
    items: page.map((i) => ({ ...publicRole(ix, i, kept.get(i) ?? null, full), excerpt: "", rank: score(i) })), total, companies: firms.size, today,
    next_cursor: rows.length > limit && last !== undefined ? { score: score(last), id: ix.id(last) } : null,
    facets: facets ? { posted: Object.fromEntries(bands.map((d, i) => [d ? String(d) : "hour", (sum += byBand[i])])), work: byWork, hours } : undefined,
  };
}

/** Towns and countries with roles outside the live catalogue, for the location picker. */
export function placeList(ix: JobIndex) {
  const { places, countries } = ix.wideCounts();
  return {
    countries: ix.head.countries.flatMap(([code, , name], i) => (countries[i] && isLand(code) ? [{ code, name, roles: countries[i] }] : [])),
    // Smaller towns are found by typing their name in the search field.
    cities: ix.head.places.flatMap(([land, slug, , , lat, lng], i) => (slug && places[i] >= 5 ? [{ id: slug, label: ix.placeName(i, false), country_code: ix.head.countries[land][0], lat, lng, roles: places[i] }] : []))
      .sort((a, b) => b.roles - a.roles).slice(0, 600),
  };
}

/** One role in the catalogue's shape. The advert's address appears only for a free role, or when
 * the caller has already proved a pass. */
export function publicRole(ix: JobIndex, i: number, record: RecordRow | null, full: boolean) {
  const g = ix.c.flags[i], [slug, name, , site] = ix.companyOf(i), pay = ix.pay(i), open = full || !!(g & FREE), country = ix.head.countries[ix.head.places[ix.placesOf(i)[0]][0]][0];
  return {
    id: ix.id(i), title: ix.title(i), team: TEAMS[teamOf(g)], department: "", workplace: WORK[workOf(g)] as string,
    seniority: g & SENIOR ? "Senior" : ["Not stated", "Internship", "Internship", "Graduate"][levelOf(g)],
    salary_min: pay?.min ?? null, salary_max: pay && pay.max > pay.min ? pay.max : null, currency: pay?.currency ?? null,
    published_at: iso(ix.c.posted[i]), posted_precision: PRECISION[precisionOf(g)], location_scope: "regional", listing_country: country, location_label: ix.label(i),
    source_url: open && record ? record[0] : "", fetched_at: iso(ix.head.at), status: "open", excerpt: record?.[1] ?? "", description: null, ...(open ? {} : { locked: true }),
    company: {
      id: slug, name, website: site ?? "", careers_url: null, sponsor: g & SPONSOR ? { name, town: null, rating: null, routes: null } : null,
      industry: "", stage: "", size: "", description: "", brand_color: "#f0f0ed", brand_ink: "#303634", mark: initials(name),
    },
    offices: [],
  };
}
const initials = (name: string) => { const words = name.replace(/[^\p{L}\p{N} ]/gu, " ").trim().split(/\s+/); return ((words[0]?.[0] ?? "") + (words.length > 1 ? words[1][0] : (words[0]?.[1] ?? ""))).toUpperCase(); };
