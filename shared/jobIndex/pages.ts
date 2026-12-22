// Every public list the Directory can publish, and the rules that decide which ones exist.
// One address answers one question a person would ask. A list below its minimum size is not
// published at all, so a search engine never meets an empty or near-empty page.
import { families, familyBySlug } from "./titles.ts";
import type { Filter } from "./engine.ts";
import { levelOf, TEAMS, teamOf, workOf, ENGLISH, SPONSOR, VISA, type Columns, type Head } from "./codec.ts";

export type Kind = "all" | "country" | "state" | "city" | "team" | "remote" | "remoteTeam" | "hybrid" | "local" | "role" | "level" | "english" | "visa" | "sponsors" | "company";
/** Minimum roles and employers. Lists that already existed keep the size they had. */
export const MINIMUM: Record<Kind, [jobs: number, employers: number]> = {
  all: [1, 1], country: [3, 2], state: [15, 5], city: [5, 3], team: [10, 2], remote: [5, 2], remoteTeam: [15, 5], hybrid: [25, 5], local: [15, 2],
  role: [10, 4], level: [10, 4], english: [10, 4], visa: [5, 3], sponsors: [25, 10], company: [5, 1],
};
const levelSlugs = ["", "internships", "working-student-jobs", "graduate-jobs"];
const levelNames = ["", "internships", "working student jobs", "graduate and entry level jobs"];
/** Countries where an advert in English is worth a page of its own. */
export const ENGLISH_PAGES = new Set(["DE", "NL", "FR", "ES", "PT", "IT", "CH", "AT", "BE", "SE", "DK", "NO", "FI", "PL", "CZ", "HU", "RO", "GR", "LU", "EE", "LV", "LT", "BG", "SK", "SI", "HR"]);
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
  add("/jobs", { team: team ? `/jobs/team/${team}` : undefined, remote: true });
  if (work === 1 && team) out.push(`/jobs/remote/${team}`);
  out.push("/jobs/company/" + head.companies[c.company[i]][0]);
  const countries = new Set<number>(), states = new Set<string>();
  for (let p = c.placeAt[i]; p < c.placeAt[i + 1]; p++) {
    const [country, city, , region] = head.places[c.place[p]], [code, land] = head.countries[country], base = "/jobs/" + land;
    if (!countries.has(country)) {
      countries.add(country);
      out.push(base);
      add(base, { team: team ? `${base}/team/${team}` : undefined, remote: true, english: ENGLISH_PAGES.has(code) });
      if (g & VISA) out.push(base + "/visa-sponsorship");
      if (code === "GB" && g & SPONSOR) { out.push(base + "/licensed-sponsors"); for (const r of roles) out.push(`${base}/licensed-sponsors/role/${r}`); }
    }
    if (code === "US" && region && head.regions[region] && !states.has(region)) {
      states.add(region);
      const at = `${base}/in/${stateSlug(head.regions[region])}`;
      out.push(at);
      for (const r of roles) out.push(`${at}/role/${r}`);
    }
    if (!city) continue;
    const at = `${base}/${city}`;
    out.push(at);
    add(at, { team: team ? `${at}/${team}` : undefined, english: ENGLISH_PAGES.has(code) });
    if (work === 2) out.push(at + "/hybrid");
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
  parent: string; country?: number; place?: number; family?: number;
  /** The same list in the Job List. */
  search: string;
}
const the = new Set(["US", "GB", "NL", "AE", "CZ", "PH"]);
export const inCountry = (code: string, name: string) => "in " + (the.has(code) && name !== "Czechia" ? "the " : "") + name;

/** What an address asks for, or null when it is not a list this site knows. */
export function parsePage(path: string, ix: { head: Head; byCountry: Map<string, number>; byPlace: Map<string, number>; byCompany: Map<string, number> }): Spec | null {
  const parts = path.split("/").slice(1);
  if (parts.shift() !== "jobs" || parts.length > 6 || parts.some((p) => !/^[a-z0-9-]{1,80}$/.test(p))) return null;
  const filter: Filter = {}, query = new URLSearchParams();
  let kind: Kind = "all", what = "jobs", where = "", country: number | undefined, place: number | undefined, family: number | undefined, base = "/jobs";
  if (parts[0] === "company") {
    const company = ix.byCompany.get(parts[1] ?? "");
    if (company === undefined || parts.length !== 2) return null;
    const name = ix.head.companies[company][1];
    return { path, kind: "company", filter: { company }, what: "jobs at " + name, where: "", title: "jobs at " + name, parent: "/jobs", search: "/?q=" + encodeURIComponent(name) };
  }
  if (parts.length && ix.byCountry.has(parts[0])) {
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
    if (!where && parts.length === 1 && teamSlugs.includes(parts[0], 1)) {
      const team = teamSlugs.indexOf(parts.shift()!, 1);
      filter.team = team; kind = "remoteTeam"; what = `remote ${teamSlugs[team]} jobs`; query.set("department", TEAMS[team]); parent = base; base += "/" + teamSlugs[team];
    }
  } else if (parts[0] === "english-speaking" && country !== undefined && kind !== "state") {
    parts.shift(); base += "/english-speaking"; filter.english = true; kind = "english"; what = "English-speaking jobs"; words("English");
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
    what = (special === "remote" ? "remote " : special === "english" ? "English-speaking " : "") + name + (special === "sponsors" ? " jobs at licensed visa sponsors" : " jobs");
    words(name);
  } else if (parts.length === 1) {
    const last = parts.shift()!, level = levelSlugs.indexOf(last, 1);
    parent = home;
    base += "/" + last;
    if (level > 0 && special === kind && base === home + "/" + last) { filter.level = level; kind = "level"; what = levelNames[level]; words(level === 1 ? "internship" : level === 2 ? "werkstudent" : "graduate"); }
    else if (last === "visa-sponsorship" && kind === "country") { filter.visa = true; kind = "visa"; what = "jobs with visa sponsorship"; }
    else if (last === "hybrid" && kind === "city") { filter.work = 2; kind = "hybrid"; what = "hybrid jobs"; query.set("work", "Hybrid"); }
    else if (kind === "city" && teamSlugs.includes(last, 1)) { filter.team = teamSlugs.indexOf(last, 1); kind = "local"; what = TEAMS[filter.team] + " jobs"; query.set("department", TEAMS[filter.team]); }
    else return null;
  } else if (parts[0] === "team" && parts.length === 2 && (kind === "all" || kind === "country")) {
    const team = teamSlugs.indexOf(parts[1], 1);
    if (team < 1) return null;
    parts.length = 0;
    parent = home; base += "/team/" + teamSlugs[team];
    filter.team = team; kind = "team"; what = TEAMS[team] + " jobs"; query.set("department", TEAMS[team]);
  } else if (nested && base !== home && parent !== base) parent = kind === "remoteTeam" ? parent : home;
  if (parts.length || base !== path) return null;
  const q = query.toString();
  return { path, kind, filter, what, where, title: [what, where].filter(Boolean).join(" ") || "jobs worldwide", parent, country, place, family, search: q ? "/?" + q : "/" };
}
