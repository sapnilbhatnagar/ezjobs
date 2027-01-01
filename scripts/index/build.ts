// Turns what every lane read, plus the live catalogue, into one job index and its public pages.
// Pure: no network. See publish.ts for the scheduled run and local.ts for this machine.
import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
import { COUNTRIES } from "../../server/countries.ts";
import { searchPreview } from "../../server/discovery.ts";
import { branchJob, reviewBoard } from "../../server/indexReview.ts";
import { companyId, employerName, shortName } from "../../server/intake.ts";
import { ENGLISH as EN, PAYS, PART, RELOCATION as MOVE, saidOf, SOUGHT, toldOf, VISA as V, LIGHT_DAYS, type Light } from "../../server/jobLight.ts";
import { boardPlaces, cities, placesOf, states, type Spot } from "../../server/jobPlaces.ts";
import { reachOf, roams } from "../../server/remoteReach.ts";
import { startupSays, startupStage, type Said } from "../../server/startups.ts";
import { techEmployer, techWords } from "../../server/techEmployer.ts";
import { bucketOf, CURRENCIES, encode, ENGLISH, flagsOf, FREE, indexId, LISTED, PAID, precisionOf, PRICED, READ, RELOCATION, SENIOR, SITEMAP_SIZE, SPONSOR, TEAMS, TECH, VISA, workOf, type Columns, type Head, type PageRow, type RecordRow } from "../../shared/jobIndex/codec.ts";
import { sharedHost } from "../../shared/hiringHosts.ts";
import { AREAS, listsOf, MINIMUM, parsePage, slugOf, STAYS } from "../../shared/jobIndex/pages.ts";
import { ACROSS_EUROPE, ANYWHERE, EUROPE, isLand, REACH_SHIFT, STAND_INS } from "../../shared/jobIndex/reach.ts";
import { salaryPages } from "../../shared/jobIndex/salaries.ts";
import { classify, families, level, senior, titleTeam } from "../../shared/jobIndex/titles.ts";
import { placeName } from "../../shared/placeName.ts";
import { DEFAULT_POSTED, FRESH_DAYS } from "../../shared/postingWindows.ts";
import { techTitle } from "../../shared/techTitles.ts";
import { isOpenRole } from "../../src/lib/accessRules.ts";
import { agrees, registered, type Siteless, type Sites } from "./sites.ts";
import { ending, fingerprint, type Texts } from "./texts.ts";

/** "at" is when the employer's own list last confirmed these roles, and "site" the website its adverts name. */
export type Feed = { names: (string | undefined)[]; lights: Light[]; at?: number; site?: string };
/** The better of the site's own name and the open directory's, by hiring system. "acmeinc" is an address, not a name. */
export const boardNames = (lane: string, b: { name?: string; listed?: string }) =>
  ["oracle", "successfactors", "bamboohr", "jobvite", "homerun"].includes(lane) && !(lane === "bamboohr" && /^[a-z0-9-]*$/.test(b.listed ?? "")) ? [b.listed, b.name] : [b.name, b.listed];
export type CatalogueRow = [id: string, title: string, company_id: string, name: string, team: string, workplace: string, published_at: string, precision: string, scope: string,
  min: number | null, max: number | null, currency: string | null, substantive: boolean, cities: string[], country?: string, label?: string];
export type CatalogueCity = { id: string; label: string; country: string; country_code: string };
export interface Input {
  /** Keyed "system:address". */
  feeds: Map<string, Feed>;
  catalogue: CatalogueRow[]; cities: CatalogueCity[];
  /** Boards the catalogue already reads itself, "system:address" as the catalogue spells them. */
  registered: Set<string>;
  /** Texts of the catalogue's own roles, read once each. See texts.ts. */
  texts?: Texts;
  /** Boards cleared for the index, with a name where a person had to state it. Without a list every board that passes review is used. */
  approved?: Map<string, string | undefined>;
  /** Whether an employer with roles in these UK places is on the register of licensed sponsors. */
  sponsors?: (name: string, places: string[]) => boolean;
  /** Employers' own websites, found earlier, for the ones whose hiring system does not show their logo. */
  sites?: Sites;
  /** Employers read by name: technology or not (tech.txt). Everyone else is judged by their adverts. */
  tech?: Map<string, boolean>;
  /** The same for startups (startups.txt). Nobody is called one before the names were read, so without a list there are none. */
  startups?: Map<string, boolean>;
  /** Lists and salary pages of the last index. Each stays until it is clearly too small. */
  published?: ReadonlySet<string>;
  /** Jobs the index can hold. */
  most?: number;
  now: number;
}
type Draft = { posted: number; key: string; /** Where it was read. */ board?: string; catalogue: number; company: number; label: string; title: string; families: number[]; flags: number; pay?: Light["pay"]; places: number[]; record?: RecordRow; preview?: string };

const world = new Intl.DisplayNames(["en"], { type: "region" });
const landName = (code: string) => STAND_INS[code]?.[1] ?? COUNTRIES[code]?.name ?? world.of(code) ?? code;
/** The employer's wording, with codes written out and postcodes left off. */
export function readableLabel(label: string, country: string) {
  const text = label.replace(/\s+/g, " ").replace(/\s*\+\s*\d+ more.*$/i, "").replace(/,\s*(?=,|$)/g, "").replace(/(?:,\s*[A-Z]{0,2}[\d][\dA-Z -]{2,9})+$/, "").replace(/,\s*(?:US|USA)$/i, ", United States").replace(/,\s*([A-Z]{2})$/, (whole, code) => (code === country && code !== "US" ? ", " + landName(code) : whole)).trim();
  // A column heading in place of a town says nothing.
  return (/^(?:location|ubicación|standort|lieu|ort)$/i.test(text) ? "" : placeName(text).slice(0, 140)) || landName(country);
}

/** The page an employer's logo is read from, or nothing when only its initials are certain. */
export function employerSite(board: string, link: string, name: string, stated?: string) {
  const [, lane, slug] = /^([a-z]+):(.+)$/.exec(board)!;
  if (lane === "ashby") return "https://jobs.ashbyhq.com/" + slug;
  if (lane === "greenhouse") return "https://job-boards.greenhouse.io/" + slug;
  if (lane === "bamboohr") return `https://${slug.toLowerCase()}.bamboohr.com/careers`;
  if (lane === "lever") return slug.startsWith("eu/") ? "https://jobs.eu.lever.co/" + slug.slice(3) : "https://jobs.lever.co/" + slug;
  const host = stated ?? new URL(link).hostname;
  // A careers subdomain often has no icon of its own.
  return sharedHost.test(host) ? "" : "https://" + (agrees(host, name) ? registered(host) : host);
}

/** Jobs the index can hold: Cloudflare gives it 128 MB, and this many take about 95 with room for searches. */
const MOST = 700_000;

/** Select only reviewed, free vacancies after merging and the inventory cap. Check both ends of the short
 *  excerpt against all wider roles, including locked ones. A template may start with a different team name. */
function listPreviews(drafts: Draft[], head: Head, c: Columns, fresh: number) {
  const pages = new Set(head.pages.map(([path]) => path)), phrases = new Map<string, number>();
  const excerpts = (text: string) => {
    const words = text.toLowerCase().match(/\p{L}+/gu) ?? [];
    return words.length < 40 ? [words.join(" ")] : [words.slice(0, 24).join(" "), words.slice(-24).join(" ")];
  };
  const candidates: number[] = [];
  let total = 0, free = 0, confirmedWithText = 0, useful = 0;
  for (let i = 0; i < head.roles && c.posted[i] >= fresh; i++) {
    const d = drafts[i];
    if (d.catalogue || !d.record) continue;
    total++;
    if (d.record[1]) for (const key of excerpts(d.record[1])) phrases.set(key, (phrases.get(key) ?? 0) + 1);
    if (!(d.flags & FREE)) continue;
    free++;
    if (!d.preview) continue;
    confirmedWithText++;
    if (!searchPreview(d.record[0], d.preview)) continue;
    useful++;
    const company = head.companies[d.company][0], family = families[d.families[0]];
    if (!indexId.test(company + "-x" + d.key) || !family) continue;
    if (!pages.has("/jobs/company/" + company) && !pages.has("/jobs/role/" + family.slug) &&
        !d.places.slice(0, 3).some(p => pages.has("/jobs/" + head.countries[head.places[p][0]][1]))) continue;
    candidates.push(i);
  }
  // The existing advert fingerprint keeps the sample stable across builds and feed ordering changes.
  const unique = candidates.filter(i => excerpts(drafts[i].record![1]).every(key => phrases.get(key) === 1));
  unique.sort((a, b) => drafts[a].key < drafts[b].key ? -1 : drafts[a].key > drafts[b].key ? 1 : 0);
  const links = new Set<string>(), employers = new Set<number>();
  for (const i of unique) {
    const d = drafts[i], record = d.record!;
    if (links.has(record[0])) continue;
    links.add(record[0]);
    employers.add(d.company);
    c.flags[i] |= LISTED;
    record[1] = d.preview!;
    if (links.size === SITEMAP_SIZE) break;
  }
  return { total, free, confirmedWithText, useful, unique: unique.length, listed: links.size, employers: employers.size };
}

export function build(input: Input) {
  const { now } = input, since = (days: number) => Math.floor(now / 1000) - days * 86400, oldest = since(LIGHT_DAYS), usual = since(DEFAULT_POSTED), fresh = since(FRESH_DAYS);
  const companies: Head["companies"] = [], companyAt = new Map<string, number>(), countries: Head["countries"] = [], countryAt = new Map<string, number>();
  const places: Head["places"] = [], placeAt = new Map<string, number>(), held: Record<string, string[]> = {}, queue: { board: string; name: string; roles: number }[] = [];
  const company = (id: string, name: string) => {
    let at = companyAt.get(id);
    if (at === undefined) { at = companies.length; companyAt.set(id, at); companies.push([id, name, 0]); }
    return at;
  };
  const country = (code: string) => {
    let at = countryAt.get(code);
    if (at === undefined) { at = countries.length; countryAt.set(code, at); countries.push([code, STAND_INS[code]?.[0] ?? slugOf(landName(code)), landName(code)]); }
    return at;
  };
  const place = (code: string, slug: string, name: string, region = "", lat = 0, lng = 0) => {
    const key = code + "/" + slug + "/" + (slug ? "" : region);
    let at = placeAt.get(key);
    if (at === undefined) { at = places.length; placeAt.set(key, at); places.push([country(code), slug, name, region, lat, lng]); }
    return at;
  };
  const spot = (s: Spot) => { if (s.city < 0) return place(s.country, "", "", s.region); const [slug, name, region, , lat, lng] = cities[s.country][s.city]; return place(s.country, slug, name, region, lat, lng); };
  const drafts: Draft[] = [], taken = new Map<string, Draft | undefined>(), abroad = new Map<string, Draft>(), catalogueIds: string[] = [];
  /** What an employer hires through, how many technology words each of its adverts uses, and what it says about being a startup. */
  const traits = new Map<number, { systems: Set<string>; words: number[]; said: Said[] }>(), traitsOf = (firm: number) => traits.get(firm) ?? traits.set(firm, { systems: new Set(), words: [], said: [] }).get(firm)!;
  const once = (firm: number, title: string, at: number | string) => firm + "|" + title.toLowerCase().replace(/\s+/g, " ") + "|" + at;
  const take = (d: Draft) => { for (const p of d.places) { taken.set(once(d.company, d.title, p), d); if (d.catalogue) abroad.set(once(d.company, d.title, "c" + places[p][0]), d); } };
  // These boards say "Visa Sponsorship Available: No", or only that some roles may qualify. Readings from before
  // that was understood carry no SOUGHT mark, and the next daily read replaces them.
  const misread = new Set(["successfactors:careers.bv.com", "lever:allegiantair", "greenhouse:archer56", "greenhouse:kodiak", "ashby:osmo", "greenhouse:butternutbox", "greenhouse:gibsondunn"]);
  const said = (board: string, flags: number) => (flags & SOUGHT || !misread.has(board.toLowerCase()) ? flags : flags & ~V);
  const offers = (flags: number, read: unknown) => (flags & EN ? ENGLISH : 0) | (flags & V ? VISA : 0) | (flags & MOVE ? RELOCATION : 0) | (read ? (flags & PART ? 0 : READ) | (flags & SOUGHT ? PRICED : 0) | (flags & PAYS ? PAID : 0) : 0);
  // A catalogue id ends with a fingerprint of the board and the advert, so the same advert is recognised exactly.
  const own_ = new Map([...input.registered].map((b) => [b.toLowerCase(), b])), exact = new Map<string, Draft>();

  // The live catalogue first: its roles keep their own addresses and are never replaced.
  const known = new Map(input.cities.map((c) => [c.id, c])), nowhere = boardPlaces([]);
  const catalogueSpots = (scope: string, ids: string[], listed?: string, label?: string) => {
    const spots = new Set<number>();
    for (const c of ids.map((i) => known.get(i)).filter((c): c is CatalogueCity => !!c)) {
      if (scope === "country" || c.id.startsWith("country:")) { spots.add(place(c.country_code, "", "")); continue; }
      const match = cities[c.country_code]?.find(([slug]) => slug === c.id);
      spots.add(place(c.country_code, c.id, c.label, match?.[2] ?? "", match?.[4] ?? 0, match?.[5] ?? 0));
    }
    if (!spots.size && listed) for (const s of placesOf(label, listed, nowhere)) if (s.country === listed) spots.add(spot(s));
    if (!spots.size && listed) spots.add(place(listed, "", ""));
    return spots;
  };
  for (const [id, title, company_id, name, team, workplace, published, precision, scope, min, max, currency, substantive, ids, listed, label] of input.catalogue) {
    const posted = Math.floor(Date.parse(published) / 1000);
    // An employer's test advert can be titled with a single letter.
    if (!(posted >= fresh) || posted * 1000 > now || !/\p{L}{2}/u.test(title)) continue;
    const spots = catalogueSpots(scope, ids, listed, label);
    if (!spots.size) continue;
    const shown = shortName(employerName(name) ?? name), firm = company(companyId(shown) || companyId(company_id), shown), at = [...spots];
    catalogueIds.push(id);
    traitsOf(firm).systems.add(id.slice(0, id.indexOf("-")));
    const work = ["Not stated", "Remote", "Hybrid", "On-site"].indexOf(workplace), text = input.texts?.[id];
    // A role that became free shows as a preview until its whole advert has been read.
    const free = isOpenRole(id, company_id) && (!text || !!text.url);
    if (text?.site && !sharedHost.test(new URL(text.site).hostname)) companies[firm][3] ||= text.site;
    const pay: Light["pay"] = currency === "GBP" && min ? [min, max ?? min, "GBP"] : text?.pay;
    drafts.push({
      posted, key: "", catalogue: catalogueIds.length, company: firm, label: scope === "regional" && label && at.every((p) => !places[p][1]) ? placeName(label).slice(0, 140) : "", title, families: classify(title) ?? [], places: at,
      flags: flagsOf(precision === "exact" ? 0 : precision === "day" ? 1 : 2, Math.max(0, work), Math.max(0, TEAMS.indexOf(team as "Design")), level(title)) | (senior(title) ? SENIOR : 0) | (free ? FREE : 0) | (substantive !== false || text ? LISTED : 0) | (text ? offers(text.flags, true) : 0) |
        (work === 1 && label ? reachOf(label, (part) => placesOf(part, null, nowhere).length > 0, "") << REACH_SHIFT : 0),
      pay,
      // A free role shows its whole advert and its address. A locked one keeps its preview only.
      record: !text ? undefined : free ? (text.url && text.stated ? [text.url, text.text, "", { ...text.stated, ...(pay ? { pay } : {}) }] : undefined) : ["", text.text, ""],
    });
    const draft = drafts.at(-1)!, mark = ending(id);
    if (mark) exact.set(mark, draft);
    take(draft);
  }
  const fromCatalogue = drafts.length;

  const siteless = new Map<number, Siteless>(), boards = new Set<string>(), verdicts = new Map<string, ReturnType<typeof reviewBoard> | undefined>(), newer = new Map<string, Map<string, Draft>>();
  // Oracle and Workday systems can publish one requisition on several sites. The largest site keeps it.
  const requisitions = new Set<string>();
  // The largest boards first, so a small copy of the same employer never displaces it.
  const feeds = [...input.feeds].map(([board, feed]) => ({ board, feed, size: feed.lights.filter((l) => l.posted >= usual).length })).sort((a, b) => b.size - a.size || (a.board < b.board ? -1 : 1));
  let roles = 0, firms = 0;
  // First what every page and list shows, as if there were nothing older. Then the older adverts that are still
  // open, so that none of them takes the place of a newer one.
  for (const late of [false, true]) {
    if (late) {
      roles = drafts.length; firms = companies.length;
      // The catalogue shows these itself.
      for (const [, title, company_id, name, , , published, , scope, , , , , ids, listed, label] of input.catalogue) {
        const posted = Math.floor(Date.parse(published) / 1000), own = shortName(employerName(name) ?? name), firm = companyAt.get(companyId(own) || companyId(company_id));
        if (firm === undefined || posted >= fresh || posted < usual) continue;
        for (const p of catalogueSpots(scope, ids, listed, label)) if (!taken.has(once(firm, title, p))) taken.set(once(firm, title, p), undefined);
      }
    }
    for (const { board, feed } of feeds) {
      const source = own_.get(board.toLowerCase()), own = source !== undefined, confirmedAt = feed.at;
      const confirmed = confirmedAt !== undefined && now - confirmedAt <= 36 * 3600000;
      // Older than three weeks, a role needs the employer's list to have named it in the last day and a half, and a
      // description. The catalogue shows its own boards' roles itself for as long as the Job List goes back.
      const lights = feed.lights.filter((l) => (late ? l.posted < usual && l.posted >= oldest && confirmed && !!l.text : l.posted >= fresh || (l.posted >= usual && confirmed && !own && !!l.text)));
      if (!lights.length) continue;
      if (late) lights.sort((a, b) => b.posted - a.posted);
      let verdict = verdicts.get(board);
      if (!verdicts.has(board)) {
        verdict = reviewBoard(board, feed.names, lights, input.approved?.get(board.toLowerCase()));
        if ("held" in verdict) { (held[verdict.held] ??= []).push(board); verdict = undefined; }
        else if (!own && input.approved && !input.approved.has(board.toLowerCase())) { queue.push({ board, name: verdict.name, roles: lights.length }); verdict = undefined; }
        verdicts.set(board, verdict);
      }
      if (!verdict || "held" in verdict) continue;
      const evidence = boardPlaces((late ? feed.lights : lights).map((l) => l.label)), firm = company(verdict.company, verdict.name), merged = new Map<string, Draft>(), about = traitsOf(firm);
      about.systems.add(board.slice(0, board.indexOf(":")));
      for (const l of lights) if (l.text) {
        about.words.push(toldOf(l.flags) ?? techWords(l.long || l.text));
        // An advert read before anyone looked counts only when its opening lines say it.
        const mark = saidOf(l.flags) ?? (startupSays(l.long || l.text) || undefined);
        if (mark !== undefined) about.said.push(mark);
      }
      const system = /^(?:oracle|workday):[^/]+\//.exec(board)?.[0];
      for (const l of lights) {
        const number = system && system + l.id.slice(l.id.lastIndexOf(":") + 1);
        if (number && requisitions.has(number)) continue;
        const title = l.title.slice(0, 200), kinds = classify(title), spots = placesOf(l.label, l.country, evidence);
        const remote = l.work === 1, open = remote ? l.open ?? 0 : 0;
        if (!kinds || branchJob(verdict.company, title) || (!spots.length && !(remote && roams(l.label)))) continue;
        if (number) requisitions.add(number);
        const at = [...new Set(spots.map(spot))];
        // A remote role that names a region, or nothing, is listed in the employer's words without a country.
        const acrossEurope = !!(open & EUROPE) && !spots.some((s) => AREAS.europe.lands.has(s.country));
        if (acrossEurope) at.push(place(ACROSS_EUROPE, "", "")); else if (!at.length) at.push(place(ANYWHERE, "", ""));
        // The catalogue reads its own boards more often, so there one title in one country is one role.
        // Its copy stays and learns what the advert says about language, visas and pay.
        const twin = own ? exact.get(fingerprint(source, l.id)) : undefined;
        const live = twin ?? at.map((p) => (own ? abroad.get(once(firm, title, "c" + places[p][0])) : undefined) ?? taken.get(once(firm, title, p))).find((d) => d?.catalogue);
        if (live) {
          live.flags |= offers(said(board, l.flags), l.text) | (workOf(live.flags) === 1 ? open << REACH_SHIFT : 0); live.pay ??= l.pay;
          // coveredBy skips a second text read for locked adverts. Only the original board and posting
          // can supply the missing preview for search. A title and location match alone is insufficient.
          if (twin && !(twin.flags & (LISTED | FREE)) && precisionOf(twin.flags) === 0 && !l.day &&
              twin.posted === l.posted && twin.title === l.title && confirmed && confirmedAt <= now &&
              l.posted * 1000 <= confirmedAt && l.body && l.text && l.long && !(l.flags & PART) &&
              searchPreview(l.url, l.long)) {
            twin.record = ["", l.long, ""];
            twin.flags |= LISTED;
          }
          // Other previews remain available to readers. Free roles need the full advert.
          if (l.text) for (const d of twin ? [twin] : [live, ...at.map((p) => taken.get(once(firm, title, p)))]) if (d?.catalogue && !(d.flags & FREE)) d.record ??= ["", l.long || l.text, ""];
          continue;
        }
        // One vacancy advertised in several towns counts once and is listed in each of them. Oracle's
        // short text is often the same for every advert, so there only the same towns count as one.
        const one = title.toLowerCase() + "|" + (l.body && !board.startsWith("oracle:") ? l.body : at.join()), same = merged.get(one);
        // The same words as a newer advert on this site: still that one vacancy.
        if (late && newer.get(board)?.has(one)) continue;
        if (same) { for (const p of at) if (same.places.length < 16 && !same.places.includes(p)) same.places.push(p); if (same.places.every((p) => isLand(countries[places[p][0]][0]))) same.label = ""; same.posted = Math.max(same.posted, l.posted); continue; }
        const free = at.filter((p) => { const key = once(firm, title, p); return !taken.has(key) || taken.get(key)?.board === board; });
        if (!free.length) continue;
        const hash = createHash("sha256").update(board + ":" + l.id).digest("hex").slice(0, 12), id = `${verdict.company}-x${hash}`;
        const apply = isOpenRole(id, verdict.company);
        merged.set(one, {
          posted: l.posted, key: hash, board, catalogue: 0, company: firm, label: !acrossEurope && spots.length && spots.every((s) => s.city >= 0) ? "" : spots.length ? readableLabel(l.label, spots[0].country) : l.label.trim() ? readableLabel(l.label, ANYWHERE) : "Remote", title, families: kinds, places: free, pay: l.pay,
          flags: flagsOf(l.day ? 1 : 0, l.work ?? 0, Math.max(0, TEAMS.indexOf(titleTeam(title, kinds) as "Design")), level(title)) | (senior(title) ? SENIOR : 0) | offers(said(board, l.flags), l.text) | (open << REACH_SHIFT) | (apply ? FREE : 0),
          record: [l.url, l.text, l.label],
          // A confirmed employer feed and an original posting date are required even within the first 21 days.
          preview: apply && confirmed && confirmedAt <= now && l.posted >= fresh && l.posted * 1000 <= confirmedAt &&
            l.body && l.text && !(l.flags & PART) && (spots.length || open) ? l.long || l.text : undefined,
        });
      }
      if (!merged.size) continue;
      const found = input.sites?.[verdict.company]?.site;
      companies[firm][3] ||= (found && "https://" + found) || employerSite(board, lights[0].url, verdict.name, feed.site) || undefined;
      if (!companies[firm][3] && !siteless.has(firm)) siteless.set(firm, { id: verdict.company, name: verdict.name, board, link: lights[0].url, lands: [...new Set([...merged.values()].flatMap((d) => d.places.map((p) => countries[places[p][0]][0])))] });
      boards.add(board);
      if (!late) newer.set(board, merged);
      for (const d of merged.values()) { take(d); drafts.push(d); }
    }
  }

  if (input.sponsors) {
    const home = new Map<number, Set<string>>();
    for (const d of drafts) for (const p of d.places) if (countries[places[p][0]][0] === "GB" && places[p][1]) (home.get(d.company) ?? home.set(d.company, new Set()).get(d.company)!).add(places[p][1]);
    for (const [firm, towns] of home) if (input.sponsors(companies[firm][1], [...towns])) companies[firm][2] = 1;
  }

  // The Job List and the map open on technology employers and on technology work at any other one.
  const hiring = new Map<number, string[]>(), technical = new Map<string, boolean>();
  for (const d of drafts) { (hiring.get(d.company) ?? hiring.set(d.company, []).get(d.company)!).push(d.title); if (!technical.has(d.title)) technical.set(d.title, techTitle(d.title)); }
  const startups: { slug: string; name: string; stage: number; roles: number }[] = [];
  for (const [firm, { length }] of hiring) {
    const [slug, name] = companies[firm], read = input.startups?.get(slug), stage = startupStage(traitsOf(firm).said) || (read ? 1 : 0);
    if (!stage || read === false) continue;
    startups.push({ slug, name, stage, roles: length });
    if (input.startups) companies[firm][4] = stage;
  }
  const techFirms = new Set([...hiring].filter(([firm, titles]) => input.tech?.get(companies[firm][0]) ?? (!!companies[firm][4] || techEmployer({ name: companies[firm][1], titles, ...traitsOf(firm) }))).map(([firm]) => firm));

  for (const d of drafts) if (d.catalogue && d.record) d.key = createHash("sha256").update(catalogueIds[d.catalogue - 1]).digest("hex").slice(0, 12);
  drafts.sort((a, b) => b.posted - a.posted || (a.key < b.key ? -1 : a.key > b.key ? 1 : a.catalogue - b.catalogue));
  // Beyond that the oldest adverts go first.
  const cut = Math.max(0, drafts.length - (input.most ?? MOST));
  drafts.length -= cut; roles = Math.min(roles, drafts.length);
  const n = drafts.length, labels: string[] = [], labelAt = new Map<string, number>(), encoder = new TextEncoder(), titleAt = new Map<string, number>();
  for (const d of drafts) if (!titleAt.has(d.title)) titleAt.set(d.title, titleAt.size);
  const titles = [...titleAt.keys()].map((t) => encoder.encode(t));
  const c: Columns = {
    posted: new Uint32Array(n), idHigh: new Uint16Array(n), idLow: new Uint32Array(n), catalogue: new Uint32Array(n), company: new Uint32Array(n), label: new Uint32Array(n), family: new Uint8Array(n), family2: new Uint8Array(n), family3: new Uint8Array(n),
    flags: new Uint32Array(n), payMin: new Uint16Array(n), payMax: new Uint16Array(n), currency: new Uint8Array(n), placeAt: new Uint32Array(n + 1), place: new Uint16Array(drafts.reduce((s, d) => s + d.places.length, 0)),
    titleAt: new Uint32Array(titles.length + 1), title: new Uint8Array(titles.reduce((s, t) => s + t.length, 0)), titleOf: new Uint32Array(n),
  };
  if (places.length > 65535) throw Error("Too many places for the index");
  const packs = new Map<number, Record<string, RecordRow>>();
  let p = 0;
  titles.forEach((t, i) => { c.title.set(t, c.titleAt[i]); c.titleAt[i + 1] = c.titleAt[i] + t.length; });
  drafts.forEach((d, i) => {
    c.posted[i] = d.posted; c.catalogue[i] = d.catalogue; c.company[i] = d.company;
    if (d.key) { c.idHigh[i] = parseInt(d.key.slice(0, 4), 16); c.idLow[i] = parseInt(d.key.slice(4), 16); }
    if (d.label) { let at = labelAt.get(d.label); if (!at) { labels.push(d.label); at = labels.length; labelAt.set(d.label, at); } c.label[i] = at; }
    c.family[i] = (d.families[0] ?? -1) + 1; c.family2[i] = (d.families[1] ?? -1) + 1; c.family3[i] = (d.families[2] ?? -1) + 1;
    c.flags[i] = d.flags | (companies[d.company][2] && d.places.some((x) => countries[places[x][0]][0] === "GB") ? SPONSOR : 0) | (techFirms.has(d.company) || technical.get(d.title) ? TECH : 0);
    if (d.pay) { c.payMin[i] = Math.round(d.pay[0] / 100); c.payMax[i] = Math.round(d.pay[1] / 100); c.currency[i] = Math.max(0, CURRENCIES.indexOf(d.pay[2] as "GBP")); }
    c.placeAt[i] = p; for (const x of d.places) c.place[p++] = x;
    c.titleOf[i] = titleAt.get(d.title)!;
    if (d.record) { const bucket = bucketOf(c.idLow[i]); let pack = packs.get(bucket); if (!pack) packs.set(bucket, pack = {}); pack[d.key] = d.record; }
  });
  c.placeAt[n] = p;

  const head: Head = { version: "", at: Math.floor(now / 1000), roles, older: n - roles, hiring: firms, families: families.length, companies, places, countries, regions: states, labels, catalogue: catalogueIds, pages: [] };
  head.pages = publicPages(head, c, input.published);
  head.salaries = salaryPages(head, c, input.published);
  const searchPreviews = listPreviews(drafts, head, c, fresh);
  const zipped = new Map([...packs].map(([bucket, rows]) => [bucket, gzipSync(JSON.stringify(Object.fromEntries(Object.entries(rows).sort(([a], [b]) => (a < b ? -1 : 1)))), { level: 9 })]));
  head.version = createHash("sha256").update(c.posted).update(c.idLow).update(c.title).update(c.flags).update(String(head.at)).digest("hex").slice(0, 16);
  return { head, columns: c, file: encode(head, c), packs: zipped, report: { roles, older: n - roles, searchPreviews, ...(cut ? { cut } : {}), catalogue: fromCatalogue, wide: roles - fromCatalogue, technology: { employers: [...techFirms].filter((firm) => firm < firms).length, roles: c.flags.subarray(0, roles).reduce((sum, g) => sum + (g & TECH ? 1 : 0), 0) }, startups: startups.sort((x, y) => y.roles - x.roles), boards: boards.size, companies: firms, places: places.length, pages: head.pages.length, salaries: head.salaries.length, held, queue, siteless: [...siteless].filter(([firm]) => !companies[firm][3]).map(([, e]) => e) } };
}

/** Countries that send EzJobs and sites like it the most visitors looking for remote work. */
const ASKED = new Set(["india", "nigeria", "kenya", "egypt"]);
/** Counts every list once, then keeps those that are large and varied enough to publish. */
export function publicPages(head: Head, c: Columns, published?: ReadonlySet<string>): PageRow[] {
  const lists = new Map<string, { jobs: number; firms: Set<number>; newest: number }>(), fresh = head.at - FRESH_DAYS * 86400;
  // Newest first, so the first older role ends the count.
  for (let i = 0; i < head.roles && c.posted[i] >= fresh; i++)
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
    const stays = published?.has(path), [least, employers] = MINIMUM[spec.kind].map((n) => (stays ? Math.ceil(n * STAYS) : n)), parent = lists.get(spec.parent);
    if (jobs < least || firms.size < employers || (parent && spec.kind !== "all" && parent.jobs === jobs)) continue;
    // A list that is nearly all of its parent answers the same question twice.
    if (!stays && parent && jobs >= parent.jobs * 0.93 && !["country", "city", "company"].includes(spec.kind)) continue;
    // Where nearly every remote role open to a country is based there, its own remote list already answers this.
    // And where hardly any role names the country, its list would only repeat the one for its whole region.
    const based = spec.home ? lists.get(`/jobs/${spec.home}/remote`)?.jobs ?? 0 : 0;
    if (spec.home && spec.home !== "worldwide" && based < 3 && !ASKED.has(spec.home)) continue;
    if (!stays && spec.home && (lists.get(path.replace(`/jobs/remote/${spec.home}`, `/jobs/${spec.home}/remote`))?.jobs ?? 0) >= jobs * 0.93) continue;
    if (!kept.has(spec.parent)) continue;
    kept.add(path);
    out.push([path, jobs, firms.size, newest]);
  }
  return out.sort((a, b) => (a[0] < b[0] ? -1 : 1));
}
