// Turns what every lane read, plus the live catalogue, into one job index and its public pages.
// Pure: no network. See publish.ts for the scheduled run and local.ts for this machine.
import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
import { COUNTRIES } from "../../server/countries.ts";
import { reviewBoard } from "../../server/indexReview.ts";
import { companyId, employerName, shortName } from "../../server/intake.ts";
import { ENGLISH as EN, RELOCATION as MOVE, VISA as V, LIGHT_DAYS, type Light } from "../../server/jobLight.ts";
import { boardPlaces, cities, placesOf, states, type Spot } from "../../server/jobPlaces.ts";
import { bucketOf, CURRENCIES, encode, ENGLISH, flagsOf, FREE, LISTED, RELOCATION, SENIOR, SPONSOR, TEAMS, VISA, type Columns, type Head, type PageRow, type RecordRow } from "../../shared/jobIndex/codec.ts";
import { listsOf, MINIMUM, parsePage, slugOf } from "../../shared/jobIndex/pages.ts";
import { classify, families, level, senior, titleTeam } from "../../shared/jobIndex/titles.ts";
import { placeName } from "../../shared/placeName.ts";
import { isOpenRole } from "../../src/lib/accessRules.ts";
import { agrees, registered, type Siteless, type Sites } from "./sites.ts";

export type Feed = { names: (string | undefined)[]; lights: Light[] };
/** The better of the site's own name and the open directory's, by hiring system. */
export const boardNames = (lane: string, b: { name?: string; listed?: string }) => (["oracle", "successfactors", "bamboohr"].includes(lane) ? [b.listed, b.name] : [b.name, b.listed]);
export type CatalogueRow = [id: string, title: string, company_id: string, name: string, team: string, workplace: string, published_at: string, precision: string, scope: string,
  min: number | null, max: number | null, currency: string | null, substantive: boolean, cities: string[], country?: string, label?: string];
export type CatalogueCity = { id: string; label: string; country: string; country_code: string };
export interface Input {
  /** Keyed "system:address". */
  feeds: Map<string, Feed>;
  catalogue: CatalogueRow[]; cities: CatalogueCity[];
  /** Boards the catalogue already reads itself, "system:address" in lower case. */
  registered: Set<string>;
  /** Boards cleared for the index, with a name where a person had to state it. Without a list every board that passes review is used. */
  approved?: Map<string, string | undefined>;
  /** Whether an employer with roles in these UK places is on the register of licensed sponsors. */
  sponsors?: (name: string, places: string[]) => boolean;
  /** Employers' own websites, found earlier, for the ones whose hiring system does not show their logo. */
  sites?: Sites;
  now: number;
}
type Draft = { posted: number; key: string; catalogue: number; company: number; label: string; title: string; families: number[]; flags: number; pay?: Light["pay"]; places: number[]; record?: RecordRow };

const world = new Intl.DisplayNames(["en"], { type: "region" });
const landName = (code: string) => COUNTRIES[code]?.name ?? world.of(code) ?? code;
/** The employer's wording, with codes written out and postcodes left off. */
export function readableLabel(label: string, country: string) {
  const text = label.replace(/\s+/g, " ").replace(/\s*\+\s*\d+ more.*$/i, "").replace(/,\s*(?=,|$)/g, "").replace(/(?:,\s*[A-Z]{0,2}[\d][\dA-Z -]{2,9})+$/, "").replace(/,\s*(?:US|USA)$/i, ", United States").replace(/,\s*([A-Z]{2})$/, (whole, code) => (code === country && code !== "US" ? ", " + landName(code) : whole)).trim();
  // A column heading in place of a town says nothing.
  return (/^(?:location|ubicación|standort|lieu|ort)$/i.test(text) ? "" : placeName(text).slice(0, 140)) || landName(country);
}

/** Shared hiring systems. An advert anywhere else is on the employer's own site. */
const sharedHost = /(?:^|\.)(?:greenhouse\.io|ashbyhq\.com|lever\.co|smartrecruiters\.com|workable\.com|recruitee\.com|teamtailor\.com|personio\.(?:de|com)|bamboohr\.com|myworkday(?:jobs|site)\.com|oraclecloud\.com|rippling\.com|pinpointhq\.com|successfactors\.(?:com|eu)|sapsf\.\w+|jobs2web\.com|cloud\.sap)$/;
/** The page an employer's logo is read from, or nothing when only its initials are certain. */
export function employerSite(board: string, link: string, name: string) {
  const [, lane, slug] = /^([a-z]+):(.+)$/.exec(board)!;
  if (lane === "ashby") return "https://jobs.ashbyhq.com/" + slug;
  if (lane === "greenhouse") return "https://job-boards.greenhouse.io/" + slug;
  if (lane === "bamboohr") return `https://${slug.toLowerCase()}.bamboohr.com/careers`;
  if (lane === "lever") return slug.startsWith("eu/") ? "https://jobs.eu.lever.co/" + slug.slice(3) : "https://jobs.lever.co/" + slug;
  const host = new URL(link).hostname;
  // A careers subdomain often has no icon of its own.
  return sharedHost.test(host) ? "" : "https://" + (agrees(host, name) ? registered(host) : host);
}

export function build(input: Input) {
  const { now } = input, oldest = Math.floor(now / 1000) - LIGHT_DAYS * 86400;
  const companies: Head["companies"] = [], companyAt = new Map<string, number>(), countries: Head["countries"] = [], countryAt = new Map<string, number>();
  const places: Head["places"] = [], placeAt = new Map<string, number>(), held: Record<string, string[]> = {}, queue: { board: string; name: string; roles: number }[] = [];
  const company = (id: string, name: string) => {
    let at = companyAt.get(id);
    if (at === undefined) { at = companies.length; companyAt.set(id, at); companies.push([id, name, 0]); }
    return at;
  };
  const country = (code: string) => {
    let at = countryAt.get(code);
    if (at === undefined) { at = countries.length; countryAt.set(code, at); countries.push([code, slugOf(landName(code)), landName(code)]); }
    return at;
  };
  const place = (code: string, slug: string, name: string, region = "", lat = 0, lng = 0) => {
    const key = code + "/" + slug + "/" + (slug ? "" : region);
    let at = placeAt.get(key);
    if (at === undefined) { at = places.length; placeAt.set(key, at); places.push([country(code), slug, name, region, lat, lng]); }
    return at;
  };
  const spot = (s: Spot) => { if (s.city < 0) return place(s.country, "", "", s.region); const [slug, name, region, , lat, lng] = cities[s.country][s.city]; return place(s.country, slug, name, region, lat, lng); };
  const drafts: Draft[] = [], taken = new Map<string, Draft>(), abroad = new Map<string, Draft>(), catalogueIds: string[] = [];
  const once = (firm: number, title: string, at: number | string) => firm + "|" + title.toLowerCase().replace(/\s+/g, " ") + "|" + at;
  const take = (d: Draft) => { for (const p of d.places) { taken.set(once(d.company, d.title, p), d); if (d.catalogue) abroad.set(once(d.company, d.title, "c" + places[p][0]), d); } };
  const offers = (l: Light) => (l.flags & EN ? ENGLISH : 0) | (l.flags & V ? VISA : 0) | (l.flags & MOVE ? RELOCATION : 0);

  // The live catalogue first: its roles keep their own addresses and are never replaced.
  const known = new Map(input.cities.map((c) => [c.id, c]));
  for (const [id, title, company_id, name, team, workplace, published, precision, scope, min, max, currency, substantive, ids, listed, label] of input.catalogue) {
    const posted = Math.floor(Date.parse(published) / 1000);
    if (!(posted >= oldest) || posted * 1000 > now) continue;
    const spots = new Set<number>();
    for (const c of ids.map((i) => known.get(i)).filter((c): c is CatalogueCity => !!c)) {
      if (scope === "country" || c.id.startsWith("country:")) { spots.add(place(c.country_code, "", "")); continue; }
      const match = cities[c.country_code]?.find(([slug]) => slug === c.id);
      spots.add(place(c.country_code, c.id, c.label, match?.[2] ?? "", match?.[4] ?? 0, match?.[5] ?? 0));
    }
    if (!spots.size && listed) for (const s of placesOf(label, listed, boardPlaces([]))) if (s.country === listed) spots.add(spot(s));
    if (!spots.size && listed) spots.add(place(listed, "", ""));
    if (!spots.size) continue;
    const shown = shortName(employerName(name) ?? name), firm = company(companyId(shown) || companyId(company_id), shown), at = [...spots];
    catalogueIds.push(id);
    const work = ["Not stated", "Remote", "Hybrid", "On-site"].indexOf(workplace);
    drafts.push({
      posted, key: "", catalogue: catalogueIds.length, company: firm, label: scope === "regional" && label && at.every((p) => !places[p][1]) ? placeName(label).slice(0, 140) : "", title, families: classify(title) ?? [], places: at,
      flags: flagsOf(precision === "exact" ? 0 : precision === "day" ? 1 : 2, Math.max(0, work), Math.max(0, TEAMS.indexOf(team as "Design")), level(title)) | (senior(title) ? SENIOR : 0) | (isOpenRole(id, company_id) ? FREE : 0) | (substantive !== false ? LISTED : 0),
      pay: currency === "GBP" && min ? [min, max ?? min, "GBP"] : undefined,
    });
    take(drafts.at(-1)!);
  }
  const fromCatalogue = drafts.length;

  let boards = 0;
  const siteless = new Map<number, Siteless>();
  // Oracle and Workday systems can publish one requisition on several sites. The largest site keeps it.
  const requisitions = new Set<string>();
  // The largest boards first, so a small copy of the same employer never displaces it.
  for (const [board, feed] of [...input.feeds].sort((a, b) => b[1].lights.length - a[1].lights.length || (a[0] < b[0] ? -1 : 1))) {
    const lights = feed.lights.filter((l) => l.posted >= oldest);
    if (!lights.length) continue;
    const own = input.registered.has(board.toLowerCase());
    const verdict = reviewBoard(board, feed.names, lights, input.approved?.get(board.toLowerCase()));
    if ("held" in verdict) { (held[verdict.held] ??= []).push(board); continue; }
    if (!own && input.approved && !input.approved.has(board.toLowerCase())) { queue.push({ board, name: verdict.name, roles: lights.length }); continue; }
    const evidence = boardPlaces(lights.map((l) => l.label)), firm = company(verdict.company, verdict.name), merged = new Map<string, Draft>();
    const system = /^(?:oracle|workday):[^/]+\//.exec(board)?.[0];
    for (const l of lights) {
      const number = system && system + l.id.slice(l.id.lastIndexOf(":") + 1);
      if (number && requisitions.has(number)) continue;
      const title = l.title.slice(0, 200), kinds = classify(title), spots = placesOf(l.label, l.country, evidence);
      if (!kinds || !spots.length) continue;
      if (number) requisitions.add(number);
      const at = [...new Set(spots.map(spot))];
      // The catalogue reads its own boards more often, so there one title in one country is one role.
      // Its copy stays and learns what the advert says about language, visas and pay.
      const live = at.map((p) => (own ? abroad.get(once(firm, title, "c" + places[p][0])) : undefined) ?? taken.get(once(firm, title, p))).find((d) => d?.catalogue);
      if (live) {
        live.flags |= offers(l); live.pay ??= l.pay;
        // The preview lets Cloudflare write the role's page. A free role shows its whole advert, so the site writes that one.
        if (l.text) for (const d of [live, ...at.map((p) => taken.get(once(firm, title, p)))]) if (d?.catalogue && !(d.flags & FREE)) d.record ??= ["", l.long || l.text, ""];
        continue;
      }
      // One vacancy advertised in several towns counts once and is listed in each of them. Oracle's
      // short text is often the same for every advert, so there only the same towns count as one.
      const one = title.toLowerCase() + "|" + (l.body && !board.startsWith("oracle:") ? l.body : at.join()), same = merged.get(one);
      if (same) { for (const p of at) if (same.places.length < 16 && !same.places.includes(p)) same.places.push(p); if (same.label) same.label = ""; same.posted = Math.max(same.posted, l.posted); continue; }
      const free = at.filter((p) => !taken.has(once(firm, title, p)));
      if (!free.length) continue;
      const hash = createHash("sha256").update(board + ":" + l.id).digest("hex").slice(0, 12), id = `${verdict.company}-x${hash}`;
      merged.set(one, {
        posted: l.posted, key: hash, catalogue: 0, company: firm, label: spots.every((s) => s.city >= 0) ? "" : readableLabel(l.label, spots[0].country), title, families: kinds, places: free, pay: l.pay,
        flags: flagsOf(l.day ? 1 : 0, l.work ?? 0, Math.max(0, TEAMS.indexOf(titleTeam(title, kinds) as "Design")), level(title)) | (senior(title) ? SENIOR : 0) | offers(l) | (isOpenRole(id, verdict.company) ? FREE : 0),
        record: [l.url, l.text, l.label],
      });
    }
    if (!merged.size) continue;
    const found = input.sites?.[verdict.company]?.site;
    companies[firm][3] ||= (found && "https://" + found) || employerSite(board, lights[0].url, verdict.name) || undefined;
    if (!companies[firm][3] && !siteless.has(firm)) siteless.set(firm, { id: verdict.company, name: verdict.name, board, link: lights[0].url, lands: [...new Set([...merged.values()].flatMap((d) => d.places.map((p) => countries[places[p][0]][0])))] });
    boards++;
    for (const d of merged.values()) { take(d); drafts.push(d); }
  }

  if (input.sponsors) {
    const home = new Map<number, Set<string>>();
    for (const d of drafts) for (const p of d.places) if (countries[places[p][0]][0] === "GB" && places[p][1]) (home.get(d.company) ?? home.set(d.company, new Set()).get(d.company)!).add(places[p][1]);
    for (const [firm, towns] of home) if (input.sponsors(companies[firm][1], [...towns])) companies[firm][2] = 1;
  }

  for (const d of drafts) if (d.catalogue && d.record) d.key = createHash("sha256").update(catalogueIds[d.catalogue - 1]).digest("hex").slice(0, 12);
  drafts.sort((a, b) => b.posted - a.posted || (a.key < b.key ? -1 : a.key > b.key ? 1 : a.catalogue - b.catalogue));
  const n = drafts.length, labels: string[] = [], labelAt = new Map<string, number>(), encoder = new TextEncoder(), titles = drafts.map((d) => encoder.encode(d.title));
  const c: Columns = {
    posted: new Uint32Array(n), idHigh: new Uint16Array(n), idLow: new Uint32Array(n), catalogue: new Uint32Array(n), company: new Uint32Array(n), label: new Uint32Array(n), family: new Uint8Array(n), family2: new Uint8Array(n),
    flags: new Uint32Array(n), payMin: new Uint16Array(n), payMax: new Uint16Array(n), currency: new Uint8Array(n), placeAt: new Uint32Array(n + 1), place: new Uint16Array(drafts.reduce((s, d) => s + d.places.length, 0)),
    titleAt: new Uint32Array(n + 1), title: new Uint8Array(titles.reduce((s, t) => s + t.length, 0)),
  };
  if (places.length > 65535) throw Error("Too many places for the index");
  const packs = new Map<number, Record<string, RecordRow>>();
  let p = 0, t = 0;
  drafts.forEach((d, i) => {
    c.posted[i] = d.posted; c.catalogue[i] = d.catalogue; c.company[i] = d.company;
    if (d.key) { c.idHigh[i] = parseInt(d.key.slice(0, 4), 16); c.idLow[i] = parseInt(d.key.slice(4), 16); }
    if (d.label) { let at = labelAt.get(d.label); if (!at) { labels.push(d.label); at = labels.length; labelAt.set(d.label, at); } c.label[i] = at; }
    c.family[i] = (d.families[0] ?? -1) + 1; c.family2[i] = (d.families[1] ?? -1) + 1;
    c.flags[i] = d.flags | (companies[d.company][2] && d.places.some((x) => countries[places[x][0]][0] === "GB") ? SPONSOR : 0);
    if (d.pay) { c.payMin[i] = Math.round(d.pay[0] / 100); c.payMax[i] = Math.round(d.pay[1] / 100); c.currency[i] = Math.max(0, CURRENCIES.indexOf(d.pay[2] as "GBP")); }
    c.placeAt[i] = p; for (const x of d.places) c.place[p++] = x;
    c.titleAt[i] = t; c.title.set(titles[i], t); t += titles[i].length;
    if (d.record) { const bucket = bucketOf(c.idLow[i]); let pack = packs.get(bucket); if (!pack) packs.set(bucket, pack = {}); pack[d.key] = d.record; }
  });
  c.placeAt[n] = p; c.titleAt[n] = t;

  const head: Head = { version: "", at: Math.floor(now / 1000), roles: n, families: families.length, companies, places, countries, regions: states, labels, catalogue: catalogueIds, pages: [] };
  head.pages = publicPages(head, c);
  const zipped = new Map([...packs].map(([bucket, rows]) => [bucket, gzipSync(JSON.stringify(Object.fromEntries(Object.entries(rows).sort(([a], [b]) => (a < b ? -1 : 1)))), { level: 9 })]));
  head.version = createHash("sha256").update(c.posted).update(c.idLow).update(c.title).update(String(head.at)).digest("hex").slice(0, 16);
  return { head, columns: c, file: encode(head, c), packs: zipped, report: { roles: n, catalogue: fromCatalogue, wide: n - fromCatalogue, boards, companies: companies.length, places: places.length, pages: head.pages.length, held, queue, siteless: [...siteless].filter(([firm]) => !companies[firm][3]).map(([, e]) => e) } };
}

/** Counts every list once, then keeps those that are large and varied enough to publish. */
export function publicPages(head: Head, c: Columns): PageRow[] {
  const lists = new Map<string, { jobs: number; firms: Set<number>; newest: number }>();
  for (let i = 0; i < head.roles; i++)
    for (const path of listsOf(i, c, head)) {
      const list = lists.get(path);
      if (list) { list.jobs++; list.firms.add(c.company[i]); } else lists.set(path, { jobs: 1, firms: new Set([c.company[i]]), newest: c.posted[i] });
    }
  const ix = {
    head, byCountry: new Map(head.countries.map(([, slug], i) => [slug, i])), byCompany: new Map(head.companies.map(([slug], i) => [slug, i])),
    byPlace: new Map(head.places.flatMap(([at, slug], i) => (slug ? [[head.countries[at][1] + "/" + slug, i] as [string, number]] : []))),
  };
  const out: PageRow[] = [], kept = new Set(["/jobs"]);
  // Shorter addresses first, so a list is only published below one that is.
  for (const [path, { jobs, firms, newest }] of [...lists].sort((a, b) => a[0].length - b[0].length)) {
    if (jobs < 3) continue;
    const spec = parsePage(path, ix);
    if (!spec) throw Error("Unreadable list address " + path);
    const [least, employers] = MINIMUM[spec.kind], parent = lists.get(spec.parent);
    if (jobs < least || firms.size < employers || (parent && spec.kind !== "all" && parent.jobs === jobs)) continue;
    // A list that is nearly all of its parent answers the same question twice.
    if (parent && jobs >= parent.jobs * 0.93 && !["country", "city", "company"].includes(spec.kind)) continue;
    if (!kept.has(spec.parent)) continue;
    kept.add(path);
    out.push([path, jobs, firms.size, newest]);
  }
  return out.sort((a, b) => (a[0] < b[0] ? -1 : 1));
}
