// The Job List's second source. Takes the same options as /api/catalogue and answers in the same
// shape, so the browser can merge both. Only roles the live catalogue does not hold are returned.
import { CITY_ALIASES, CITY_HOME } from "../../server/cityAliases.ts";
import { levelOf, PRECISION, precisionOf, SENIOR, SPONSOR, teamOf, TEAMS, TECH, WORK, workOf, FREE, type RecordRow } from "../../shared/jobIndex/codec.ts";
import { isLand } from "../../shared/jobIndex/reach.ts";
import type { Filter, JobIndex } from "../../shared/jobIndex/engine.ts";
import { fold, searchTerms } from "../../shared/jobIndex/words.ts";
import { DEFAULT_POSTED, OLDEST_POSTED } from "../../shared/postingWindows.ts";

const HOUR = 3600, DAY = 86400;
/** Questions this index cannot answer truthfully get no roles, never unfiltered ones. */
const unanswered = ["sector", "stage", "west", "south", "east", "north"];
export const EMPTY = Symbol("no roles");

/** A catalogue city also covers its suburbs and other spellings, as its own search does. */
export function cityPlaces(ix: JobIndex, id: string, country?: string) {
  const near = (CITY_ALIASES[id] ?? []).map((name) => { const [town, region] = name.split(","); return [fold(town.trim()), region?.trim()] as const; });
  const own = ix.head.places.filter(([, slug]) => slug === id), lands = new Set((country ? own.filter(([land]) => ix.head.countries[land][0] === country) : own).map(([land]) => land));
  const out = new Set<number>();
  ix.head.places.forEach(([land, slug, name, region], i) => { if (slug && lands.has(land) && (slug === id || near.some(([town, state]) => town === fold(name) && (!state || state === region)))) out.add(i); });
  return out;
}

/** null = an invalid request, EMPTY = a valid question this index has nothing for. */
export function searchFilter(ix: JobIndex, p: URLSearchParams): Filter | typeof EMPTY | null {
  // The site's own list adds the live catalogue's roles itself. The weekly job emails ask for everything at once.
  const f: Filter = p.get("all") === "true" ? {} : { wide: true }, city = p.get("city") ?? "world", query = p.get("query") ?? "", now = Date.now() / 1000;
  if (query.length > 160 || !/^(?:[a-z0-9-]{1,80}|country:[A-Z]{2})$/.test(city)) return null;
  if (unanswered.some((key) => p.has(key)) || p.get("located_only") === "true") return EMPTY;
  if (city.startsWith("country:")) { const land = ix.byCode.get(city.slice(8)); if (land === undefined) return EMPTY; f.country = land; }
  else if (city !== "world") { f.places = cityPlaces(ix, city, p.get("country") ?? CITY_HOME[city]); if (!f.places.size) return EMPTY; }
  if (p.has("roles")) {
    let roles: unknown;
    try { roles = JSON.parse(p.get("roles")!); } catch { return null; }
    if (!Array.isArray(roles) || roles.length > 16 || roles.some((r) => typeof r !== "string" || !/^[a-z0-9][a-z0-9 &-]{0,40}$/.test(r))) return null;
    f.prefixes = roles;
  }
  const { words, excluded } = searchTerms(query);
  if (excluded.length) f.excluded = excluded;
  const internship = /(?:^|\s)internships?(?:$|\s)/i.test(query.replace(/"[^"]*"/g, ""));
  const internRole = f.prefixes?.length === 1 && f.prefixes[0] === "intern";
  if (internship || internRole) {
    f.level = 1;
    if (internRole) delete f.prefixes;
    f.words = internship ? words.filter(w => w !== "internship") : words;
  } else if (words.length) f.words = words;
  else if (query.trim() && !f.prefixes && !excluded.length) return EMPTY;
  const team = p.get("team");
  if (team) { const at = TEAMS.indexOf(team as "Design"); if (at < 1) return EMPTY; f.team = at; }
  const company = p.get("company");
  if (company) { const at = ix.byCompany.get(company); if (at === undefined) return EMPTY; f.company = at; }
  if (p.get("senior_only") === "true") f.senior = true;
  if (p.get("sponsor_only") === "true") f.sponsor = true;
  if (p.get("tech_only") === "true") f.tech = true;
  const pay = Number(p.get("min_salary") ?? 0);
  if (!Number.isFinite(pay)) return null;
  if (pay > 0) f.minPay = pay;
  if (p.has("since")) { const at = Date.parse(p.get("since")!) / 1000; if (!(at > now - 21 * DAY - HOUR) || at > now) return null; f.since = at; f.dated = true; }
  return f;
}

/** The same age bands as the catalogue, and one for what only this index holds. Undated roles only count from 21 days. */
const bands = [0, 1, 3, 7, 14, 21, 30, DEFAULT_POSTED, OLDEST_POSTED], limits = bands.map((days) => days * DAY || HOUR), USUAL = bands.indexOf(DEFAULT_POSTED);
/** The oldest band a question asks for: the usual 45 days when it names none, and -1 when there is no such choice. */
const bandAsked = (p: URLSearchParams) => { const days = p.get("posted_days"); return days ? bands.findIndex((d) => (d ? String(d) : "hour") === days) : USUAL; };
function band(age: number, precision: number) {
  if (precision === 2) return age <= limits[5] ? 5 : -1;
  for (let i = precision === 0 ? 0 : 1; i < limits.length; i++) if (age <= limits[i]) return i;
  return -1;
}
const iso = (s: number) => new Date(s * 1000).toISOString();

export type Records = (rows: number[]) => Promise<Map<number, RecordRow>>;
/** One page of roles. "full" is true only after a pass has been checked. */
export async function roleList(ix: JobIndex, filter: Filter | typeof EMPTY, p: URLSearchParams, records: Records, full = false, now = Date.now() / 1000) {
  const limit = Number(p.get("limit") ?? 40), most = bandAsked(p), sort = p.get("sort") ?? "recent";
  if (!Number.isInteger(limit) || limit < 1 || limit > 100 || most < 0 || !["recent", "salary"].includes(sort)) return null;
  const work = p.get("workplace") ?? "", facets = p.get("facets") === "true" && !p.has("cursor");
  const empty = { items: [] as unknown[], total: 0, companies: 0, today: 0, next_cursor: null as null | { score: number; id: string }, facets: undefined as unknown };
  if (filter === EMPTY || (work && !WORK.slice(1).includes(work as "Remote"))) return empty;
  const { posted, flags, company, payMin } = ix.c, older = most > USUAL;
  const byBand = new Array<number>(bands.length).fill(0), byWork: Record<string, number> = { "": 0, Remote: 0, Hybrid: 0, "On-site": 0 }, hours: Record<number, number> = {}, firms = new Set<number>(), industry = { tech: 0, all: 0 };
  let rows: number[] = [], today = 0;
  // One pass finds matching employers in the live catalogue as well as the
  // extra jobs. A live role outside this filter cannot hide its employer.
  const live = new Set<number>();
  for (const i of ix.select({ ...filter, wide: false, tech: facets ? false : filter.tech, older: facets || older })) {
    const precision = precisionOf(flags[i]), age = now - posted[i], b = band(age, precision), kind = WORK[workOf(flags[i])], fits = !work || kind === work, tech = !!(flags[i] & TECH);
    if (b < 0 || age < 0) continue;
    if (filter.wide && !ix.isWide(i)) {
      if (fits && b <= most && (!filter.tech || tech)) live.add(company[i]);
      continue;
    }
    if (fits && b <= most) { industry.all++; if (tech) industry.tech++; }
    if (filter.tech && !tech) continue;
    if (fits) byBand[b]++;
    if (b <= most) { byWork[""]++; if (kind in byWork) byWork[kind]++; }
    if (!fits || b > most) continue;
    rows.push(i); firms.add(company[i]);
    if (precision !== 2) { if (age <= DAY) today++; const hour = Math.floor(posted[i] / HOUR); hours[hour] = (hours[hour] ?? 0) + 1; }
  }
  // The same order as the live search: by pay, or title matches first and then newest.
  const titled = sort === "recent" && filter.words?.length ? ix.titled(filter.words) : null;
  const total = rows.length, score = (i: number) => (sort === "salary" ? payMin[i] * 100 || -1 : posted[i] + (titled?.(i) ? 1e10 : 0));
  if (sort === "salary" || titled) rows.sort((a, b) => score(b) - score(a) || a - b);
  // Employers the live catalogue already counts for this question are not counted twice.
  for (const firm of live) firms.delete(firm);
  if (p.has("cursor")) {
    let cursor: { score: number; id: string };
    try { cursor = JSON.parse(p.get("cursor")!); } catch { return null; }
    if (!cursor || !Number.isFinite(cursor.score) || typeof cursor.id !== "string" || cursor.id.length > 180) return null;
    // Continue after the last role shown. If a newer index dropped it, continue from its date or pay.
    const at = ix.find(cursor.id) ?? (filter.wide ? null : ix.findLive(cursor.id)), from = at === null ? -1 : rows.indexOf(at);
    rows = from >= 0 ? rows.slice(from + 1) : rows.filter((i) => score(i) < cursor.score);
  }
  const page = rows.slice(0, limit), last = page.at(-1);
  let sum = 0;
  // A free role's card has its application link, so only those need their stored record.
  const kept = await records(page.filter((i) => full || flags[i] & FREE));
  return {
    items: page.map((i) => ({ ...publicRole(ix, i, kept.get(i) ?? null, full), excerpt: "", rank: score(i) })), total, companies: firms.size, today,
    next_cursor: rows.length > limit && last !== undefined ? { score: score(last), id: ix.id(last) } : null,
    facets: facets ? { posted: Object.fromEntries(bands.map((d, i) => [d ? String(d) : "hour", (sum += byBand[i])])), work: byWork, hours, industry } : undefined,
  };
}

/** Each place's town. A suburb counts as the catalogue city that covers it, as in a city search. */
const towns = new WeakMap<JobIndex, { of: Int32Array; places: number[] }>();
function townsOf(ix: JobIndex) {
  const ready = towns.get(ix);
  if (ready) return ready;
  const of = new Int32Array(ix.head.places.length).fill(-1), places: number[] = [], at = new Map<string, number>();
  ix.head.places.forEach(([land, slug], i) => {
    if (!slug) return;
    const key = land + "/" + slug;
    if (!at.has(key)) { at.set(key, places.length); places.push(i); }
    of[i] = at.get(key)!;
  });
  for (const id of Object.keys(CITY_ALIASES)) ix.head.countries.forEach(([code], land) => {
    const town = at.get(land + "/" + id);
    if (town !== undefined) for (const place of cityPlaces(ix, id, code)) of[place] = town;
  });
  const out = { of, places };
  towns.set(ix, out);
  return out;
}

/** What the map adds to the catalogue's own counts, for the same question the Job List asks. */
export function atlasCounts(ix: JobIndex, p: URLSearchParams, now = Date.now() / 1000) {
  const filter = searchFilter(ix, p), most = bandAsked(p), work = p.get("workplace") ?? "";
  if (!filter || most < 0) return null;
  const out = { total: 0, companies: 0, cities: [] as [id: string, country: string, roles: number, companies: number][], countries: [] as [code: string, lat: number | null, lng: number | null, roles: number, companies: number][], employers: [] as [id: string, name: string, site: string, roles: number][] };
  if (filter === EMPTY || (work && !WORK.slice(1).includes(work as "Remote"))) return out;
  const { posted, flags, company } = ix.c, { of, places } = townsOf(ix), firms = ix.head.companies.length;
  const roles = new Uint32Array(places.length), lands = new Uint32Array(ix.head.countries.length), byFirm = new Map<number, number>();
  // One number for each town or country and employer. Employers the catalogue already counts there are left out.
  const inTown = new Set<number>(), liveTown = new Set<number>(), inLand = new Set<number>(), liveLand = new Set<number>(), live = new Set<number>(), held = new Set<number>();
  for (const i of ix.select({ ...filter, wide: false, older: most > USUAL })) {
    const wide = ix.isWide(i), firm = company[i], age = now - posted[i], b = band(age, precisionOf(flags[i]));
    if (b < 0 || age < 0 || b > most || (work && WORK[workOf(flags[i])] !== work)) continue;
    const here = new Set<number>(), there = new Set<number>();
    for (const place of ix.placesOf(i)) {
      const land = ix.head.places[place][0];
      if (filter.country !== undefined && land !== filter.country) continue;
      there.add(land);
      if (of[place] >= 0) here.add(of[place]);
    }
    if (wide) { out.total++; byFirm.set(firm, (byFirm.get(firm) ?? 0) + 1); } else live.add(firm);
    for (const town of here) { (wide ? inTown : liveTown).add(town * firms + firm); if (wide) roles[town]++; else held.add(town); }
    for (const land of there) { (wide ? inLand : liveLand).add(land * firms + firm); if (wide) lands[land]++; }
  }
  const count = (all: Set<number>, known: Set<number>, size: number) => { const n = new Uint32Array(size); for (const key of all) if (!known.has(key)) n[Math.floor(key / firms)]++; return n; };
  for (const firm of byFirm.keys()) if (!live.has(firm)) out.companies++;
  if (p.get("employers") === "true") out.employers = [...byFirm].sort((a, b) => b[1] - a[1]).map(([firm, n]) => { const [slug, name, , site] = ix.head.companies[firm]; return [slug, name, site ?? "", n]; });
  if (filter.places) return out;
  const townFirms = count(inTown, liveTown, places.length), landFirms = count(inLand, liveLand, lands.length), busiest = new Map<number, number>(), listed = new Set(placeList(ix).cities.map((c) => c.country_code + "/" + c.id));
  for (let town = 0; town < places.length; town++) {
    if (!roles[town]) continue;
    const [land, slug] = ix.head.places[places[town]], code = ix.head.countries[land][0], best = busiest.get(land);
    if (best === undefined || roles[town] > roles[best]) busiest.set(land, town);
    if (held.has(town) || listed.has(code + "/" + slug)) out.cities.push([slug, code, roles[town], townFirms[town]]);
  }
  ix.head.countries.forEach(([code], land) => {
    if (!lands[land] || !isLand(code)) return;
    const at = busiest.has(land) ? ix.head.places[places[busiest.get(land)!]] : undefined;
    out.countries.push([code, at?.[4] ?? null, at?.[5] ?? null, lands[land], landFirms[land]]);
  });
  return out;
}

/** Towns and countries with roles outside the live catalogue, for the location picker. */
type PlaceList = { countries: { code: string; name: string; roles: number; tech: number }[]; cities: { id: string; label: string; country_code: string; lat: number; lng: number; roles: number; tech: number }[] };
const lists = new WeakMap<JobIndex, PlaceList>();
export function placeList(ix: JobIndex): PlaceList {
  const ready = lists.get(ix);
  if (ready) return ready;
  const { places, countries, techPlaces, techCountries } = ix.wideCounts(), code = (land: number) => ix.head.countries[land][0];
  // A city with suburbs is counted as its own search counts it.
  const count = (own: Uint32Array, tech?: true) => own.map((n, i) => { const [land, slug] = ix.head.places[i]; return slug && CITY_ALIASES[slug] ? ix.select({ wide: true, tech, places: cityPlaces(ix, slug, code(land)) }).length : n; });
  const roles = count(places), tech = count(techPlaces, true);
  const list: PlaceList = {
    countries: ix.head.countries.flatMap(([code, , name], i) => (countries[i] && isLand(code) ? [{ code, name, roles: countries[i], tech: techCountries[i] }] : [])),
    // Smaller towns are found by typing their name in the search field.
    cities: ix.head.places.flatMap(([land, slug, , , lat, lng], i) => (slug && roles[i] >= 5 ? [{ id: slug, label: ix.placeName(i, false), country_code: code(land), lat, lng, roles: roles[i], tech: tech[i] }] : []))
      .sort((a, b) => b.roles - a.roles).slice(0, 600),
  };
  lists.set(ix, list);
  return list;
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
