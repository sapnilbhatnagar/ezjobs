// Every public list the Directory can publish, and the rules that decide which ones exist.
// One address answers one question a person would ask. A list below its minimum size is not
// published at all, so a search engine never meets an empty or near-empty page.
import { families, familyBySlug } from "./titles.ts";
import type { Filter } from "./engine.ts";
import { ACROSS_EUROPE, HOMES, isLand, WORLD } from "./reach.ts";
import { levelOf, TEAMS, teamOf, workOf, reachBits, ENGLISH, RELOCATION, SPONSOR, VISA, type Columns, type Head } from "./codec.ts";

export type Kind = "all" | "country" | "state" | "city" | "team" | "remote" | "remoteTeam" | "hybrid" | "local" | "role" | "level" | "english" | "visa" | "relocation" | "sponsors" | "company" | "area" | "open";
/** Minimum roles and employers. Lists that already existed keep the size they had. */
export const MINIMUM: Record<Kind, [jobs: number, employers: number]> = {
  all: [1, 1], country: [3, 2], state: [15, 5], city: [5, 3], team: [10, 2], remote: [5, 2], remoteTeam: [15, 5], hybrid: [25, 5], local: [15, 2],
  role: [10, 4], level: [10, 4], english: [10, 4], visa: [5, 3], relocation: [15, 5], sponsors: [25, 10], company: [5, 1], area: [50, 20], open: [8, 4],
};
const levelSlugs = ["", "internships", "working-student-jobs", "graduate-jobs"];
const levelNames = ["", "internships", "working student jobs", "graduate and entry level jobs"];
/** Countries where an advert in English is worth a page of its own. */
export const ENGLISH_PAGES = new Set(["DE", "NL", "FR", "ES", "PT", "IT", "CH", "AT", "BE", "SE", "DK", "NO", "FI", "PL", "CZ", "HU", "RO", "GR", "LU", "EE", "LV", "LT", "BG", "SK", "SI", "HR"]);
/** Groups of countries people search by name. "In English" there means where another language is usual. */
export const AREAS: Record<string, { name: string; lands: ReadonlySet<string> }> = {
  europe: { name: "Europe", lands: new Set([...ENGLISH_PAGES, "GB", "IE", "CY", "MT", "IS", "LI", "MC", "AD", "SM", "AL", "BA", "ME", "MK", "RS", "XK", "UA", "MD", ACROSS_EUROPE]) },
};
const teamSlugs = TEAMS.map((t) => t.toLowerCase());
export const slugOf = (text: string) => text.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const stateSlug = (name: string) => slugOf(name);

/** Every list one role belongs to. The builder counts these, then applies the minimums. */
export function listsOf(i: number, c: Columns, head: Head): string[] {
  const g = c.flags[i], team = teamSlugs[teamOf(g)], work = workOf(g), level = levelOf(g), out = ["/jobs"];
  const roles = [c.family[i], c.family2[i]].filter(Boolean).map((f) => families[f - 1].slug);
  const add = (base: string, kinds: { team?: string; remote?: boolean; english?: boolean }) => {
    for (const r of roles) out.push(`${base}/role/${r}`);
    if (level) out.push(`${base}/${levelSlugs[level]}`);
    if (kinds.team) out.push(kinds.team);
    if (kinds.remote && work === 1) { out.push(`${base}/remote`); for (const r of roles) out.push(`${base}/remote/role/${r}`); }
    if (kinds.english && g & ENGLISH) { out.push(`${base}/english-speaking`); for (const r of roles) out.push(`${base}/english-speaking/role/${r}`); }
  };
  const offers = (base: string) => {
    if (g & VISA) { out.push(base + "/visa-sponsorship"); for (const r of roles) out.push(`${base}/visa-sponsorship/role/${r}`); }
    if (g & RELOCATION) { out.push(base + "/relocation-support"); for (const r of roles) out.push(`${base}/relocation-support/role/${r}`); }
  };
  add("/jobs", { team: team ? `/jobs/team/${team}` : undefined, remote: true });
  offers("/jobs");
  if (work === 1 && team) out.push(`/jobs/remote/${team}`);
  out.push("/jobs/company/" + head.companies[c.company[i]][0]);
  const countries = new Set<number>(), states = new Set<string>();
  // Remote roles by where the applicant lives: roles in that country, and roles open to its region or to everyone.
  if (work === 1) {
    const reach = reachBits(g), here = new Set<string>();
    for (let p = c.placeAt[i]; p < c.placeAt[i + 1]; p++) here.add(head.countries[head.places[c.place[p]][0]][0]);
    const open = Object.entries(HOMES).filter(([, h]) => reach & (WORLD | h.in) || here.has(h.code)).map(([slug]) => slug);
    if (reach & WORLD) open.push("worldwide");
    for (const slug of open) { out.push(`/jobs/remote/${slug}`); for (const r of roles) out.push(`/jobs/remote/${slug}/role/${r}`); }
  }
  for (let p = c.placeAt[i]; p < c.placeAt[i + 1]; p++) {
    const [country, city, , region] = head.places[c.place[p]], [code, land] = head.countries[country], base = "/jobs/" + land;
    if (!isLand(code)) { countries.add(country); continue; }
    if (!countries.has(country)) {
      countries.add(country);
      out.push(base);
      add(base, { team: team ? `${base}/team/${team}` : undefined, remote: true, english: ENGLISH_PAGES.has(code) });
      offers(base);
      if (code === "GB" && g & SPONSOR) { out.push(base + "/licensed-sponsors"); for (const r of roles) out.push(`${base}/licensed-sponsors/role/${r}`); }
    }
    if (code === "US" && region && head.regions[region] && !states.has(region)) {
      states.add(region);
      const at = `${base}/in/${stateSlug(head.regions[region])}`;
      out.push(at);
      for (const r of roles) out.push(`${at}/role/${r}`);
    }
    // Hong Kong is a city and its own market, so it has one list. Luxembourg and Singapore keep the two they always had.
    if (!city || (city === land && code === "HK")) continue;
    const at = `${base}/${city}`;
    out.push(at);
    add(at, { team: team ? `${at}/${team}` : undefined, english: ENGLISH_PAGES.has(code) });
    if (work === 2) out.push(at + "/hybrid");
  }
  const codes = [...countries].map((n) => head.countries[n][0]);
  for (const [slug, { lands }] of Object.entries(AREAS)) {
    if (!codes.some((c) => lands.has(c))) continue;
    out.push("/jobs/" + slug);
    add("/jobs/" + slug, { team: team ? `/jobs/${slug}/team/${team}` : undefined, remote: true, english: codes.some((c) => lands.has(c) && ENGLISH_PAGES.has(c)) });
    offers("/jobs/" + slug);
  }
  return [...new Set(out)];
}
export interface Spec {
  path: string; kind: Kind; filter: Filter;
  /** Reads after a number: "data analyst jobs in Dublin". */
  title: string;
  /** "in Dublin", or empty for the whole world. */
  where: string;
  /** What is being counted, without the place: "data analyst jobs". */
  what: string;
  parent: string; country?: number; place?: number; family?: number; area?: string;
  /** The country, by its address, whose people the remote roles are open to. "worldwide" for everyone. */
  home?: string;
  /** The same list in the Job List. */
  search: string;
}
// As people type them into a search box.
const brief: Record<string, string> = { GB: "the UK", US: "the US", AE: "the UAE", NL: "the Netherlands", PH: "the Philippines" };
export const inCountry = (code: string, name: string) => "in " + (brief[code] ?? name);

/** What an address asks for, or null when it is not a list this site knows. */
export function parsePage(path: string, ix: { head: Head; byCountry: Map<string, number>; byPlace: Map<string, number>; byCompany: Map<string, number> }): Spec | null {
  const parts = path.split("/").slice(1);
  if (parts.shift() !== "jobs" || parts.length > 6 || parts.some((p) => !/^[a-z0-9-]{1,80}$/.test(p))) return null;
  const filter: Filter = {}, query = new URLSearchParams();
  let kind: Kind = "all", what = "jobs", where = "", country: number | undefined, place: number | undefined, family: number | undefined, area: string | undefined, homeland: string | undefined, base = "/jobs";
  if (parts[0] === "company") {
    const company = ix.byCompany.get(parts[1] ?? "");
    if (company === undefined || parts.length !== 2) return null;
    const name = ix.head.companies[company][1];
    return { path, kind: "company", filter: { company }, what: "jobs at " + name, where: "", title: "jobs at " + name, parent: "/jobs", search: "/?q=" + encodeURIComponent(name) };
  }
  const inArea = (slug: string, also?: ReadonlySet<string>) => new Set(ix.head.countries.flatMap(([code], i) => (AREAS[slug].lands.has(code) && (!also || also.has(code)) ? [i] : [])));
  if (parts.length && Object.hasOwn(AREAS, parts[0])) {
    area = parts.shift()!;
    kind = "area"; filter.lands = inArea(area); where = "in " + AREAS[area].name; base += "/" + area;
  } else if (parts.length && ix.byCountry.has(parts[0]) && isLand(ix.head.countries[ix.byCountry.get(parts[0])!][0])) {
    country = ix.byCountry.get(parts.shift()!)!;
    const [code, slug, name] = ix.head.countries[country];
    kind = "country"; filter.country = country; where = inCountry(code, name); base += "/" + slug;
    query.set("country", code);
    if (parts[0] === "in") {
      const region = Object.entries(ix.head.regions).find(([, n]) => stateSlug(n) === parts[1])?.[0];
      if (code !== "US" || !region) return null;
      parts.splice(0, 2);
      // The state and the city share a name in two places.
      kind = "state"; filter.region = region; where = "in " + ix.head.regions[region] + (region === "NY" || region === "WA" ? " State" : ""); base += "/in/" + stateSlug(ix.head.regions[region]);
      query.set("q", ix.head.regions[region]);
    } else if (parts.length && ix.byPlace.has(slug + "/" + parts[0])) {
      place = ix.byPlace.get(slug + "/" + parts[0])!;
      base += "/" + parts.shift();
      kind = "city"; filter.places = new Set([place]); delete filter.country; where = "in " + ix.head.places[place][2];
      query.set("q", ix.head.places[place][2]);
    }
  }
  let parent = kind === "all" ? "/jobs" : base.replace(/(?:\/in)?\/[^/]+$/, "");
  const nested = parts.length > 0, home = base;
  const words = (extra: string) => query.set("q", [query.get("q"), extra].filter(Boolean).join(" "));
  if (parts[0] === "remote" && kind !== "city" && kind !== "state") {
    parts.shift(); base += "/remote"; filter.work = 1; what = "remote jobs"; query.set("work", "Remote"); kind = "remote";
    const next: string | undefined = parts[0];
    if (!where && parts.length === 1 && teamSlugs.includes(next, 1)) {
      const team = teamSlugs.indexOf(parts.shift()!, 1);
      filter.team = team; kind = "remoteTeam"; what = `remote ${teamSlugs[team]} jobs`; query.set("department", TEAMS[team]); parent = base; base += "/" + teamSlugs[team];
    } else if (!where && next && (next === "worldwide" || Object.hasOwn(HOMES, next))) {
      homeland = parts.shift()!; parent = base; base += "/" + homeland; kind = "open";
      const home = homeland === "worldwide" ? undefined : HOMES[homeland];
      filter.open = { reach: WORLD | (home?.in ?? 0), country: home && ix.byCountry.get(homeland) };
      where = "you can do from " + (home ? (brief[home.code] ?? home.name) : "anywhere in the world");
    }
  } else if (parts[0] === "english-speaking" && (country !== undefined || area) && kind !== "state") {
    parts.shift(); base += "/english-speaking"; filter.english = true; kind = "english"; what = "English-speaking jobs"; words("English");
    if (area) filter.lands = inArea(area, ENGLISH_PAGES);
  } else if ((parts[0] === "visa-sponsorship" || parts[0] === "relocation-support") && (kind === "all" || kind === "area" || kind === "country")) {
    kind = parts[0] === "visa-sponsorship" ? "visa" : "relocation"; base += "/" + parts.shift();
    if (kind === "visa") filter.visa = true; else filter.relocation = true;
    what = kind === "visa" ? "jobs with visa sponsorship" : "jobs with relocation support";
  } else if (parts[0] === "licensed-sponsors" && country !== undefined && kind === "country") {
    parts.shift(); base += "/licensed-sponsors"; filter.sponsor = true; kind = "sponsors"; what = "jobs at licensed visa sponsors"; query.set("visa", "1");
  }
  const special = kind;
  if (parts[0] === "role") {
    family = familyBySlug.get(parts[1] ?? "");
    if (family === undefined) return null;
    parts.splice(0, 2);
    if (base !== home) parent = base;
    else if (nested) parent = home;
    base += "/role/" + families[family].slug;
    filter.family = family + 1; kind = "role";
    const name = families[family].name;
    what = (special === "remote" || special === "open" ? "remote " : special === "english" ? "English-speaking " : "") + name + (special === "sponsors" ? " jobs at licensed visa sponsors" : special === "visa" ? " jobs with visa sponsorship" : special === "relocation" ? " jobs with relocation support" : " jobs");
    words(name);
  } else if (parts.length === 1) {
    const last = parts.shift()!, level = levelSlugs.indexOf(last, 1);
    parent = home;
    base += "/" + last;
    if (level > 0 && special === kind && base === home + "/" + last) { filter.level = level; kind = "level"; what = levelNames[level]; words(level === 1 ? "internship" : level === 2 ? "werkstudent" : "graduate"); }
    else if (last === "hybrid" && kind === "city") { filter.work = 2; kind = "hybrid"; what = "hybrid jobs"; query.set("work", "Hybrid"); }
    else if (kind === "city" && teamSlugs.includes(last, 1)) { filter.team = teamSlugs.indexOf(last, 1); kind = "local"; what = TEAMS[filter.team] + " jobs"; query.set("department", TEAMS[filter.team]); }
    else return null;
  } else if (parts[0] === "team" && parts.length === 2 && (kind === "all" || kind === "country" || kind === "area")) {
    const team = teamSlugs.indexOf(parts[1], 1);
    if (team < 1) return null;
    parts.length = 0;
    parent = home; base += "/team/" + teamSlugs[team];
    filter.team = team; kind = "team"; what = TEAMS[team] + " jobs"; query.set("department", TEAMS[team]);
  } else if (nested && base !== home && parent !== base) parent = kind === "remoteTeam" || kind === "open" ? parent : home;
  if (parts.length || base !== path) return null;
  const q = area ? "" : query.toString();
  return { path, kind, filter, what, where, title: [what, where].filter(Boolean).join(" ") || "jobs worldwide", parent, country, place, family, area, home: homeland, search: q ? "/?" + q : "/" };
}
