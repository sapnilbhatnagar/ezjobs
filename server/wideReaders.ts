// Readers for hiring systems that only feed the job index. Each one reads an employer's own public
// careers endpoint, newest first, and stops at roles older than the index keeps. A date is always
// the employer's: when a list has none, the advert is read once and its date is remembered.
import { numericEntity, stripHtml, workdayParts, type BoardJobs, type SourcedJob } from "./atsAdapters.ts";
import { classify } from "../shared/jobIndex/titles.ts";
import { boardPlaces, isCountry, placesOf, states } from "./jobPlaces.ts";
import { LIGHT_DAYS } from "./jobLight.ts";
import { sharedHost } from "../shared/hiringHosts.ts";

export interface Reader {
  /** Waits for the lane's next turn. Resolves to null on a missing page and throws "limited" on a 429.
   *  "follow" also accepts an answer from the employer's own address. */
  get(url: string, init?: RequestInit & { json?: unknown; follow?: boolean }): Promise<{ text: string; json(): any } | null>;
  now: number;
  /** Adverts already read: false when it was out of scope, or the date and text flags kept. */
  known(id: string): "skip" | "kept" | undefined;
}
export const WIDE = ["oracle", "successfactors", "rippling", "bamboohr", "pinpoint", "workday", "phenom", "paylocity", "adp", "jazzhr", "softgarden", "breezy", "eightfold", "jobvite", "gem", "homerun"] as const;
export type Wide = (typeof WIDE)[number];
type Result = { jobs: SourcedJob[]; employer?: string; /** The host of the employer's own website, where its adverts state it. */ site?: string; /** Adverts read and found out of scope. */ skipped?: string[]; /** Still listed, unchanged since the last read. */ kept?: string[]; total?: number };

const blank = { workplace: null, remote: null, salaryText: null, salaryMin: null, salaryMax: null } as const;
const oldest = (now: number) => now - (LIGHT_DAYS + 1) * 86400000;
const day = (value: unknown) => (typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10) + "T00:00:00Z" : null);
const entity = (text: string) => text.replace(/&#(x[0-9a-f]+|\d+);/gi, numericEntity)
  .replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&quot;", '"').replaceAll("&apos;", "'").replaceAll("&nbsp;", " ").replaceAll("&hellip;", "…").replaceAll("&amp;", "&");
const inner = (html: string) => entity(html.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
const nothing = boardPlaces([]);
/** The advert's own JobPosting data, which employers publish for search engines. */
function posting(html: string): any {
  for (const [, block] of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)) try {
    const v = JSON.parse(block), found = [v?.["@graph"] ?? v].flat().find((x: any) => x?.["@type"] === "JobPosting");
    if (found) return found;
  } catch { /* another block may be valid */ }
  return null;
}
const land = (c: any): string => (typeof c === "string" ? c : typeof c?.name === "string" ? c.name : "").trim(), world = new Intl.DisplayNames(["en"], { type: "region" });
/** Who publishes the advert, and that employer's own website when it is stated. */
function publisher(d: any) {
  const who = d?.hiringOrganization, name = inner(land(who)) || undefined;
  try { const { hostname, protocol } = new URL(who.sameAs || who.url); return { employer: name, site: /^https?:$/.test(protocol) && !notSites.test(hostname) && !sharedHost.test(hostname) ? hostname : undefined }; } catch { return { employer: name }; }
}
const notSites = /(?:^|\.)(?:linkedin|facebook|instagram|twitter|x|youtube|indeed|glassdoor|google|bit|linktr)\.(?:com|ly|ee)$/;
/** A role from that data. "own" is what the employer's list states more clearly. */
function posted(id: string, url: string, d: any, own: Partial<SourcedJob> = {}): SourcedJob | null {
  if (!(Date.parse(d?.datePosted) > 0)) return null;
  const at = [d.jobLocation].flat().map((l: any) => l?.address ?? {}), codes = new Set(at.map((a: any) => land(a.addressCountry)).filter((c) => /^[A-Z]{2}$/.test(c))), pay = d.baseSalary?.value ?? {}, low = Number(pay.minValue ?? pay.value);
  // Where a remote advert names the countries people must live in, that is its place, not the office behind it.
  const remote = d.jobLocationType === "TELECOMMUTE", from = remote ? [d.applicantLocationRequirements].flat().map(land).filter(Boolean) : [], abroad = from.length > 0 && !from.some((c) => codes.has(c)) && (codes.size > 0 || !at.some((a: any) => a.addressLocality || a.addressRegion || typeof a === "string"));
  const label = abroad ? from.slice(0, 8).map((c) => (/^[A-Z]{2}$/.test(c) ? world.of(c) : c)).join("; ") : [...new Set(at.map((a: any) => (typeof a === "string" ? a : [a.addressLocality, a.addressRegion, land(a.addressCountry)].filter((x) => typeof x === "string" && x.trim()).join(", "))).filter(Boolean))].slice(0, 8).join("; ");
  return {
    ...blank, externalId: id, title: inner(String(d.title ?? "")), location: label || null, country: abroad ? (from.length === 1 && /^[A-Z]{2}$/.test(from[0]) ? from[0] : undefined) : codes.size === 1 ? [...codes][0] : undefined, remote: remote || null, url,
    jdText: stripHtml(d.description), postedAt: new Date(d.datePosted).toISOString(), postedPrecision: /T\d/.test(d.datePosted) ? "exact" : "day",
    ...(low > 0 && /^year/i.test(String(pay.unitText)) ? { salaryMin: low, salaryMax: Number(pay.maxValue) || low, salaryCurrency: d.baseSalary.currency, salaryInterval: "year" } : {}), ...own,
  };
}
/** Some lists print the day an advert was last refreshed. The older of the two dates is when it was posted. */
const older = (j: SourcedJob | null, listed: unknown): SourcedJob | null => (j && Date.parse(String(listed)) < Date.parse(j.postedAt!) ? { ...j, postedAt: new Date(String(listed)).toISOString(), postedPrecision: "exact" } : j);
/** Whether an advert is worth reading: the right kind of work, in a place that may be covered. */
const promising = (title: string, label: string | null, country?: string | null) =>
  classify(title) !== null && (placesOf(label, country, nothing).length > 0 || (!country && (!label || label.length < 40)));

async function oracle(slug: string, r: Reader): Promise<Result | null> {
  const [host, site] = slug.split("/"), origin = "https://" + host, jobs: SourcedJob[] = [];
  let total = 0;
  for (let offset = 0; offset < 4000; offset += 200) {
    const page = await r.get(`${origin}/hcmRestApi/resources/latest/recruitingCEJobRequisitions?onlyData=true&expand=requisitionList.secondaryLocations&finder=findReqs;siteNumber=${site},limit=200,offset=${offset},sortBy=POSTING_DATES_DESC`);
    const found = page?.json()?.items?.[0], list = found?.requisitionList as Record<string, any>[] | undefined;
    if (!Array.isArray(list)) return offset ? { jobs, total } : null;
    total = Number(found.TotalJobsCount) || total;
    for (const j of list) {
      const others = Array.isArray(j.secondaryLocations) ? j.secondaryLocations.map((s: any) => s?.Name).filter((n: unknown) => typeof n === "string").slice(0, 6) : [];
      const place = String(j.WorkplaceTypeCode ?? "") + " " + String(j.WorkplaceType ?? "");
      jobs.push({
        ...blank, externalId: "oracle:" + site + ":" + j.Id, title: String(j.Title ?? ""), location: [j.PrimaryLocation, ...others].filter(Boolean).join("; ") || null,
        country: j.PrimaryLocationCountry ?? undefined, workplace: /HYBRID/i.test(place) ? "Hybrid" : /REMOTE/i.test(place) ? "Remote" : /ON_?SITE/i.test(place) ? "On-site" : null,
        url: `${origin}/hcmUI/CandidateExperience/en/sites/${site}/job/${encodeURIComponent(String(j.Id))}`, jdText: stripHtml(j.ShortDescriptionStr), partial: true, postedAt: day(j.PostedDate), postedPrecision: "day",
      });
    }
    if (list.length < 200 || Date.parse(jobs.at(-1)?.postedAt ?? "") < oldest(r.now)) break;
  }
  const home = jobs.length ? await r.get(`${origin}/hcmUI/CandidateExperience/en/sites/${site}`) : null;
  const named = /<meta[^>]+property="og:site_name"[^>]+content="([^"]+)"/i.exec(home?.text ?? "")?.[1] ?? /<title>([^<]+)<\/title>/i.exec(home?.text ?? "")?.[1];
  return { jobs, total, employer: named ? inner(named) : undefined };
}

const months = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
// Date.UTC silently rolls invalid dates forward, which can make an old advert look fresh.
function calendarDay(year: number, month: number, day: number) {
  const date = new Date(Date.UTC(year, month, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month && date.getUTCDate() === day ? date.getTime() : NaN;
}
/** SuccessFactors career sites print dates in the site's own style. Only unmistakable ones are used. */
export function siteDate(text: string) {
  const t = text.trim().toLowerCase();
  let m = /^([a-z]{3})[a-z]*\.? (\d{1,2}), (\d{4})$/.exec(t);
  if (m && months.includes(m[1])) return calendarDay(Number(m[3]), months.indexOf(m[1]), Number(m[2]));
  m = /^(\d{1,2})[. ]+([a-zäéû]{3})[a-zäéû]*\.? (\d{4})$/.exec(t);
  const local: Record<string, number> = { mär: 2, mrt: 2, mai: 4, mei: 4, okt: 9, dez: 11, fév: 1, avr: 3, aoû: 7, déc: 11, ene: 0, abr: 3, ago: 7, dic: 11 };
  if (m) { const at = months.includes(m[2]) ? months.indexOf(m[2]) : local[m[2]]; if (at !== undefined) return calendarDay(Number(m[3]), at, Number(m[1])); }
  m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(t);
  if (m) return calendarDay(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
  return m ? calendarDay(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : NaN;
}
export function siteRows(html: string) {
  const rows: { path: string; title: string; label: string; date: number }[] = [];
  const blocks = html.split(/<tr[^>]+class="[^"]*data-row|<li[^>]+class="[^"]*job-tile/).slice(1);
  for (const b of blocks) {
    const link = /<a[^>]+href="(\/[^"]*\/job\/[^"]+|\/job\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/.exec(b);
    if (!link) continue;
    // Tiles print a heading beside the value, so the value's own element is read first.
    const label = /id="job-\d+-\w+-section-(?:location|city)-value"[^>]*>([\s\S]*?)<\/div>/i.exec(b)?.[1] ?? /class="[^"]*(?:jobLocation|section-field location|jobFacility-?location)[^"]*"[^>]*>([\s\S]*?)<\/(?:span|div)>/i.exec(b)?.[1] ?? "";
    const date = /class="[^"]*jobDate[^"]*"[^>]*>([\s\S]*?)<\/span>/i.exec(b)?.[1] ?? /id="job-\d+-desktop-section-date-value"[^>]*>([\s\S]*?)<\/div>/i.exec(b)?.[1] ?? "";
    rows.push({ path: entity(link[1]), title: inner(link[2]), label: inner(label).replace(/\s*\+\s*\d+ more.*$/i, ""), date: siteDate(inner(date)) });
  }
  return rows;
}
/** The feed writes "City, State, Country, postcode" and leaves out what it does not know. The last of its codes is the
 *  country, unless this feed never names America: "Dallas, TX, 75201" gives that away, so its "Atlanta, GA" is not Gabon. */
export function feedPlace(label: string, stateOnly = false) {
  const at = label.split(",").map((p) => p.trim()).filter(Boolean);
  while (at.length > 1 && /\d/.test(at.at(-1)!)) at.pop();
  const last = at.at(-1) ?? "", state = last in states && (!isCountry(last) || (stateOnly && !/^[A-Z\d]{1,3}$/.test(at.at(-2) ?? "")));
  return { city: at[0] ?? "", label: at.join(", "), country: state ? "US" : isCountry(last) ? last : undefined };
}
async function successfactors(host: string, r: Reader): Promise<Result | null> {
  const origin = "https://" + host, rows = new Map<string, ReturnType<typeof siteRows>[number]>();
  for (let start = 0, step = 25; start < 1500; start += step) {
    const page = await r.get(`${origin}/search/?q=&sortColumn=referencedate&sortDirection=desc&startrow=${start}`);
    if (!page) { if (start) break; return null; }
    const found = siteRows(page.text);
    if (!found.length) { if (start) break; return /<html/i.test(page.text) ? { jobs: [] } : null; }
    const before = rows.size;
    for (const row of found) rows.set(row.path, row);
    step = found.length;
    if (rows.size === before || found.every((f) => !(f.date >= oldest(r.now)))) break;
  }
  const recent = [...rows.values()].filter((x) => x.date >= oldest(r.now)), id = (path: string) => /\/(\d+)\/?(?:[?#].*)?$/.exec(path)?.[1] ?? "";
  if (!recent.length) return { jobs: [], total: rows.size };
  // One feed carries the text of every advert, so nothing is read advert by advert.
  const feed = recent.some((x) => promising(x.title, x.label)) ? await r.get(origin + "/sitemal.xml") : null;
  const texts = new Map<string, { text: string; label: string; employer: string }>();
  for (const item of feed?.text.split("<item>").slice(1) ?? []) {
    const tag = (name: string) => { const v = new RegExp(`<${name}>([\\s\\S]*?)</${name}>`).exec(item)?.[1] ?? ""; return /^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/.exec(v)?.[1] ?? entity(v); };
    texts.set(tag("g:id").trim() || id(tag("link").trim()), { text: tag("description"), label: inner(tag("g:location")), employer: tag("g:employer").trim() });
  }
  const names = new Map<string, number>(), stateOnly = [...texts.values()].some((t) => feedPlace(t.label).country === "US" && !/\bUS\b/.test(t.label));
  const jobs = recent.map((x): SourcedJob => {
    const more = texts.get(id(x.path));
    if (more?.employer) names.set(more.employer, (names.get(more.employer) ?? 0) + 1);
    // The page often shows the town alone. Its state comes from the feed. Without a feed entry the page's own wording is used.
    const { city, label, country } = feedPlace(more?.label ?? "", stateOnly), town = !x.label || x.label.toLowerCase() === city.toLowerCase();
    return { ...blank, externalId: "successfactors:" + id(x.path), title: x.title, location: (town && label) || x.label || null, country, url: origin + x.path, jdText: stripHtml(more?.text), postedAt: new Date(x.date).toISOString(), postedPrecision: "day" };
  }).filter((j) => /:\d+$/.test(j.externalId));
  return { jobs, employer: [...names].sort((a, b) => b[1] - a[1])[0]?.[0], total: rows.size };
}

/** Lists without dates: read each new advert once, then remember it until it leaves the list. */
async function eachNew<T>(r: Reader, items: Map<string, T>, title: (t: T) => string, place: (t: T) => [string | null, string | null | undefined], detail: (id: string, t: T) => Promise<SourcedJob | null>, limit = 150): Promise<Result> {
  const jobs: SourcedJob[] = [], skipped: string[] = [], kept: string[] = [];
  let reads = 0;
  for (const [id, item] of items) {
    const known = r.known(id);
    if (known === "kept") { kept.push(id); continue; }
    if (known === "skip" || !promising(title(item), ...place(item))) { skipped.push(id); continue; }
    // A very large list is finished on later days instead of holding up the lane.
    if (reads++ >= limit) continue;
    const job = await detail(id, item);
    if (job && Date.parse(job.postedAt ?? "") >= oldest(r.now)) jobs.push(job); else skipped.push(id);
  }
  return { jobs, skipped, kept, total: items.size };
}

async function rippling(slug: string, r: Reader): Promise<Result | null> {
  const items = new Map<string, any>();
  for (let page = 0; page < 20; page++) {
    const list = (await r.get(`https://api.rippling.com/platform/api/ats/v2/board/${slug}/jobs?page=${page}&pageSize=100`))?.json();
    if (!Array.isArray(list?.items)) { if (page) break; return null; }
    for (const i of list.items) { const old = items.get(i.id); if (old) old.locations.push(...(i.locations ?? [])); else items.set(i.id, { ...i, locations: [...(i.locations ?? [])] }); }
    if (page + 1 >= Number(list.totalPages)) break;
  }
  let employer: string | undefined;
  const label = (i: any) => [...new Set((i.locations as any[]).map((l) => l.name).filter(Boolean))].slice(0, 8).join("; ") || null;
  const result = await eachNew(r, items, (i) => i.name ?? "", (i) => [label(i), i.locations[0]?.countryCode], async (id, i) => {
    const d = (await r.get(`https://api.rippling.com/platform/api/ats/v2/board/${slug}/jobs/${id}`))?.json();
    if (!d) return null;
    employer ??= d.companyName;
    const range = d.payRangeDetails?.[0], kind = i.locations[0]?.workplaceType;
    return { ...blank, externalId: "rippling:" + id, title: d.name ?? i.name, location: label(i), country: i.locations[0]?.countryCode, workplace: kind === "HYBRID" ? "Hybrid" : kind === "REMOTE" ? "Remote" : kind === "ON_SITE" ? "On-site" : null,
      url: i.url, jdText: stripHtml([d.description?.role, d.description?.company].filter(Boolean).join("\n")), postedAt: day(d.createdOn), postedPrecision: "day" as const,
      ...(range?.frequency === "YEAR" ? { salaryMin: range.rangeStart, salaryMax: range.rangeEnd, salaryCurrency: range.currency, salaryInterval: "year" } : {}) };
  });
  return { ...result, employer };
}

async function bamboohr(slug: string, r: Reader): Promise<Result | null> {
  const list = (await r.get(`https://${slug}.bamboohr.com/careers/list`))?.json()?.result as any[] | undefined;
  if (!Array.isArray(list)) return null;
  const place = (i: any): [string | null, string | null] => {
    const l = i.atsLocation?.country ? i.atsLocation : i.location ?? {};
    return [[l.city, l.state ?? l.province, i.atsLocation?.country].filter(Boolean).join(", ") || null, null];
  };
  const result = await eachNew(r, new Map(list.map((i) => [String(i.id), i])), (i) => i.jobOpeningName ?? "", place, async (id, i) => {
    const d = (await r.get(`https://${slug}.bamboohr.com/careers/${id}/detail`))?.json()?.result?.jobOpening;
    if (!d) return null;
    const at = d.location ?? {}, label = [at.city, at.state, at.addressCountry].filter(Boolean).join(", ") || place(i)[0];
    return { ...blank, externalId: "bamboohr:" + id, title: d.jobOpeningName ?? i.jobOpeningName, location: label, workplace: { 1: "Remote", 2: "Hybrid" }[String(d.locationType) as "1"] ?? (String(d.locationType) === "0" ? "On-site" : null), remote: i.isRemote === true || null,
      url: `https://${slug}.bamboohr.com/careers/${id}`, jdText: stripHtml(d.description), postedAt: day(d.datePosted), postedPrecision: "day" as const };
  });
  // The open directory often knows only the address. The site states the employer's name.
  const employer = result.jobs.length ? (await r.get(`https://${slug}.bamboohr.com/careers/company-info`))?.json()?.result?.name : undefined;
  return { ...result, employer: typeof employer === "string" ? inner(employer) : undefined };
}

async function pinpoint(slug: string, r: Reader): Promise<Result | null> {
  const list = (await r.get(`https://${slug}.pinpointhq.com/postings.json`))?.json()?.data as any[] | undefined;
  if (!Array.isArray(list)) return null;
  let employer: string | undefined;
  const place = (i: any): [string | null, string | null] => [[i.location?.city ?? i.location?.name, i.location?.province].filter(Boolean).join(", ") || null, null];
  const result = await eachNew(r, new Map(list.map((i) => [String(i.id), i])), (i) => i.title ?? "", place, async (id, i) => {
    const page = await r.get(i.url);
    let ld: any;
    for (const [, block] of page?.text.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g) ?? []) try { const v = JSON.parse(block); if (v?.["@type"] === "JobPosting") ld = v; } catch { /* another block may be valid */ }
    if (!ld?.datePosted) return null;
    employer ??= ld.hiringOrganization?.name;
    const at = [ld.jobLocation].flat()[0]?.address ?? {}, country = typeof at.addressCountry === "string" ? at.addressCountry : at.addressCountry?.name;
    return { ...blank, externalId: "pinpoint:" + id, title: i.title, location: [at.addressLocality, at.addressRegion, country].filter(Boolean).join(", ") || place(i)[0], workplace: { hybrid: "Hybrid", remote: "Remote", onsite: "On-site" }[String(i.workplace_type) as "hybrid"] ?? null,
      url: i.url, jdText: stripHtml([i.description, i.key_responsibilities, i.skills_knowledge_expertise].filter(Boolean).join("\n")), postedAt: new Date(ld.datePosted).toISOString(), postedPrecision: /T\d/.test(ld.datePosted) ? "exact" as const : "day" as const };
  });
  return { ...result, employer };
}

/** Workday prints a relative day. "30+ days" is older than the index keeps. */
export function relativeDay(text: string, now: number) {
  const days = /today/i.test(text) ? 0 : /yesterday/i.test(text) ? 1 : Number(/(\d+)\s+days? ago/i.exec(text)?.[1] ?? NaN);
  return /\+/.test(text) || !Number.isFinite(days) ? null : new Date(Math.floor(now / 86400000 - days) * 86400000).toISOString();
}
async function workday(slug: string, r: Reader): Promise<Result | null> {
  const p = workdayParts(slug);
  if (!p) return null;
  const site = `https://${p.tenant}.${p.host}.myworkdayjobs.com`, jobs: SourcedJob[] = [];
  let total = 0;
  for (let offset = 0; offset < 600; offset += 20) {
    const page = (await r.get(`${site}/wday/cxs/${p.tenant}/${p.site}/jobs`, { method: "POST", json: { appliedFacets: {}, limit: 20, offset, searchText: "" } }))?.json();
    if (!Array.isArray(page?.jobPostings)) { if (offset) break; return null; }
    total ||= Number(page.total) || 0;
    const dates = page.jobPostings.map((j: any) => relativeDay(String(j.postedOn ?? ""), r.now));
    page.jobPostings.forEach((j: any, i: number) => {
      if (dates[i] && j.externalPath) jobs.push({ ...blank, externalId: "workday:" + (/_([A-Za-z0-9-]+)$/.exec(j.externalPath)?.[1] ?? j.externalPath), title: String(j.title ?? ""), location: j.locationsText ?? null, remote: /remote/i.test(String(j.remoteType ?? "")) || null, workplace: j.remoteType ?? null, url: `${site}/${p.site}${j.externalPath}`, jdText: null, postedAt: dates[i], postedPrecision: "day" });
    });
    if (page.jobPostings.length < 20 || dates.filter(Boolean).length * 4 < dates.length) break;
  }
  return { jobs, total };
}

const nations: Record<string, string> = { USA: "US", CAN: "CA", GBR: "GB", IRL: "IE", DEU: "DE", NLD: "NL", MEX: "MX", IND: "IN", AUS: "AU" };
async function paylocity(slug: string, r: Reader): Promise<Result | null> {
  const site = "https://recruiting.paylocity.com/recruiting/jobs/", page = await r.get(site + "All/" + slug);
  let list: any[] | undefined;
  try { list = JSON.parse(/window\.pageData\s*=\s*(\{[\s\S]*?\});?\s*<\/script>/.exec(page?.text ?? "")![1]).Jobs; } catch { /* no list on the page */ }
  if (!Array.isArray(list)) return null;
  const recent = list.filter((j) => !j.IsInternal && Date.parse(j.PublishedDate) >= oldest(r.now)), country = (j: any) => nations[j.JobLocation?.Country];
  const place = (j: any): [string | null, string | undefined] => [[j.JobLocation?.City, j.JobLocation?.State].filter(Boolean).join(", ") || j.LocationName || null, country(j)];
  let employer: string | undefined;
  const result = await eachNew(r, new Map(recent.map((j) => [String(j.JobId), j])), (j) => j.JobTitle ?? "", place, async (id, j) => {
    const url = site + "Details/" + id, d = posting((await r.get(url))?.text ?? "");
    employer ??= publisher(d).employer;
    return older(posted("paylocity:" + id, url, d, { title: j.JobTitle, location: place(j)[0], country: country(j), remote: j.IsRemote === true || null }), j.PublishedDate);
  });
  return { ...result, employer, total: list.length };
}

async function breezy(slug: string, r: Reader): Promise<Result | null> {
  const list = (await r.get(`https://${slug}.breezy.hr/json`))?.json() as any[] | undefined;
  if (!Array.isArray(list)) return null;
  const recent = list.filter((j) => Date.parse(j.published_date) >= oldest(r.now)), at = (j: any): any[] => (j.locations?.length ? j.locations : [j.location]).filter(Boolean);
  const place = (j: any): [string | null, string | undefined] => [[...new Set(at(j).map((l) => [l.city, l.state?.name, l.country?.name].filter(Boolean).join(", ") || l.name).filter(Boolean))].slice(0, 8).join("; ") || null, at(j).length === 1 ? at(j)[0].country?.id : undefined];
  const result = await eachNew(r, new Map(recent.map((j) => [String(j.id), j])), (j) => j.name ?? "", place, async (id, j) => {
    const [location, country] = place(j);
    return older(posted("breezy:" + id, j.url, posting((await r.get(j.url))?.text ?? ""), { title: j.name, location, country, remote: j.location?.is_remote === true || null, salaryText: j.salary || null }), j.published_date);
  });
  return { ...result, employer: list[0]?.company?.name, total: list.length };
}

async function gem(slug: string, r: Reader): Promise<Result | null> {
  const list = (await r.get(`https://api.gem.com/job_board/v0/${slug}/job_posts/`))?.json() as any[] | undefined;
  if (!Array.isArray(list)) return null;
  return { total: list.length, jobs: list.filter((j) => Date.parse(j.first_published_at) >= oldest(r.now)).map((j) => ({
    ...blank, externalId: "gem:" + j.id, title: String(j.title ?? ""), location: j.location?.name || (j.offices ?? []).map((o: any) => o?.location?.name || o?.name).filter(Boolean).slice(0, 6).join("; ") || null,
    workplace: { remote: "Remote", hybrid: "Hybrid", in_office: "On-site" }[String(j.location_type) as "remote"] ?? null, url: j.absolute_url, jdText: stripHtml(j.content), postedAt: j.first_published_at, postedPrecision: "exact" as const,
  })) };
}

/** Phenom sites list each advert with its first lines, in the order they were entered and not posted. */
async function phenom(slug: string, r: Reader): Promise<Result | null> {
  const [host, country, locale] = slug.split("/"), origin = "https://" + host, jobs: SourcedJob[] = [];
  let total = 0;
  for (let from = 0; from < 5000; from += 100) {
    const found = (await r.get(origin + "/widgets", { method: "POST", json: { lang: locale, deviceType: "desktop", country, pageName: "search-results", ddoKey: "refineSearch", sortBy: "Most recent", subsearch: "", from, jobs: true, counts: false, all_fields: [], size: 100, clearAll: false, jdsource: "facets", isSliderEnable: false, pageId: "page20", siteType: "external", keywords: "", global: true, selected_fields: {} } }))?.json()?.refineSearch;
    const list = found?.data?.jobs as any[] | undefined;
    if (!Array.isArray(list)) { if (from) break; return null; }
    total = Number(found.totalHits) || total;
    for (const j of list) {
      if (!j.jobSeqNo || !(Date.parse(j.postedDate) >= oldest(r.now))) continue;
      const several = (j.multi_location ?? []).filter((x: unknown) => typeof x === "string"), kind = [j.workplaceType, j.workType, j.remote, j.remoteType, j.jobWorkType].filter((x) => typeof x === "string").join(" ");
      jobs.push({
        ...blank, externalId: "phenom:" + j.jobSeqNo, title: String(j.title ?? ""), location: (several.length > 1 ? several.slice(0, 8).join("; ") : j.cityStateCountry || several[0] || j.location) || null,
        workplace: /hybrid/i.test(kind) ? "Hybrid" : /\bremote\b/i.test(kind) ? "Remote" : null, url: `${origin}/${country}/${locale.split("_")[0]}/job/${encodeURIComponent(j.jobSeqNo)}`, jdText: stripHtml(j.descriptionTeaser), partial: true,
        postedAt: new Date(j.postedDate).toISOString(), postedPrecision: "day",
      });
    }
    if (from + 100 >= total || !list.length) break;
  }
  return { jobs, total };
}

async function adp(slug: string, r: Reader): Promise<Result | null> {
  const [cid, ccId] = slug.split("/"), base = "https://workforcenow.adp.com/mascsr/default/careercenter/public/events/staffing/v1/job-requisitions", ask = `cid=${cid}&ccId=${ccId}&lang=en_US&locale=en_US`, all: any[] = [];
  for (let skip = 0, total = 1; skip < total && skip < 1000; skip += 100) {
    const page = (await r.get(`${base}?${ask}&$top=100&$skip=${skip}`))?.json();
    if (!Array.isArray(page?.jobRequisitions)) { if (skip) break; return null; }
    all.push(...page.jobRequisitions); total = Number(page.meta?.totalNumber) || 0;
    if (!page.jobRequisitions.length) break;
  }
  const field = (j: any, name: string) => j.customFieldGroup?.stringFields?.find((f: any) => f.nameCode?.codeValue === name)?.stringValue as string | undefined;
  const place = (j: any): [string | null, string | undefined] => {
    const at = (j.requisitionLocations ?? []) as any[], codes = new Set(at.map((l) => /, ([A-Z]{2})$/.exec(l.nameCode?.shortName ?? "")?.[1]).filter(Boolean));
    return [[...new Set(at.map((l) => [l.address?.cityName, l.address?.countrySubdivisionLevel1?.codeValue].filter(Boolean).join(", ") || l.nameCode?.shortName).filter(Boolean))].slice(0, 8).join("; ") || null, codes.size === 1 ? [...codes][0] : undefined];
  };
  const recent = new Map(all.filter((j) => field(j, "ExternalJobID") && Date.parse(j.postDate) >= oldest(r.now)).map((j) => [field(j, "ExternalJobID")!, j]));
  const result = await eachNew(r, recent, (j) => j.requisitionTitle ?? "", place, async (id, j) => {
    const d = (await r.get(`${base}/${j.itemID}?${ask}`))?.json(), [location, country] = place(j), pay = /^([\d.]+)(?: to ([\d.]+))? \(([A-Z]{3})\) Annually/.exec(field(j, "SalaryRange") ?? "");
    return d && { ...blank, externalId: "adp:" + id, title: j.requisitionTitle, location, country, url: `https://workforcenow.adp.com/mascsr/default/mdf/recruitment/recruitment.html?cid=${cid}&ccId=${ccId}&jobId=${id}&lang=en_US`, jdText: stripHtml(d.requisitionDescription), postedAt: day(j.postDate), postedPrecision: "day",
      ...(pay ? { salaryMin: Number(pay[1]), salaryMax: Number(pay[2] ?? pay[1]), salaryCurrency: pay[3], salaryInterval: "year" } : {}) };
  });
  return { ...result, total: all.length };
}

async function eightfold(slug: string, r: Reader): Promise<Result | null> {
  const base = `https://${slug}.eightfold.ai/api/apply/v2/jobs`, all = new Map<string, any>();
  let total = 0;
  for (let start = 0; start < 1500; start += 10) {
    const page = (await r.get(`${base}?start=${start}&num=10&sort_by=timestamp`))?.json(), list = page?.positions as any[] | undefined;
    if (!Array.isArray(list)) { if (start) break; return null; }
    total = Number(page.count) || total;
    for (const j of list) if (j.t_create * 1000 >= oldest(r.now)) all.set(String(j.id), j);
    // Sorted by the last change, so a page of old adverts can still be followed by a new one.
    if (start + 10 >= total || !list.some((j) => j.t_update * 1000 >= oldest(r.now))) break;
  }
  const place = (j: any): [string | null, undefined] => [(j.locations?.length ? j.locations : [j.location]).filter(Boolean).slice(0, 8).join("; ") || null, undefined];
  const result = await eachNew(r, all, (j) => j.name ?? "", place, async (id, j) => {
    const d = (await r.get(`${base}/${id}`))?.json(), kind = String(j.work_location_option ?? "");
    return d && { ...blank, externalId: "eightfold:" + id, title: j.name, location: place(j)[0], workplace: kind === "hybrid" ? "Hybrid" : kind === "remote" ? "Remote" : kind === "onsite" ? "On-site" : null, url: j.canonicalPositionUrl || `https://${slug}.eightfold.ai/careers/job/${id}`, jdText: stripHtml(d.job_description), postedAt: new Date(j.t_create * 1000).toISOString(), postedPrecision: "exact" };
  });
  return { ...result, total };
}

/** Lists of links to adverts that carry their own data. */
async function linked(lane: string, r: Reader, rows: { id: string; url: string; title: string; label: string | null }[]): Promise<Result> {
  let who: { employer?: string; site?: string } | undefined;
  const result = await eachNew(r, new Map(rows.map((x) => [x.id, x])), (x) => x.title, (x) => [x.label, undefined], async (id, x) => {
    const d = posting((await r.get(x.url))?.text ?? "");
    if (d) who ??= publisher(d);
    return posted(lane + ":" + id, x.url, d, x.title ? { title: x.title } : {});
  });
  return { ...result, ...who };
}
async function jazzhr(slug: string, r: Reader): Promise<Result | null> {
  const page = await r.get(`https://${slug}.applytojob.com/apply`);
  if (!page) return null;
  const rows = page.text.split(/<li class=["']list-group-item["']/).slice(1).flatMap((b) => {
    const link = /<a[^>]+href="(https:\/\/[a-z0-9-]+\.applytojob\.com\/apply\/([A-Za-z0-9]+)\/[^"]*)"[^>]*>([\s\S]*?)<\/a>/.exec(b);
    return link ? [{ id: link[2], url: entity(link[1]), title: inner(link[3]), label: inner(/fa-map-marker[^>]*>\s*<\/i>([\s\S]*?)<\/li>/.exec(b)?.[1] ?? "") || null }] : [];
  });
  return linked("jazzhr", r, rows);
}
async function jobvite(slug: string, r: Reader): Promise<Result | null> {
  const page = await r.get(`https://jobs.jobvite.com/${slug}/jobs`);
  if (!page) return null;
  // The list's own town often stands behind a department, so the advert's data decides the place.
  return linked("jobvite", r, [...page.text.matchAll(/<a[^>]+href="(\/[^"/]+\/job\/([A-Za-z0-9]+))[^"]*"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => ({ id: m[2], url: "https://jobs.jobvite.com" + m[1], title: inner(m[3]), label: null })));
}
async function homerun(host: string, r: Reader): Promise<Result | null> {
  const page = await r.get(`https://${host}/`), list = /"vacancies":(\[[\s\S]*?\]),"departments"/.exec((page?.text ?? "").replaceAll("&quot;", '"'))?.[1];
  let rows: any[] | undefined;
  try { rows = JSON.parse(list ?? ""); } catch { /* no list on the page */ }
  return Array.isArray(rows) ? linked("homerun", r, rows.filter((x) => String(x.url).startsWith(`https://${host}/`)).map((x) => ({ id: String(x.id), url: x.url, title: inner(String(x.title ?? "")), label: null }))) : null;
}
/** softgarden publishes every open advert whole, in one feed made for search engines. Employers with
 *  their own address are sent on to it, and the feed is there under the same name. */
async function softgarden(slug: string, r: Reader): Promise<Result | null> {
  const list = (await r.get(`https://${slug}.career.softgarden.de/jobs.feed.json`, { follow: true }))?.json()?.dataFeedElement as any[] | undefined;
  if (!Array.isArray(list)) return null;
  const jobs = list.map((x) => x?.item).filter((d) => d?.url && d.identifier?.value && Date.parse(d.datePosted) >= oldest(r.now)).map((d) => posted("softgarden:" + d.identifier.value, d.url, d)).filter((j) => j !== null);
  const names = new Map<string, number>();
  for (const x of list) {
    const name = land(x?.item?.hiringOrganization);
    if (name) names.set(name, (names.get(name) ?? 0) + 1);
  }
  return { jobs, total: list.length, employer: [...names].sort((a, b) => b[1] - a[1])[0]?.[0] };
}

export const readers: Record<Wide, (slug: string, r: Reader) => Promise<Result | null>> = { oracle, successfactors, rippling, bamboohr, pinpoint, workday, phenom, paylocity, adp, jazzhr, softgarden, breezy, eightfold, jobvite, gem, homerun };
/** The address a directory entry points at, reduced to what a reader needs. Anything else is refused. */
export function wideSlug(system: string, link: string): string | null {
  let url: URL;
  try { url = new URL(link); } catch { return null; }
  const host = url.hostname.toLowerCase();
  if (url.protocol !== "https:" || url.port || url.username || url.password || /\.(local|internal|localhost)$/i.test(host)) return null;
  const ownHost = /^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(host) ? host : null;
  const sub = (suffix: string) => (host.endsWith(suffix) && /^[a-z0-9-]{1,80}$/.test(host.slice(0, -suffix.length)) ? host.slice(0, -suffix.length) : null);
  switch (system) {
    case "oracle": return host.endsWith(".oraclecloud.com") ? host + "/" + (/\/sites\/([A-Za-z0-9_-]{1,60})/.exec(url.pathname)?.[1] ?? "CX_1") : null;
    case "successfactors": return /\.successfactors\.(?:com|eu)$/.test(host) ? null : ownHost;
    case "rippling": return host === "ats.rippling.com" ? /^\/(?:[a-z]{2}-[A-Z]{2}\/)?([A-Za-z0-9_-]{1,120})(?:\/|$)/.exec(url.pathname)?.[1] ?? null : null;
    case "bamboohr": return sub(".bamboohr.com");
    case "pinpoint": return sub(".pinpointhq.com");
    case "workday": { const m = /^([a-z0-9-]+)\.(wd\d+)\.myworkdayjobs\.com$/.exec(host), site = url.pathname.split("/").filter((s) => s && !/^[a-z]{2}(?:-[A-Z]{2})?$/.test(s))[0]; return m && site && /^[A-Za-z0-9_-]{1,120}$/.test(site) ? `${m[1]}/${site}/${m[2]}` : null; }
    case "breezy": return sub(".breezy.hr");
    case "jazzhr": return sub(".applytojob.com");
    case "eightfold": return sub(".eightfold.ai");
    case "softgarden": return sub(".career.softgarden.de");
    case "gem": return host === "jobs.gem.com" ? /^\/([A-Za-z0-9_-]{1,120})\/?$/.exec(url.pathname)?.[1] ?? null : null;
    case "jobvite": return host === "jobs.jobvite.com" ? /^\/([A-Za-z0-9_-]{1,120})(?:\/|$)/.exec(url.pathname)?.[1] ?? null : null;
    case "paylocity": return host === "recruiting.paylocity.com" ? /\/All\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})/i.exec(url.pathname)?.[1].toLowerCase() ?? null : null;
    case "adp": { const cid = url.searchParams.get("cid") ?? "", ccId = url.searchParams.get("ccId") || "19000101_000001"; return host === "workforcenow.adp.com" && /^[0-9a-f-]{36}$/i.test(cid) && /^\w{1,60}$/.test(ccId) ? cid + "/" + ccId : null; }
    case "homerun": return ownHost;
    // The site's country and language follow the address: "https://jobs.acme.com/#gb/en_gb".
    case "phenom": { const at = /^#([a-z]{2}|global)\/([a-z]{2}_[a-z]{2,6})$/.exec(url.hash); return at && ownHost ? `${host}/${at[1]}/${at[2]}` : null; }
    default: return null;
  }
}
export type { BoardJobs };
