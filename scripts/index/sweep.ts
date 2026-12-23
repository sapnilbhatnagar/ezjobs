// Reads public careers sites for the job index, one hiring system at a time and at its own pace.
//   node scripts/index/sweep.ts run   <lane> <directory.csv> <state folder> [--minutes 60] [--limit 200]   on this machine
//   node scripts/index/sweep.ts cloud <lane> <directory.csv> [--minutes 90]                               scheduled, on GitHub
// Needs no credentials. State is private: what each site listed last time, and when it was read.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import { gunzipSync, gzipSync } from "node:zlib";
import type { SourcedJob } from "../../server/atsAdapters.ts";
import { boardPlaces } from "../../server/jobPlaces.ts";
import { LIGHT_DAYS, LIGHT_READING, lightRole, type Light } from "../../server/jobLight.ts";
import { readers, WIDE, wideSlug, type Reader, type Wide } from "../../server/wideReaders.ts";
import { loadState, saveState } from "./store.ts";

/** Requests a second across a whole lane, and how many sites are open at once. "each" is the least number
 *  of seconds between two requests to one server, for systems that run on many. */
export const PACE: Record<Wide, { rate: number; workers: number; each?: number }> = {
  oracle: { rate: 5, workers: 8 }, successfactors: { rate: 4, workers: 8, each: 0.4 }, rippling: { rate: 4, workers: 4 },
  bamboohr: { rate: 4, workers: 6 }, pinpoint: { rate: 3, workers: 4 }, workday: { rate: 0.6, workers: 6, each: 4 }, phenom: { rate: 3, workers: 6, each: 1 },
  paylocity: { rate: 4, workers: 6 }, adp: { rate: 3, workers: 4 }, jazzhr: { rate: 4, workers: 6 }, softgarden: { rate: 3, workers: 4 }, breezy: { rate: 4, workers: 6 },
  eightfold: { rate: 3, workers: 4 }, jobvite: { rate: 3, workers: 4 }, gem: { rate: 2, workers: 2 }, homerun: { rate: 2, workers: 3, each: 1 },
};
/** The server a request reaches. One that refuses is left alone without holding up the others. Workday
 *  puts thousands of employers on a few data centres, and "wd12" in the address names one. */
const serverOf = (lane: Wide, host: string) => (lane === "workday" ? host.split(".")[1] : PACE[lane].each ? host : "");
export type Board = { at: number; ok: boolean; fails: number; /** The rules it was read under. */ v?: number; /** As the site states it, then as the open directory lists it. */ name?: string; listed?: string; site?: string; total?: number; lights: Light[]; skip?: string[]; /** When robots.txt last allowed this site. */ robots?: number };
export type State = Map<string, Board>;
const HOUR = 3600000, UA = "EzJobs/1.0 (employer catalogue)";
/** Raise a system's number here when only its own reader changed. SuccessFactors: how the feed writes a place. */
const RULES: Partial<Record<Wide, number>> = { successfactors: 1 };
const rulesOf = (lane: Wide) => LIGHT_READING + (RULES[lane] ?? 0) / 100;
/** A site read under older rules is due at once. */
export const due = (b: Board, rules = LIGHT_READING) => b.at + (b.ok ? (b.v !== rules ? 0 : b.lights.length ? 20 : 168) : Math.min(720, 72 * 2 ** Math.min(b.fails, 4))) * HOUR;

/** Whether a site's robots.txt lets a general client read a path. The longest matching rule wins. */
export function permits(robots: string, path: string) {
  const groups: { agents: string[]; rules: [boolean, string][] }[] = [];
  let open = false;
  for (const line of robots.split(/\r?\n/)) {
    const m = /^\s*(user-agent|allow|disallow)\s*:\s*([^#]*)/i.exec(line);
    if (!m) continue;
    const value = m[2].trim();
    if (/^user-agent$/i.test(m[1])) { if (!open) groups.push({ agents: [], rules: [] }); groups.at(-1)!.agents.push(value.toLowerCase()); open = true; }
    else { open = false; if (value) groups.at(-1)?.rules.push([/^allow$/i.test(m[1]), value]); }
  }
  const mine = groups.filter((g) => g.agents.some((a) => a.includes("ezjobs"))), rules = (mine.length ? mine : groups.filter((g) => g.agents.includes("*"))).flatMap((g) => g.rules);
  let best: [boolean, number] = [true, -1];
  for (const [allow, rule] of rules) {
    const pattern = new RegExp("^" + rule.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\\\$$/, "$"));
    if (pattern.test(path) && (rule.length > best[1] || (rule.length === best[1] && allow))) best = [allow, rule.length];
  }
  return best[0];
}
const probes: Record<Wide, (slug: string) => string[]> = {
  oracle: (s) => [`https://${s.split("/")[0]}/hcmRestApi/resources/latest/recruitingCEJobRequisitions`], successfactors: (s) => [`https://${s}/search/?q=`, `https://${s}/sitemal.xml`],
  rippling: () => ["https://api.rippling.com/platform/api/ats/v2/board/"], bamboohr: (s) => [`https://${s}.bamboohr.com/careers/list`],
  pinpoint: (s) => [`https://${s}.pinpointhq.com/postings.json`, `https://${s}.pinpointhq.com/en/postings/`], workday: (s) => { const [t, , h] = s.split("/"); return [`https://${t}.${h}.myworkdayjobs.com/wday/cxs/`]; },
  phenom: (s) => { const [h, c, l] = s.split("/"); return [`https://${h}/widgets`, `https://${h}/${c}/${l.split("_")[0]}/job/`]; }, paylocity: () => ["https://recruiting.paylocity.com/recruiting/jobs/All/", "https://recruiting.paylocity.com/recruiting/jobs/Details/"],
  adp: () => ["https://workforcenow.adp.com/mascsr/default/careercenter/public/events/staffing/v1/job-requisitions"], jazzhr: (s) => [`https://${s}.applytojob.com/apply`], softgarden: (s) => [`https://${s}.career.softgarden.de/jobs.feed.json`],
  breezy: (s) => [`https://${s}.breezy.hr/json`, `https://${s}.breezy.hr/p/`], eightfold: (s) => [`https://${s}.eightfold.ai/api/apply/v2/jobs`], jobvite: () => ["https://jobs.jobvite.com/"],
  // Gem documents this feed for public use at api.gem.com/job_board/v0/reference. The rules for its pages stand on this host.
  gem: () => ["https://jobs.gem.com/"], homerun: (s) => [`https://${s}/`],
};

export function directory(lane: Wide, csv: string) {
  const boards = new Map<string, string>();
  for (const line of csv.split(/\r?\n/).slice(1)) {
    const cells = [...line.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)].map((m) => (m[1]?.replaceAll('""', '"') ?? m[2]).trim());
    const [name, link] = lane === "phenom" ? [cells[1], `${cells[0]}/#${cells[4]}/${cells[3]}`] : [cells[0], cells[2]], slug = wideSlug(lane, link ?? "");
    if (slug && !boards.has(slug)) boards.set(slug, name);
  }
  return boards;
}

export async function sweep(lane: Wide, boards: Map<string, string>, state: State, minutes: number, limit = Infinity) {
  const pace = PACE[lane], deadline = Date.now() + minutes * 60000, stats = { due: 0, read: 0, failed: 0, refused: 0, requests: 0, limits: 0, hiring: 0, roles: 0 };
  let slot = Date.now();
  const least = pace.each ? pace.each * 1000 : 1000 / pace.rate, servers = new Map<string, { gap: number; slot: number; until: number; strikes: number }>();
  const server = (host: string) => { const key = serverOf(lane, host); let s = servers.get(key); if (!s) servers.set(key, s = { gap: least, slot: 0, until: 0, strikes: 0 }); return s; };
  // Two refusals in a row close one server of many for this pass. A system on one address gets a few long pauses first.
  const closed = (s: { until: number; strikes: number }) => (pace.each ? s.strikes > 1 || s.until > Date.now() : s.strikes > 4);
  const shared = new Map<string, Promise<boolean>>();
  async function fetchPolitely(url: string, init: Parameters<Reader["get"]>[1] = {}) {
    const wanted = new URL(url).hostname, s = server(wanted);
    if (closed(s)) throw Error("limited");
    slot = Math.max(slot + 1000 / pace.rate, Date.now());
    const turn = s.slot = Math.max(s.slot + s.gap, slot, s.until);
    if (turn > deadline) throw Error("time");
    await delay(turn - Date.now());
    if (closed(s)) throw Error("limited");
    stats.requests++;
    const { json, follow, ...rest } = init;
    const res = await fetch(url, { ...rest, body: json ? JSON.stringify(json) : undefined, signal: AbortSignal.timeout(25000), headers: { "User-Agent": UA, Accept: "application/json, text/html;q=0.9, */*;q=0.5", ...(json ? { "Content-Type": "application/json" } : {}) } });
    if (res.status === 429 || res.status === 503) {
      stats.limits++;
      s.gap = Math.min(s.gap * 1.6, 30000);
      // A robot check is a clear no. It is never answered, and that server is left alone for the rest of the pass.
      if (res.headers.get("cf-mitigated") === "challenge") s.strikes = 9;
      s.until = Math.max(s.until, Date.now() + Math.min(Math.max(Number(res.headers.get("retry-after")) || 0, 45 * 2 ** s.strikes++), 1200) * 1000);
      await res.body?.cancel().catch(() => {});
      throw Error("limited");
    }
    s.strikes = 0;
    s.gap = Math.max(least, s.gap * 0.999);
    if (!res.ok || (new URL(res.url).hostname !== wanted && !follow)) { await res.body?.cancel().catch(() => {}); return { status: res.status, text: "" }; }
    const chunks: Uint8Array[] = [];
    let size = 0;
    for await (const chunk of res.body as unknown as AsyncIterable<Uint8Array>) { size += chunk.byteLength; if (size > 48_000_000) return { status: 413, text: "" }; chunks.push(chunk); }
    return { status: 200, text: Buffer.concat(chunks).toString("utf8") };
  }
  const allowed = async (slug: string) => {
    const paths = probes[lane](slug), origin = new URL(paths[0]).origin;
    const check = shared.get(origin) ?? fetchPolitely(origin + "/robots.txt", { follow: lane === "softgarden" }).then((r) => r.status >= 400 && r.status !== 413 ? r.status !== 401 && r.status !== 403 : paths.every((p) => { const u = new URL(p); return permits(r.text, u.pathname + u.search); }));
    shared.set(origin, check);
    return check;
  };
  const todo = [...boards.keys()].map((slug) => ({ slug, old: state.get(slug) })).filter((b) => !b.old || due(b.old, rulesOf(lane)) <= Date.now())
    // Hiring sites first, then unread ones, then quiet ones.
    .sort((a, b) => (b.old ? b.old.lights.length || -1 : 0.5) - (a.old ? a.old.lights.length || -1 : 0.5)).slice(0, limit);
  stats.due = todo.length;
  let next = 0;
  await Promise.all(Array.from({ length: pace.workers }, async () => {
    while (next < todo.length && Date.now() < deadline) {
      const { slug, old } = todo[next++], now = Date.now();
      // Several long pauses in a row mean this system does not want more reads today.
      if (!pace.each && closed(server(""))) return;
      try {
        let robots = old?.robots ?? 0;
        if (now - robots > 14 * 24 * HOUR) {
          if (!(await allowed(slug))) { stats.refused++; state.set(slug, { at: now, ok: false, fails: 9, lights: [] }); continue; }
          robots = now;
        }
        const kept = new Map((old?.lights ?? []).map((l) => [l.id, l])), skip = new Set(old?.v === rulesOf(lane) ? old.skip : []);
        const strip = (id: string) => lane + ":" + id;
        const result = await readers[lane](slug, {
          now, known: (id) => (kept.has(id) ? "kept" : skip.has(id) ? "skip" : undefined),
          get: async (url, init) => { const r = await fetchPolitely(url, init); return r.status === 200 ? { text: r.text, json: () => { try { return JSON.parse(r.text); } catch { return null; } } } : null; },
        });
        if (!result) { stats.failed++; state.set(slug, { ...(old ?? { lights: [] }), at: now, ok: false, fails: (old?.fails ?? 0) + 1, lights: (old?.fails ?? 0) < 2 ? old?.lights ?? [] : [] }); continue; }
        const board = boardPlaces([...result.jobs.map((j: SourcedJob) => j.location ?? ""), ...[...kept.values()].map((l) => l.label)]);
        const lights = new Map<string, Light>(), out: string[] = [];
        for (const id of result.kept ?? []) { const l = kept.get(id); if (l && l.posted * 1000 >= now - LIGHT_DAYS * 24 * HOUR) lights.set(id, l); }
        for (const j of result.jobs) { const l = lightRole(j, lane, board, now); if (l) lights.set(l.id, l); else if (result.skipped) out.push(j.externalId.slice(strip("").length)); }
        const skipped = [...(result.skipped ?? []), ...out];
        stats.read++;
        if (lights.size) { stats.hiring++; stats.roles += lights.size; }
        state.set(slug, { at: now, ok: true, fails: 0, v: rulesOf(lane), robots, name: result.employer?.trim() || old?.name, listed: boards.get(slug), site: result.site ?? old?.site, total: result.total ?? result.jobs.length, lights: [...lights.values()], ...(skipped.length ? { skip: skipped } : {}) });
      } catch (error) {
        const why = (error as Error).message;
        if (why === "time") return;
        // A limit is the lane's pace, not the site's fault: leave the site unread.
        if (why !== "limited") { stats.failed++; state.set(slug, { ...(old ?? { lights: [] }), at: now, ok: false, fails: (old?.fails ?? 0) + 1, lights: (old?.fails ?? 0) < 2 ? old?.lights ?? [] : [] }); }
      }
    }
  }));
  return stats;
}

export const pack = (state: State) => gzipSync(JSON.stringify([...state]), { level: 6 });
export const unpack = (data: Uint8Array): State => new Map(JSON.parse(gunzipSync(data).toString("utf8")));

if (import.meta.main) {
  const [mode, lane, csv, folder] = process.argv.slice(2) as [string, Wide, string, string];
  const flag = (name: string, other: number) => { const i = process.argv.indexOf("--" + name); return i < 0 ? other : Number(process.argv[i + 1]); };
  if (!WIDE.includes(lane) || !csv) throw Error("sweep.ts run|cloud <" + WIDE.join("|") + "> <directory.csv> [state folder]");
  const boards = directory(lane, readFileSync(csv, "utf8"));
  if (mode === "run") {
    mkdirSync(folder, { recursive: true });
    const file = `${folder}/${lane}.gz`, state: State = existsSync(file) ? unpack(readFileSync(file)) : new Map();
    const timer = setInterval(() => writeFileSync(file, pack(state)), 60000);
    const stats = await sweep(lane, boards, state, flag("minutes", 60), flag("limit", Infinity));
    clearInterval(timer);
    writeFileSync(file, pack(state));
    console.log(lane, JSON.stringify(stats));
  } else {
    const saved = await loadState("lane-" + lane), state: State = saved ? unpack(saved) : new Map();
    // Saved every half hour, so a stopped runner loses little.
    for (let left = flag("minutes", 90); left > 0; left -= 30) {
      const stats = await sweep(lane, boards, state, Math.min(left, 30), flag("limit", Infinity));
      await saveState("lane-" + lane, pack(state));
      console.log(lane, JSON.stringify(stats));
      // Half an hour that brought only refusals means the system has had enough for today.
      if (!stats.due || stats.read + stats.failed + stats.refused >= stats.due || (stats.limits && !stats.read)) break;
    }
  }
}
