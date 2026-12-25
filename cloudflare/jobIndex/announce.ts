// Tells search engines which public pages appeared, changed or closed, a few at a time through IndexNow.
// Bing asks for a steady flow and not one large daily batch. Bing, and the assistants that search with it,
// Yandex, Naver and Seznam all read the same notice.
import { googleToken } from "../../server/googleToken.ts";
import { guidePaths } from "../../shared/analytics.ts";
import { FREE, LISTED, precisionOf, type RecordRow, TECH } from "../../shared/jobIndex/codec.ts";
import type { JobIndex } from "../../shared/jobIndex/engine.ts";
import { families, TECH_GROUPS } from "../../shared/jobIndex/titles.ts";
import { jobPosting } from "../../shared/jobPosting.ts";
import { origin } from "../../server/discovery.ts";
import { addresses } from "./render.ts";

// IndexNow is for pages that appeared, changed or closed. The sitemaps carry the whole site. Every address sent uses up
// some of what Bing will read here, and 28,000 in two days ended in a refusal of every notice (indexnow.org/faq).
export const BATCH = 10, EVERY = 5 * 60_000, NOTICES = 500;
/** Lists that gain jobs every day are announced again once a day, the largest first. */
const DAILY = 50;
/** The public half of the key. IndexNow reads the same value from the site's own address. */
const key = "481407189f7e4325845d303a1b2652a0", host = new URL(origin).host;

const TECH_WORK = new Set(["tech", "startups", ...families.filter((f) => TECH_GROUPS.has(f.group)).map((f) => f.slug), "software-engineering", "data-science", "cyber-security", "information-technology", "product-management"]);
/** Tells technology pages from the rest: jobs by their own mark, employers by most of their jobs, lists by the role or subject in the address. */
export function techPages(ix: JobIndex) {
  const jobs = new Set<string>(), balance = new Map<string, number>();
  for (let i = 0; i < ix.head.roles; i++) {
    const tech = (ix.c.flags[i] & TECH) !== 0, [firm] = ix.companyOf(i);
    balance.set(firm, (balance.get(firm) ?? 0) + (tech ? 1 : -1));
    if (tech && !ix.isWide(i)) jobs.add("/job/" + ix.id(i));
  }
  return (path: string) => { const [, first, second, third] = path.split("/"); return first === "job" ? jobs.has(path) : second === "company" ? (balance.get(third) ?? 0) > 0 : path.split("/").some((part) => TECH_WORK.has(part)); };
}
/** Every public address of an index, technology first because the site opens on it, and in each half the most useful first:
 *  lists, jobs anyone can read in full, salaries, previews. Lists and salary pages with the most adverts behind them lead.
 *  Bing takes few notices a day from a new site, and people search for lists. Google hears about single jobs from its own API. */
export function publicAddresses(ix: JobIndex, more: [string, number][] = [], tech = techPages(ix)) {
  const { lists, whole, previews, wages } = addresses(ix, more), size = ([path]: [string, number]) => (ix.pages.get(path) ?? ix.salaries.get(path))?.[0] ?? Infinity;
  const bySize = (rows: [string, number][]) => rows.map((row) => [row[0], size(row)] as const).sort((a, b) => (a[1] === b[1] ? 0 : b[1] - a[1]));
  const all = [...bySize(lists), ...whole, ...bySize(wages), ...previews].map(([path]) => path);
  return [...all.filter(tech), ...all.filter((path) => !tech(path))];
}
/** What search engines know once the first `sent` lines of a queue are delivered. A closed page starts with "-". */
export function learned(told: Iterable<string>, queue: string[], sent: number) {
  const known = new Set(told);
  for (const line of queue.slice(0, sent)) if (line.startsWith("-")) known.delete(line.slice(1)); else known.add(line);
  return known;
}
/** What to say next: the largest lists once a day, then new pages in order of use, with a closed one after every third. */
export function news(known: Set<string>, now: string[], daily: string[] = []) {
  const live = new Set(now), fresh = now.filter((path) => !known.has(path)), closed = [...known].filter((path) => !live.has(path)).map((path) => "-" + path);
  const mixed = fresh.flatMap((path, n) => (n % 3 === 2 && n < 3 * closed.length ? [path, closed[(n - 2) / 3]] : [path]));
  return [...daily.filter((path) => known.has(path) && live.has(path)), ...mixed, ...closed.slice(Math.floor(fresh.length / 3))];
}
export type Counted = { day: string; today: number; yesterday: number };
/** Adds to the day's count and carries the last one over at midnight UTC. */
export const count = (was: Counted, day: string, more: number): Counted => was.day === day ? { day, today: was.today + more, yesterday: was.yesterday }
  : { day, today: more, yesterday: was.day === new Date(Date.parse(day) - 86400_000).toISOString().slice(0, 10) ? was.today : 0 };
/** Half of them are lists of technology work. */
export function largestLists(ix: JobIndex, tech = techPages(ix)) {
  const all = [...ix.pages].filter(([path]) => !path.startsWith("/jobs/company/")).sort((a, b) => b[1][0] - a[1][0]).map(([path]) => path), lead = new Set(all.filter(tech).slice(0, DAILY / 2));
  return [...lead, ...all.filter((path) => !lead.has(path)).slice(0, DAILY - lead.size)];
}
/** Any one of them passes a notice on to all the others (indexnow.org/faq). Bing's address answers 429 to Cloudflare's
 *  shared senders while it takes the same notice from elsewhere, so Yandex is asked first. */
export const NOTICE_TO = ["https://yandex.com/indexnow", "https://api.indexnow.org/indexnow"];
/** Retry-After can contain either seconds or an HTTP date. Never shorten the usual backoff. */
function retryDelay(answer: Response, minimum: number) {
  const value = answer.headers.get("retry-after")?.trim();
  if (!value) return minimum;
  const delay = /^\d+$/.test(value) ? Number(value) * 1000 : Date.parse(value) - Date.now();
  return Number.isSafeInteger(delay) ? Math.max(minimum, delay) : minimum;
}
/** Delivers one batch, or says what went wrong and how long to wait before trying again. */
export async function announce(lines: string[], send: typeof fetch = fetch): Promise<{ wait: number; failed?: string }> {
  const body = JSON.stringify({ host, key, keyLocation: `${origin}/${key}.txt`, urlList: lines.map((line) => origin + line.replace(/^-/, "")) });
  let wait = 0, failed = "";
  for (const to of NOTICE_TO) {
    try {
      // Cloudflare knows no "error" here, and a redirect is a failure below.
      const answer = await send(to, { method: "POST", redirect: "manual", signal: AbortSignal.timeout(10_000), headers: { "Content-Type": "application/json; charset=utf-8" }, body });
      await answer.body?.cancel();
      if (answer.status === 200 || answer.status === 202) return { wait: EVERY };
      // 429 means slower, and asking every hour did not end it. Only a fault on their side is worth a quick retry.
      wait = Math.max(wait, retryDelay(answer, answer.status >= 500 ? 3600_000 : 6 * 3600_000));
      failed = "HTTP " + answer.status;
    } catch (error) { wait = Math.max(wait, 3600_000); failed = (error as Error).message.slice(0, 120); }
  }
  return { wait, failed };
}

// Google reads no IndexNow notices. It takes 200 a day of its own, and only for pages with its job data.
// Rules: developers.google.com/search/apis/indexing-api/v3/using-api
export const GOOGLE_DAY = 200, GOOGLE_BATCH = 10;
/** Google counts its day in California. */
export const googleDay = (at = Date.now()) => new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Los_Angeles" }).format(at);
/** Whether the page of a free role carries Google's job data: a whole advert that names its town, or the countries a remote person may live in. */
export const hasJobData = (record: RecordRow | null | undefined) => !!record?.[3] && !!jobPosting({ title: "", employer: "", url: "", description: "", posted: "", length: record[1].length, places: record[3].places, remote: record[3].remote });
/** Free, dated roles of the last two weeks, technology first. Each employer waits its turn so that one large one does not take the day. */
export function jobsForGoogle(ix: JobIndex) {
  const rows: number[] = [], turns = new Map<number, number>(), turn = new Map<number, number>(), tech = (i: number) => (ix.c.flags[i] & TECH ? 0 : 1);
  for (let i = 0; i < ix.head.roles; i++) {
    const f = ix.c.flags[i];
    if (!ix.isWide(i) && f & FREE && f & LISTED && precisionOf(f) !== 2 && ix.c.posted[i] >= ix.head.at - 14 * 86400) rows.push(i);
  }
  rows.sort((a, b) => ix.c.posted[b] - ix.c.posted[a]);
  for (const i of rows) { const n = turns.get(ix.c.company[i]) ?? 0; turn.set(i, n); turns.set(ix.c.company[i], n + 1); }
  return rows.sort((a, b) => tech(a) - tech(b) || turn.get(a)! - turn.get(b)!).map((i) => "/job/" + ix.id(i));
}
/** New jobs, and after every third one a job Google heard about that has closed since. */
export function newsForGoogle(told: Set<string>, jobs: string[], open: (path: string) => boolean) {
  const closed = [...told].filter((path) => !open(path));
  return [...jobs.filter((path) => !told.has(path)).flatMap((path, n) => (n % 3 === 2 && closed.length ? [path, "-" + closed.shift()] : [path])), ...closed.map((path) => "-" + path)].slice(0, GOOGLE_DAY);
}
/** Bing takes some addresses directly, beside IndexNow. It says how many are left for the day and the month, so ask each time. */
export const BING_DAY = 100, BING_WAIT = 6 * 3600_000;
// New guides are appended to guidePaths. Give the newest ones the first
// few places in Bing's quota and leave the rest for the job lists.
const ANSWERS = [...new Set(["/auto-apply", "/guides", ...guidePaths.slice().reverse()])];
const QUESTIONS = [/\/(?:visa-sponsorship|licensed-sponsors|relocation-support)(?:\/|$)/, /\/english-speaking(?:\/|$)/, /\/remote(?:\/|$)/, /\/(?:internships|graduate-jobs)(?:\/|$)/];
/** Lists Bing has not been given yet. Each kind of question takes its turn, technology and the largest lists first. */
export function listsForBing(ix: JobIndex, told: Set<string>, tech = techPages(ix)) {
  const kinds: string[][] = [...QUESTIONS.map(() => []), []], rows = [...ix.pages].filter(([path]) => !path.startsWith("/jobs/company/") && !told.has(path)).sort((a, b) => b[1][0] - a[1][0]).map(([path]) => path);
  for (const path of [...rows.filter(tech), ...rows.filter((p) => !tech(p))]) { const kind = QUESTIONS.findIndex((ask) => ask.test(path)); kinds.at(kind)!.push(path); }
  // The homepage goes once, before the lists it leads to: Bing's copy of 16 December had no heading and few links.
  const answers = ANSWERS.filter((path) => !told.has(path)).slice(0, 8);
  return [...(told.has("/") ? [] : ["/"]), ...answers, ...Array.from({ length: Math.max(...kinds.map((k) => k.length)) }, (_, n) => kinds.flatMap((k) => k[n] ?? [])).flat()];
}
/** Gives Bing as many addresses as it still takes today. The key is part of the address, so no message may repeat it. */
export async function tellBing(paths: string[], key: string, send: typeof fetch = fetch): Promise<{ done: number; wait: number; failed?: string }> {
  const at = (call: string) => `https://ssl.bing.com/webmaster/api.svc/json/${call}?apikey=${key}`, init = () => ({ redirect: "manual" as const, signal: AbortSignal.timeout(15_000) });
  const no = (failed: string, response?: Response) => ({ done: 0, wait: response ? retryDelay(response, BING_WAIT) : BING_WAIT, failed });
  if (!paths.length) return { done: 0, wait: BING_WAIT };
  try {
    const quota = await send(at("GetUrlSubmissionQuota") + "&siteUrl=" + encodeURIComponent(origin + "/"), init());
    if (!quota.ok) { await quota.body?.cancel(); return no("HTTP " + quota.status, quota); }
    const { d } = (await quota.json()) as { d?: { DailyQuota?: number; MonthlyQuota?: number } }, left = Math.min(BING_DAY, Number(d?.DailyQuota), Number(d?.MonthlyQuota)), batch = left > 0 ? paths.slice(0, left) : [];
    if (!batch.length) return { done: 0, wait: BING_WAIT };
    const answer = await send(at("SubmitUrlBatch"), { ...init(), method: "POST", headers: { "Content-Type": "application/json; charset=utf-8" }, body: JSON.stringify({ siteUrl: origin + "/", urlList: batch.map((path) => origin + path) }) });
    await answer.body?.cancel();
    return answer.ok ? { done: batch.length, wait: BING_WAIT } : no("HTTP " + answer.status, answer);
  } catch { return no("Bing could not be reached"); }
}
/** One day of Bing's own figures: pages it holds, pages it opened, sites linking here, and how often it showed EzJobs and sent someone. */
export type BingDay = { date: string; held?: number; opened?: number; links?: number; shown?: number; clicks?: number };
/** Bing's figures for the last four weeks, or nothing when it does not answer. The key stays out of every message. */
export async function bingDays(key: string, send: typeof fetch = fetch): Promise<BingDay[] | null> {
  const days = new Map<string, BingDay>();
  const read = async (call: string, keep: (row: Record<string, number>) => Omit<BingDay, "date">) => {
    const answer = await send(`https://ssl.bing.com/webmaster/api.svc/json/${call}?apikey=${key}&siteUrl=${encodeURIComponent(origin + "/")}`, { redirect: "manual", signal: AbortSignal.timeout(5000) });
    if (!answer.ok) throw Error("HTTP " + answer.status);
    for (const row of ((await answer.json()) as { d: Record<string, number>[] }).d) {
      const date = new Date(Number(/\d+/.exec(String(row.Date))![0])).toISOString().slice(0, 10);
      days.set(date, { ...days.get(date), date, ...keep(row) });
    }
  };
  try {
    await Promise.all([read("GetCrawlStats", (row) => ({ held: row.InIndex, opened: row.CrawledPages, links: row.InLinks })), read("GetRankAndTrafficStats", (row) => ({ shown: row.Impressions, clicks: row.Clicks }))]);
  } catch { return null; }
  return [...days.values()].sort((a, b) => (a.date < b.date ? -1 : 1)).slice(-28);
}
const status = async (url: string, send: typeof fetch) => { const answer = await send(url, { redirect: "manual", signal: AbortSignal.timeout(10_000) }); await answer.body?.cancel(); return answer.status; };
/** Tells Google about a few pages, one after another. `done` counts from the start, so the rest can follow later. */
export async function tellGoogle(lines: string[], credentials: string, send: typeof fetch = fetch): Promise<{ done: number; wait: number; failed?: string }> {
  let done = 0;
  try {
    const token = await googleToken(credentials, "https://www.googleapis.com/auth/indexing", AbortSignal.timeout(10_000), send);
    for (const line of lines) {
      // A role can leave the index while its page still opens, so the site has the last word on what is closed.
      if (line.startsWith("-") && ![404, 410].includes(await status(origin + "/api/discovery?page=" + line.slice(1), send))) { done++; continue; }
      const answer = await send("https://indexing.googleapis.com/v3/urlNotifications:publish", {
        method: "POST", redirect: "manual", signal: AbortSignal.timeout(10_000), headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
        body: JSON.stringify({ url: origin + line.replace(/^-/, ""), type: line.startsWith("-") ? "URL_DELETED" : "URL_UPDATED" }),
      });
      await answer.body?.cancel();
      // 400 and 404 are about this one page. Everything else would meet the next page too.
      if (!answer.ok && answer.status !== 400 && answer.status !== 404) return { done, wait: retryDelay(answer, answer.status >= 500 ? 3600_000 : 6 * 3600_000), failed: "HTTP " + answer.status };
      done++;
    }
    return { done, wait: EVERY };
  } catch (error) { return { done, wait: 3600_000, failed: (error as Error).message.slice(0, 120) }; }
}
