// Readers for hiring systems that only feed the job index. Each one reads an employer's own public
// careers endpoint, newest first, and stops at roles older than the index keeps. A date is always
// the employer's: when a list has none, the advert is read once and its date is remembered.
import { stripHtml, workdayParts, type BoardJobs, type SourcedJob } from "./atsAdapters.ts";
import { classify } from "../shared/jobIndex/titles.ts";
import { boardPlaces, placesOf } from "./jobPlaces.ts";
import { LIGHT_DAYS } from "./jobLight.ts";

export interface Reader {
  /** Waits for the lane's next turn. Resolves to null on a missing page and throws "limited" on a 429. */
  get(url: string, init?: RequestInit & { json?: unknown }): Promise<{ text: string; json(): any } | null>;
  now: number;
  /** Adverts already read: false when it was out of scope, or the date and text flags kept. */
  known(id: string): "skip" | "kept" | undefined;
}
export const WIDE = ["oracle", "successfactors", "rippling", "bamboohr", "pinpoint", "workday"] as const;
export type Wide = (typeof WIDE)[number];
type Result = { jobs: SourcedJob[]; employer?: string; /** Adverts read and found out of scope. */ skipped?: string[]; /** Still listed, unchanged since the last read. */ kept?: string[]; total?: number };

const blank = { workplace: null, remote: null, salaryText: null, salaryMin: null, salaryMax: null } as const;
const oldest = (now: number) => now - (LIGHT_DAYS + 1) * 86400000;
const day = (value: unknown) => (typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10) + "T00:00:00Z" : null);
const entity = (text: string) => text.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&quot;", '"').replaceAll("&apos;", "'").replaceAll("&nbsp;", " ").replaceAll("&hellip;", "…").replaceAll("&amp;", "&");
const inner = (html: string) => entity(html.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
const nothing = boardPlaces([]);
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
        url: `${origin}/hcmUI/CandidateExperience/en/sites/${site}/job/${encodeURIComponent(String(j.Id))}`, jdText: stripHtml(j.ShortDescriptionStr), postedAt: day(j.PostedDate), postedPrecision: "day",
      });
    }
    if (list.length < 200 || Date.parse(jobs.at(-1)?.postedAt ?? "") < oldest(r.now)) break;
  }
  const home = jobs.length ? await r.get(`${origin}/hcmUI/CandidateExperience/en/sites/${site}`) : null;
  const named = /<meta[^>]+property="og:site_name"[^>]+content="([^"]+)"/i.exec(home?.text ?? "")?.[1] ?? /<title>([^<]+)<\/title>/i.exec(home?.text ?? "")?.[1];
  return { jobs, total, employer: named ? inner(named) : undefined };
}

const months = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
/** SuccessFactors career sites print dates in the site's own style. Only unmistakable ones are used. */
export function siteDate(text: string) {
  const t = text.trim().toLowerCase();
  let m = /^([a-z]{3})[a-z]*\.? (\d{1,2}), (\d{4})$/.exec(t);
  if (m && months.includes(m[1])) return Date.UTC(Number(m[3]), months.indexOf(m[1]), Number(m[2]));
  m = /^(\d{1,2})[. ]+([a-zäé]{3})[a-zäé]*\.? (\d{4})$/.exec(t);
  const local: Record<string, number> = { mär: 2, mrt: 2, mai: 4, mei: 4, okt: 9, dez: 11, fév: 1, avr: 3, aoû: 7, déc: 11, ene: 0, abr: 3, ago: 7, dic: 11 };
  if (m) { const at = months.includes(m[2]) ? months.indexOf(m[2]) : local[m[2]]; if (at !== undefined) return Date.UTC(Number(m[3]), at, Number(m[1])); }
  m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(t);
  if (m) return Date.UTC(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
  return m ? Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : NaN;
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
    texts.set(tag("g:id").trim() || id(tag("link").trim()), { text: tag("description"), label: tag("g:location").trim(), employer: tag("g:employer").trim() });
  }
  const names = new Map<string, number>();
  const jobs = recent.map((x): SourcedJob => {
    const more = texts.get(id(x.path));
    if (more?.employer) names.set(more.employer, (names.get(more.employer) ?? 0) + 1);
    // The feed writes "City, CC, postcode". Without a feed entry the page's own wording is used.
    const [city, code] = (more?.label ?? "").split(",").map((p) => p.trim());
    const country = /^[A-Z]{2}$/.test(code ?? "") ? code : undefined;
    return { ...blank, externalId: "successfactors:" + id(x.path), title: x.title, location: x.label || city || null, country, url: origin + x.path, jdText: stripHtml(more?.text), postedAt: new Date(x.date).toISOString(), postedPrecision: "day" };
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
  return eachNew(r, new Map(list.map((i) => [String(i.id), i])), (i) => i.jobOpeningName ?? "", place, async (id, i) => {
    const d = (await r.get(`https://${slug}.bamboohr.com/careers/${id}/detail`))?.json()?.result?.jobOpening;
    if (!d) return null;
    const at = d.location ?? {}, label = [at.city, at.state, at.addressCountry].filter(Boolean).join(", ") || place(i)[0];
    return { ...blank, externalId: "bamboohr:" + id, title: d.jobOpeningName ?? i.jobOpeningName, location: label, workplace: { 1: "Remote", 2: "Hybrid" }[String(d.locationType) as "1"] ?? (String(d.locationType) === "0" ? "On-site" : null), remote: i.isRemote === true || null,
      url: `https://${slug}.bamboohr.com/careers/${id}`, jdText: stripHtml(d.description), postedAt: day(d.datePosted), postedPrecision: "day" as const };
  });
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

export const readers: Record<Wide, (slug: string, r: Reader) => Promise<Result | null>> = { oracle, successfactors, rippling, bamboohr, pinpoint, workday };
/** The address a directory entry points at, reduced to what a reader needs. Anything else is refused. */
export function wideSlug(system: string, link: string): string | null {
  let url: URL;
  try { url = new URL(link); } catch { return null; }
  const host = url.hostname.toLowerCase();
  if (url.protocol !== "https:" || url.port || url.username) return null;
  const sub = (suffix: string) => (host.endsWith(suffix) && /^[a-z0-9-]{1,80}$/.test(host.slice(0, -suffix.length)) ? host.slice(0, -suffix.length) : null);
  switch (system) {
    case "oracle": return host.endsWith(".oraclecloud.com") ? host + "/" + (/\/sites\/([A-Za-z0-9_-]{1,60})/.exec(url.pathname)?.[1] ?? "CX_1") : null;
    case "successfactors": return /^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(host) && !host.endsWith(".successfactors.com") && !host.endsWith(".successfactors.eu") ? host : null;
    case "rippling": return host === "ats.rippling.com" ? /^\/(?:[a-z]{2}-[A-Z]{2}\/)?([A-Za-z0-9_-]{1,120})(?:\/|$)/.exec(url.pathname)?.[1] ?? null : null;
    case "bamboohr": return sub(".bamboohr.com");
    case "pinpoint": return sub(".pinpointhq.com");
    case "workday": { const m = /^([a-z0-9-]+)\.(wd\d+)\.myworkdayjobs\.com$/.exec(host), site = url.pathname.split("/").filter((s) => s && !/^[a-z]{2}(?:-[A-Z]{2})?$/.test(s))[0]; return m && site && /^[A-Za-z0-9_-]{1,120}$/.test(site) ? `${m[1]}/${site}/${m[2]}` : null; }
    default: return null;
  }
}
export type { BoardJobs };
