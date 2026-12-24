// Every public list the Directory can publish, and the rules that decide which ones exist.
// One address answers one question a person would ask. A list below its minimum size is not
// published at all, so a search engine never meets an empty or near-empty page.
import { subjects, subjectsOf } from "./subjects.ts";
import { families, familyBySlug, roleName } from "./titles.ts";
import type { Filter } from "./engine.ts";
import { ACROSS_EUROPE, currencyOf, HOMES, isLand, WORLD } from "./reach.ts";
import { fold } from "./words.ts";
import { familiesOf, levelOf, precisionOf, TEAMS, teamOf, workOf, reachBits, ENGLISH, RELOCATION, SPONSOR, TECH, VISA, type Columns, type Head } from "./codec.ts";

export type Kind = "all" | "country" | "state" | "city" | "team" | "remote" | "remoteTeam" | "hybrid" | "local" | "role" | "level" | "english" | "visa" | "relocation" | "sponsors" | "company" | "area" | "open" | "season" | "subject" | "part" | "today" | "pay" | "firm" | "tech" | "startup";
/** Minimum roles and employers. Lists that already existed keep the size they had. */
export const MINIMUM: Record<Kind, [jobs: number, employers: number]> = {
  all: [1, 1], country: [3, 2], state: [15, 5], city: [5, 3], team: [10, 2], remote: [5, 2], remoteTeam: [15, 5], hybrid: [25, 5], local: [15, 2],
  role: [10, 4], level: [10, 4], english: [10, 4], visa: [5, 3], relocation: [15, 5], sponsors: [25, 10], company: [5, 1], area: [50, 20], open: [8, 4],
  season: [8, 4], subject: [10, 4], part: [10, 5], today: [25, 10], pay: [25, 8], firm: [8, 1], tech: [10, 4], startup: [8, 4],
};
/** Search engines and assistants keep sending people to a list they know, so one in the last index stays until it falls below
 *  this share of its minimum. */
export const STAYS = 0.6;
const DAY = 86400;
export const levelSlugs = ["", "internships", "working-student-jobs", "graduate-jobs"];
const levelNames = ["", "internships", "working student jobs", "graduate and entry level jobs"];
/** Countries where an advert in English is worth a page of its own. */
export const ENGLISH_PAGES = new Set(["DE", "NL", "FR", "ES", "PT", "IT", "CH", "AT", "BE", "SE", "DK", "NO", "FI", "PL", "CZ", "HU", "RO", "GR", "LU", "EE", "LV", "LT", "BG", "SK", "SI", "HR"]);
/** Groups of countries people search by name. "In English" there means where another language is usual. */
export const AREAS: Record<string, { name: string; lands: ReadonlySet<string> }> = {
  europe: { name: "Europe", lands: new Set([...ENGLISH_PAGES, "GB", "IE", "CY", "MT", "IS", "LI", "MC", "AD", "SM", "AL", "BA", "ME", "MK", "RS", "XK", "UA", "MD", ACROSS_EUROPE]) },
};
/** Funding rounds with a list of their own, by the stage an employer's adverts name (STAGES in server/startups.ts). */
export const ROUNDS: Record<string, [stage: number, name: string]> = { seed: [2, "seed-stage"], "series-a": [3, "Series A"], "series-b": [4, "Series B"], "series-c": [5, "Series C"], "late-stage": [6, "late-stage"] };
const roundOf = new Map(Object.entries(ROUNDS).map(([slug, [stage]]) => [stage, slug]));
const teamSlugs = TEAMS.map((t) => t.toLowerCase());
/** How a title says part-time, without accents. */
export const PART_TIME = ["part-time", "part time", "parttime", "teilzeit", "deeltijd", "temps partiel", "tempo parcial", "media jornada", "deltid"];
const partTime = new RegExp(`(?<![a-z0-9])(?:${PART_TIME.join("|")})`);
/** Yearly pay people search by, in thousands of the country's own currency. */
const PAY_LINES: Record<string, number[]> = { US: [100, 150, 200], GB: [50, 70, 100], IE: [60, 100], DE: [60, 80], NL: [60, 80] };
/** "summer-2027" and "2027", as the title states them. Only intakes that are still ahead or running. */
const seasonSlug = /^(?:(?:spring|summer|fall|autumn|winter)-)?20[2-3]\d$/;
function seasons(title: string, year: number) {
  const years = [...new Set(title.match(/(?<![a-z0-9])20[2-3]\d/g) ?? [])].filter((y) => Number(y) >= year), times = [...new Set(title.match(/(?<![a-z0-9])(?:spring|summer|fall|autumn|winter)/g) ?? [])];
  return years.flatMap((y) => [y, ...times.map((t) => `${t}-${y}`)]);
}
const decoder = new TextDecoder();
export const slugOf = (text: string) => text.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const stateSlug = (name: string) => slugOf(name);

/** Every list one role belongs to. The builder counts these, then applies the minimums. */
export function listsOf(i: number, c: Columns, head: Head): string[] {
  const g = c.flags[i], team = teamSlugs[teamOf(g)], work = workOf(g), level = levelOf(g), out = ["/jobs"];
  const named = familiesOf(c, i).map((f) => "/role/" + families[f - 1].slug);
  const t = c.titleOf[i], title = fold(decoder.decode(c.title.subarray(c.titleAt[t], c.titleAt[t + 1]))), part = partTime.test(title), today = precisionOf(g) !== 2 && c.posted[i] >= head.at - DAY;
  const intakes = level === 1 || level === 3 ? seasons(title, new Date(head.at * 1000).getUTCFullYear()).filter((s) => level === 1 || /^\d/.test(s)) : [], studied = level ? subjectsOf(title, familiesOf(c, i)).map((s) => "/" + s) : [];
  // Jobs at technology companies and technology work anywhere else, as a list of its own in every place.
  const stage = head.companies[c.company[i]][4] ?? 0, round = roundOf.get(stage), young = stage ? ["/startups"] : [];
  const roles = [...named, ...(g & TECH ? ["/tech"] : []), ...young];
  if (level) studied.push(...(g & TECH ? ["/tech"] : []), ...young);
  const add = (base: string, kinds: { team?: string; remote?: boolean; english?: boolean }) => {
    for (const r of roles) out.push(base + r);
    // "Software engineer jobs at startups in London", from home as well, and "jobs at Series A startups in London".
    if (stage) for (const r of named) out.push(`${base}${r}/startups`, ...(kinds.remote && work === 1 ? [`${base}/remote${r}/startups`] : []));
    if (round) out.push(`${base}/startups/${round}`);
    if (level) for (const at of ["", ...intakes.map((s) => "/" + s)]) for (const s of ["", ...studied]) out.push(`${base}/${levelSlugs[level]}${at}${s}`);
    if (part) out.push(base + "/part-time");
    if (today) out.push(base + "/posted-today");
    if (kinds.team) out.push(kinds.team);
    if (kinds.remote && work === 1) { out.push(`${base}/remote`); for (const r of roles) out.push(`${base}/remote${r}`); }
    if (kinds.english && g & ENGLISH) { out.push(`${base}/english-speaking`); for (const r of roles) out.push(`${base}/english-speaking${r}`); }
  };
  const offers = (base: string) => {
    if (g & VISA) { out.push(base + "/visa-sponsorship"); for (const r of roles) out.push(`${base}/visa-sponsorship${r}`); }
    if (g & RELOCATION) { out.push(base + "/relocation-support"); for (const r of roles) out.push(`${base}/relocation-support${r}`); }
  };
  add("/jobs", { team: team ? `/jobs/team/${team}` : undefined, remote: true });
  offers("/jobs");
  const firm = "/jobs/company/" + head.companies[c.company[i]][0];
  if (work === 1 && team) out.push(`/jobs/remote/${team}`);
  if (work === 1 && part) out.push("/jobs/remote/part-time");
  if (work === 1 && today) out.push("/jobs/remote/posted-today");
  if (work === 1 && c.currency[i] === currencyOf("US")) for (const k of PAY_LINES.US) if (c.payMin[i] >= k * 10) out.push(`/jobs/remote/over-${k}k`);
  out.push(firm);
  if (work === 1) out.push(firm + "/remote");
  if (level === 1) out.push(firm + "/internships");
  const countries = new Set<number>(), states = new Set<string>();
  // Remote roles by where the applicant lives: roles in that country, and roles open to its region or to everyone.
  if (work === 1) {
    const reach = reachBits(g), here = new Set<string>();
    for (let p = c.placeAt[i]; p < c.placeAt[i + 1]; p++) here.add(head.countries[head.places[c.place[p]][0]][0]);
    const open = Object.entries(HOMES).filter(([, h]) => reach & (WORLD | h.in) || here.has(h.code)).map(([slug]) => slug);
    if (reach & WORLD) open.push("worldwide");
    for (const slug of open) { out.push(`/jobs/remote/${slug}`); for (const r of roles) out.push(`/jobs/remote/${slug}${r}`); }
  }
  for (let p = c.placeAt[i]; p < c.placeAt[i + 1]; p++) {
    const [country, city, , region] = head.places[c.place[p]], [code, land] = head.countries[country], base = "/jobs/" + land;
    if (!isLand(code)) { countries.add(country); continue; }
    if (!countries.has(country)) {
      countries.add(country);
      out.push(base, `${firm}/${land}`);
      if (c.currency[i] === currencyOf(code)) for (const k of PAY_LINES[code] ?? []) if (c.payMin[i] >= k * 10) out.push(`${base}/over-${k}k`);
      add(base, { team: team ? `${base}/team/${team}` : undefined, remote: true, english: ENGLISH_PAGES.has(code) });
      offers(base);
      if (code === "GB" && g & SPONSOR) { out.push(base + "/licensed-sponsors"); for (const r of roles) out.push(`${base}/licensed-sponsors${r}`); }
    }
    if (code === "US" && region && head.regions[region] && !states.has(region)) {
      states.add(region);
      const at = `${base}/in/${stateSlug(head.regions[region])}`;
      out.push(at);
      for (const r of roles) out.push(at + r);
    }
    // Hong Kong is a city and its own market, so it has one list. Luxembourg and Singapore keep the two they always had.
    if (!city || (city === land && code === "HK")) continue;
    const at = `${base}/${city}`;
    out.push(at);
    add(at, { team: team ? `${at}/${team}` : undefined, english: ENGLISH_PAGES.has(code) });
    if (work === 2) out.push(at + "/hybrid");
    if (g & VISA) out.push(at + "/visa-sponsorship");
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
/** The lists that also have one for startups. */
const YOUNG = new Set<Kind>(["all", "country", "state", "city", "area", "remote", "open", "english", "visa", "relocation", "sponsors", "level", "season", "role"]);
// As people type them into a search box.
const brief: Record<string, string> = { GB: "the UK", US: "the US", AE: "the UAE", NL: "the Netherlands", PH: "the Philippines" };
export const inCountry = (code: string, name: string) => "in " + (brief[code] ?? name);

/** Towns that share a name: the American one takes its state, as people there write it. */
const shared = new WeakMap<Head, Set<string>>();
export function townName(ix: { head: Head }, place: number) {
  let names = shared.get(ix.head);
  if (!names) { const seen = new Set<string>(); names = new Set(ix.head.places.flatMap(([, slug, name]) => (!slug ? [] : seen.has(name) ? [name] : (seen.add(name), [])))); shared.set(ix.head, names); }
  const [land, , name, region] = ix.head.places[place], code = ix.head.countries[land][0];
  return code === "LU" && name === "Luxembourg" ? "Luxembourg City" : code === "US" && region && names.has(name) && !name.endsWith(", " + region) ? `${name}, ${region}` : name;
}

/** What an address asks for, or null when it is not a list this site knows. */
export function parsePage(path: string, ix: { head: Head; byCountry: Map<string, number>; byPlace: Map<string, number>; byCompany: Map<string, number> }): Spec | null {
  const parts = path.split("/").slice(1);
  if (parts.shift() !== "jobs" || parts.length > 6 || parts.some((p) => !/^[a-z0-9-]{1,80}$/.test(p))) return null;
  // A list of startups is the list above it, kept to employers that call themselves one.
  const cut = parts.lastIndexOf("startups");
  if (cut >= 0 && parts[0] !== "company") {
    const round = Object.hasOwn(ROUNDS, parts[cut + 1] ?? "") ? ROUNDS[parts[cut + 1]] : undefined, at = "/jobs" + parts.slice(0, cut).map((p) => "/" + p).join(""), above = parsePage(at, ix);
    if (!above || !YOUNG.has(above.kind) || parts.length !== cut + (round ? 2 : 1) || (round && (above.family !== undefined || above.filter.level))) return null;
    const what = round || above.family !== undefined ? `${above.what} at ${round ? round[1] + " " : ""}startups` : above.what.replace(/(?=(?:jobs|internships)\b)/, "startup ");
    return { ...above, path, kind: "startup", filter: { ...above.filter, startup: round ? round[0] : true }, what, title: [what, above.where].filter(Boolean).join(" "), parent: round ? at + "/startups" : at };
  }
  const filter: Filter = {}, query = new URLSearchParams();
  let kind: Kind = "all", what = "jobs", where = "", country: number | undefined, place: number | undefined, family: number | undefined, area: string | undefined, homeland: string | undefined, base = "/jobs";
  if (parts[0] === "company") {
    const company = ix.byCompany.get(parts[1] ?? "");
    if (company === undefined || parts.length > 3) return null;
    const name = ix.head.companies[company][1], own = "/jobs/company/" + parts[1], search = "/?q=" + encodeURIComponent(name), at = parts[2];
    if (at === undefined) return { path, kind: "company", filter: { company }, what: "jobs at " + name, where: "", title: "jobs at " + name, parent: "/jobs", search };
    // One employer's remote jobs, internships, or jobs in one country.
    if (at === "remote" || at === "internships") return { path, kind: "firm", filter: { company, ...(at === "remote" ? { work: 1 } : { level: 1 }) }, what: `${at === "remote" ? "remote jobs" : at} at ${name}`, where: "", title: `${at === "remote" ? "remote jobs" : at} at ${name}`, parent: own, search };
    const land = ix.byCountry.get(at);
    if (land === undefined || !isLand(ix.head.countries[land][0])) return null;
    const [code, , country] = ix.head.countries[land];
    return { path, kind: "firm", filter: { company, country: land }, what: "jobs at " + name, where: inCountry(code, country), title: `jobs at ${name} ${inCountry(code, country)}`, parent: own, country: land, search };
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
      kind = "city"; filter.places = new Set([place]); delete filter.country; where = "in " + townName(ix, place);
      query.set("q", ix.head.places[place][2]);
    }
  }
  let parent = kind === "all" ? "/jobs" : base.replace(/(?:\/in)?\/[^/]+$/, "");
  const nested = parts.length > 0, home = base, code = country === undefined ? "" : ix.head.countries[country][0];
  const words = (extra: string) => query.set("q", [query.get("q"), extra].filter(Boolean).join(" "));
  /** Lists by hours, age or pay: "part-time", "posted-today" and "over-100k". */
  const extra = () => {
    const slug = parts[0] ?? "", least = Number(/^over-(\d{2,3})k$/.exec(slug)?.[1] ?? 0), remote = filter.work === 1 ? "remote " : "", money = remote ? "US" : code;
    if (slug === "part-time") { filter.prefixes = PART_TIME; kind = "part"; what = `part-time ${remote}jobs`; words('"part time"'); }
    else if (slug === "posted-today") { filter.since = ix.head.at - DAY; filter.dated = true; kind = "today"; what = `${remote}jobs posted today`; query.set("posted", "1"); }
    else if (least && PAY_LINES[money]?.includes(least)) { filter.pay = { currency: currencyOf(money), least: least * 1000 }; kind = "pay"; const sign = money === "GB" ? "£" : money === "US" ? "$" : "€"; what = `${remote}jobs paying over ${sign}${least},000`; words(`over ${sign}${least}k`); }
    else return false;
    parent = base; base += "/" + parts.shift();
    return true;
  };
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
    } else if (!where && parts.length === 1 && next !== "tech") extra();
  } else if (parts[0] === "english-speaking" && (country !== undefined || area) && kind !== "state") {
    parts.shift(); base += "/english-speaking"; filter.english = true; kind = "english"; what = "English-speaking jobs"; words("English");
    if (area) filter.lands = inArea(area, ENGLISH_PAGES);
  } else if (parts.length === 1 && kind !== "state" && extra()) {
    // Read above.
  } else if (levelSlugs.indexOf(parts[0], 1) > 0 && kind !== "state") {
    const level = levelSlugs.indexOf(parts.shift()!, 1);
    parent = home; base += "/" + levelSlugs[level]; filter.level = level; kind = "level"; what = levelNames[level]; words(level === 1 ? "internship" : level === 2 ? "werkstudent" : "graduate");
    let when = "";
    if (level !== 2 && seasonSlug.test(parts[0] ?? "")) {
      parent = base; base += "/" + parts[0]; filter.titled = parts.shift()!.split("-"); kind = "season";
      when = filter.titled.join(" "); words(when); what = `${when} ${level === 1 ? "internships" : "graduate jobs"}`;
    }
    const subject = subjects.get(parts[0] ?? "");
    if (subject) {
      parent = base; base += "/" + parts.shift(); filter.subject = subject.slug; kind = "subject"; words(subject.name.split(" ")[0]);
      what = `${when && when + " "}${level === 3 ? (when ? "graduate " : code === "US" ? "entry level " : "graduate and entry level ") : ""}${subject.name} ${level === 1 ? "internships" : level === 2 ? "working student jobs" : "jobs"}`;
    }
  } else if (parts[0] === "visa-sponsorship" && kind === "city" && parts.length === 1) {
    parts.shift(); parent = home; base += "/visa-sponsorship"; filter.visa = true; kind = "visa"; what = "jobs with visa sponsorship";
  } else if ((parts[0] === "visa-sponsorship" || parts[0] === "relocation-support") && (kind === "all" || kind === "area" || kind === "country")) {
    kind = parts[0] === "visa-sponsorship" ? "visa" : "relocation"; base += "/" + parts.shift();
    if (kind === "visa") filter.visa = true; else filter.relocation = true;
    what = kind === "visa" ? "jobs with visa sponsorship" : "jobs with relocation support";
  } else if (parts[0] === "licensed-sponsors" && country !== undefined && kind === "country") {
    parts.shift(); base += "/licensed-sponsors"; filter.sponsor = true; kind = "sponsors"; what = "jobs at licensed visa sponsors"; query.set("visa", "1");
  }
  const special = kind;
  if (parts[0] === "tech" && parts.length === 1 && kind !== "subject") {
    parts.pop();
    parent = base; base += "/tech"; filter.tech = true; kind = "tech";
    // "remote tech jobs", "tech jobs with visa sponsorship", "summer 2027 tech internships".
    what = (filter.level === 3 && !filter.titled && code === "US" ? "entry level jobs" : what).replace(/(?=(?:jobs|internships)\b)/, "tech ");
  } else if (parts[0] === "role") {
    // Internships and first jobs are listed by subject instead.
    if (filter.level) return null;
    family = familyBySlug.get(parts[1] ?? "");
    if (family === undefined) return null;
    parts.splice(0, 2);
    if (base !== home) parent = base;
    else if (nested) parent = home;
    base += "/role/" + families[family].slug;
    filter.family = family + 1; kind = "role";
    const name = roleName(family, code);
    what = (special === "remote" || special === "open" ? "remote " : special === "english" ? "English-speaking " : "") + name + (special === "sponsors" ? " jobs at licensed visa sponsors" : special === "visa" ? " jobs with visa sponsorship" : special === "relocation" ? " jobs with relocation support" : " jobs");
    words(name);
  } else if (parts.length === 1) {
    const last = parts.shift()!;
    parent = home;
    base += "/" + last;
    if (last === "hybrid" && kind === "city") { filter.work = 2; kind = "hybrid"; what = "hybrid jobs"; query.set("work", "Hybrid"); }
    else if (kind === "city" && teamSlugs.includes(last, 1)) { filter.team = teamSlugs.indexOf(last, 1); kind = "local"; what = TEAMS[filter.team] + " jobs"; query.set("department", TEAMS[filter.team]); }
    else return null;
  } else if (parts[0] === "team" && parts.length === 2 && (kind === "all" || kind === "country" || kind === "area")) {
    const team = teamSlugs.indexOf(parts[1], 1);
    if (team < 1) return null;
    parts.length = 0;
    parent = home; base += "/team/" + teamSlugs[team];
    filter.team = team; kind = "team"; what = TEAMS[team] + " jobs"; query.set("department", TEAMS[team]);
  } else if (nested && base !== home && parent !== base) parent = ["remoteTeam", "open", "part", "today", "pay", "season", "subject"].includes(kind) ? parent : home;
  if (parts.length || base !== path) return null;
  const q = area ? "" : query.toString();
  return { path, kind, filter, what, where, title: [what, where].filter(Boolean).join(" ") || "jobs worldwide", parent, country, place, family, area, home: homeland, search: q ? "/?" + q : "/" };
}
