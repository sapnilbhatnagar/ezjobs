// Tells search engines which public pages appeared, changed or closed, a few at a time through IndexNow.
// Bing asks for a steady flow and not one large daily batch. Bing, and the assistants that search with it,
// Yandex, Naver and Seznam all read the same notice.
import { TECH } from "../../shared/jobIndex/codec.ts";
import type { JobIndex } from "../../shared/jobIndex/engine.ts";
import { families, TECH_GROUPS } from "../../shared/jobIndex/titles.ts";
import { origin } from "../../server/discovery.ts";
import { addresses } from "./render.ts";

export const BATCH = 60, EVERY = 5 * 60_000;
/** Lists that change every day are announced again once a day, the largest first. */
const DAILY = 300;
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
 *  jobs anyone can read in full, lists, salaries, previews. Lists and salary pages with the most adverts behind them lead. */
export function publicAddresses(ix: JobIndex, more: [string, number][] = [], tech = techPages(ix)) {
  const { lists, whole, previews, wages } = addresses(ix, more), size = ([path]: [string, number]) => (ix.pages.get(path) ?? ix.salaries.get(path))?.[0] ?? Infinity;
  const bySize = (rows: [string, number][]) => rows.map((row) => [row[0], size(row)] as const).sort((a, b) => (a[1] === b[1] ? 0 : b[1] - a[1]));
  const all = [...whole, ...bySize(lists), ...bySize(wages), ...previews].map(([path]) => path);
  return [...all.filter(tech), ...all.filter((path) => !tech(path))];
}
/** What search engines know once the first `sent` lines of a queue are delivered. A closed page starts with "-". */
export function learned(told: Iterable<string>, queue: string[], sent: number) {
  const known = new Set(told);
  for (const line of queue.slice(0, sent)) if (line.startsWith("-")) known.delete(line.slice(1)); else known.add(line);
  return known;
}
/** What to say next: the largest lists once a day, then new pages in order of use, then closed ones. */
export function news(known: Set<string>, now: string[], daily: string[] = []) {
  const live = new Set(now), fresh = now.filter((path) => !known.has(path)), closed = [...known].filter((path) => !live.has(path)).map((path) => "-" + path);
  return [...daily.filter((path) => known.has(path) && live.has(path)), ...fresh, ...closed];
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
/** Delivers one batch, or says what went wrong and how long to wait before trying again. */
export async function announce(lines: string[], send: typeof fetch = fetch): Promise<{ wait: number; failed?: string }> {
  try {
    const answer = await send("https://api.indexnow.org/indexnow", {
      // Cloudflare knows no "error" here, and a redirect is a failure below.
      method: "POST", redirect: "manual", signal: AbortSignal.timeout(10_000), headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({ host, key, keyLocation: `${origin}/${key}.txt`, urlList: lines.map((line) => origin + line.replace(/^-/, "")) }),
    });
    if (answer.status === 200 || answer.status === 202) return { wait: EVERY };
    // 429 means slower. Anything else is a fault that a quick retry will not mend.
    return { wait: answer.status === 429 || answer.status >= 500 ? 3600_000 : 6 * 3600_000, failed: "HTTP " + answer.status };
  } catch (error) { return { wait: 3600_000, failed: (error as Error).message.slice(0, 120) }; }
}
