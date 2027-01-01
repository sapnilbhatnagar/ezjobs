// The aggregator. Reads every known public employer board once and keeps two private results:
// review evidence for the catalogue, and a light record of each professional role for the job index.
//   node scripts/backend/aggregate.ts sweep  <roots.json> <state dir> [--minutes 50] [--only personio,ashby]
//   node scripts/backend/aggregate.ts report <state dir>
//   node scripts/backend/aggregate.ts cloud  <roots.json> <lane> [--minutes 45]   scheduled run on GitHub
//   node scripts/backend/aggregate.ts pull   <state dir>                          fetch that evidence for review
// Needs no credentials and never writes to the catalogue. Safe to stop and resume at any time.
import { appendFileSync, createReadStream, existsSync, mkdirSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { gunzipSync, gzipSync } from "node:zlib";
import { createInterface } from "node:readline";
import { setTimeout as delay } from "node:timers/promises";
import { completeBoard, fetchBoard, greenhouseJob, greenhouseRead, validBoardSlug, type BoardJobs, type Provider } from "../../server/atsAdapters.ts";
import { candidateCountry, readBoard, type BoardRead } from "../../server/intake.ts";
import { inScope, LIGHT_DAYS, LIGHT_READING, lightRole, toldOf } from "../../server/jobLight.ts";
import { boardPlaces } from "../../server/jobPlaces.ts";
import { boardEvidence } from "../../server/placeCountry.ts";
import { hydrateRoleDetail } from "../../server/roleDetail.ts";
import { sweepLanes, validateSweepState } from "../../server/worldStorage.ts";
import { loadState, saveState } from "../index/store.ts";
import { approvedBoards } from "../index/publish.ts";
import { pack, unpack, type State } from "../index/sweep.ts";
import { heldBoard, regionalBoard } from "./bulkFeeds.ts";
import { employerPage } from "./employerPage.ts";
import { request } from "./worldRequest.ts";

// Requests per second and parallel reads for each hiring system. These sit well under what each
// public feed tolerates. A 429 stops that lane, waits, then continues at half the pace.
export const LANES: Partial<Record<Provider, { rate: number; workers: number }>> = {
  greenhouse: { rate: 6, workers: 8 },
  ashby: { rate: 5, workers: 6 },
  lever: { rate: 6, workers: 6 },
  personio: { rate: 1, workers: 1 },
  teamtailor: { rate: 5, workers: 6 },
  recruitee: { rate: 1, workers: 1 },
  workable: { rate: 0.5, workers: 1 },
  smartrecruiters: { rate: 4, workers: 4 },
};
const HOUR = 3600000;
const UNNAMED = new Set(["ashby", "lever"]);
/** "lights" counts the roles kept for the job index. Missing means the board was last read before the index existed. */
export type Seen = { at: number; ok: boolean; leads: number; fails: number; lights?: number; etag?: string; /** The rules it was read under. */ v?: number };

/** When a board deserves another read: hiring ones daily, quiet ones weekly, dead ones monthly.
 *  A board read under older rules, or before its roles were kept, is due at once. */
export function dueAt(s: Seen) {
  if (!s.ok) return s.at + Math.min(720, 72 * 2 ** Math.min(s.fails, 4)) * HOUR;
  if (s.lights === undefined || s.v !== LIGHT_READING) return s.at;
  return s.at + (s.leads || s.lights ? 20 : 168) * HOUR;
}
const hiring = (s?: Seen) => (s ? s.leads + (s.lights ?? 0.25) : 0.5);
type Review = { approved: ReadonlySet<string>; registered?: string[] };
export function queue(provider: Provider, slugs: string[], seen: Map<string, Seen>, now: number, review?: Review) {
  const unique = new Map<string, string>();
  for (const slug of slugs)
    if (typeof slug === "string" && validBoardSlug(provider, slug) && !heldBoard(provider, slug) && !unique.has(slug.toLowerCase())) unique.set(slug.toLowerCase(), slug);
  // A reviewed Teamtailor tenant may be newer than the pinned directories. Only provider-owned hosts qualify.
  if (review && provider === "teamtailor") for (const board of review.approved) {
    if (!board.startsWith("teamtailor:")) continue;
    const slug = board.slice("teamtailor:".length);
    if (!unique.has(slug) && regionalBoard(provider, slug)) unique.set(slug, slug);
  }
  // Workable's rate limits can exhaust the time window before published employers are checked.
  // Only change their order with both lists present, so the catalogue retains equal priority.
  const published = provider === "workable" && review?.registered?.some(board => board.startsWith("workable:"))
    ? new Set([...review.approved, ...review.registered.map(board => board.toLowerCase())]) : undefined;
  const local = /uk$|^uk|london|gmbh|berlin|paris|madrid|amsterdam|europe|dublin/i;
  return [...unique.values()]
    .map((slug) => ({ slug, old: seen.get(provider + ":" + slug), priority: published?.has(provider + ":" + slug.toLowerCase()) ? 1 : 0 }))
    .filter((b) => !b.old || dueAt(b.old) <= now)
    // Within a group, boards with roles last time first, then unread ones, then quiet ones.
    .sort((a, b) => b.priority - a.priority || hiring(b.old) - hiring(a.old) || Number(local.test(b.slug)) - Number(local.test(a.slug)))
    .map((b) => b.slug);
}

async function* lines(path: string) {
  if (existsSync(path)) yield* createInterface({ input: createReadStream(path), crlfDelay: Infinity });
}

export async function latestReads(dir: string) {
  const reads = new Map<string, BoardRead>();
  for await (const line of lines(dir + "/reads.jsonl")) {
    // A stopped run can leave one unfinished last line.
    try { const r = JSON.parse(line) as BoardRead; reads.set(r.board, r); } catch { /* skip */ }
  }
  return reads;
}

/** Greenhouse's plain list is small, so descriptions are only downloaded for boards with a match. */
async function read(provider: Provider, slug: string, limited: () => void, etag?: string): Promise<BoardJobs | null> {
  const signal = AbortSignal.timeout(25000);
  if (provider === "greenhouse" && !etag) {
    const list = (await greenhouseRead(slug, undefined, signal, limited)) as { jobs?: Record<string, unknown>[] } | null;
    if (!Array.isArray(list?.jobs)) return null;
    const jobs = list.jobs.map(greenhouseJob), labels = jobs.map((j) => j.location ?? ""), evidence = boardEvidence(labels), places = boardPlaces(labels), now = Date.now();
    if (!jobs.some((j) => candidateCountry(j, evidence, now) || inScope(j, places, now))) return jobs;
  }
  const jobs = await fetchBoard(provider, slug, signal, etag, limited, "offline-discovery");
  return jobs && provider === "smartrecruiters" ? readSample(slug, jobs, limited) : jobs;
}

/** SmartRecruiters lists carry no advert text. Up to eight adverts, spread across the list, are
 *  enough to tell an employer from an agency. The collector reads every advert after approval. */
export async function readSample(slug: string, jobs: BoardJobs, limited: () => void, pause = 300): Promise<BoardJobs | null> {
  const evidence = boardEvidence([]), now = Date.now();
  const open = jobs.filter((j) => candidateCountry(j, evidence, now));
  const step = Math.ceil(open.length / 8), picked = open.filter((_, i) => i % step === 0);
  let read = 0, stop = false;
  for (const j of picked) {
    if (stop) return null;
    await delay(pause);
    const role = await hydrateRoleDetail(
      { source_url: j.url, source_board: slug, source_job_id: j.externalId.slice(16), title: j.title, published_at: j.postedAt },
      { onRateLimit: () => { stop = true; limited(); } },
    );
    if (typeof role?.description === "string") { j.jdText = role.description; read++; }
  }
  if (stop || (picked.length && !read)) return null;
  jobs.sampled = true;
  return jobs;
}

const lightFile = (dir: string, provider: string) => `${dir}/lights-${provider}.gz`;
async function sweep(rootsPath: string, dir: string, minutes: number, only?: string[], review?: Review) {
  mkdirSync(dir, { recursive: true });
  const lights = new Map<string, State>(Object.keys(LANES).map((p) => [p, existsSync(lightFile(dir, p)) ? unpack(readFileSync(lightFile(dir, p))) : new Map()]));
  const roots = JSON.parse(readFileSync(rootsPath, "utf8")) as Record<string, string[]>;
  const statePath = dir + "/seen.json";
  const seen = new Map<string, Seen>(existsSync(statePath) ? Object.entries(JSON.parse(readFileSync(statePath, "utf8"))) : []);
  const previous = await latestReads(dir);
  const deadline = Date.now() + minutes * 60000;
  const stats: Record<string, { read: number; failed: number; same: number; hiring: number; roles: number; index: number; limits: number; left: number }> = {};
  const save = () => {
    writeFileSync(statePath + ".tmp", JSON.stringify(Object.fromEntries(seen)), { mode: 0o600 });
    renameSync(statePath + ".tmp", statePath);
    writeFileSync(dir + "/progress.json", JSON.stringify({ at: new Date().toISOString(), stats }, null, 1));
  };
  const saveLights = () => { for (const [provider, state] of lights) if (state.size && (!only || only.includes(provider))) writeFileSync(lightFile(dir, provider), pack(state)); };
  const timer = setInterval(save, 15000);
  process.once("SIGTERM", () => { save(); saveLights(); process.exit(0); });
  await Promise.all(Object.entries(LANES).map(async ([name, lane]) => {
    if (only && !only.includes(name)) return;
    const provider = name as Provider, kept = lights.get(provider)!;
    const todo = queue(provider, roots[provider] ?? [], seen, Date.now(), review);
    const s = (stats[provider] = { read: 0, failed: 0, same: 0, hiring: 0, roles: 0, index: 0, limits: 0, left: todo.length });
    let next = 0, gap = 1000 / lane.rate, slot = Date.now(), pausedUntil = 0, strikes = 0;
    async function worker() {
      while (next < todo.length && Date.now() < deadline) {
        const slug = todo[next++], board = provider + ":" + slug;
        slot = Math.max(slot + gap, Date.now(), pausedUntil);
        if (slot > deadline) return;
        await delay(slot - Date.now());
        const old = seen.get(board), last = previous.get(board), light = kept.get(slug);
        // "Unchanged" is only useful for a board whose last answer is still held here, all of it.
        const held = old?.lights !== undefined && old.v === LIGHT_READING && (!old.leads || last) && (!old.lights || light?.lights.every((l) => !l.text || (l.long !== undefined && toldOf(l.flags) !== undefined)));
        let limited = false;
        const jobs = await read(provider, slug, () => { limited = true; }, held ? old.etag : undefined).catch(() => null);
        const now = Date.now();
        s.left = todo.length - next;
        if (limited) {
          // Not the board's fault: leave it unread and slow the whole lane down.
          s.limits++;
          if (now > pausedUntil) { gap = Math.min(gap * 1.6, 20000); pausedUntil = now + Math.min(45000 * 2 ** strikes++, 20 * 60000); }
          continue;
        }
        // Recover slowly towards the lane's own pace, never above it.
        gap = Math.max(1000 / lane.rate, gap * 0.999);
        strikes = 0;
        if (!jobs || !completeBoard(jobs)) {
          s.failed++;
          const fails = (old?.fails ?? 0) + 1;
          seen.set(board, { at: now, ok: false, leads: 0, fails });
          if (light && fails < 3) light.fails = fails; else kept.delete(slug);
          continue;
        }
        s.read++;
        if (jobs.notModified && held) {
          s.same++;
          seen.set(board, { ...old!, at: now });
          if (light) { light.at = now; light.lights = light.lights.filter((l) => l.posted * 1000 >= now - LIGHT_DAYS * 24 * HOUR); s.index += light.lights.length; }
          continue;
        }
        const result = readBoard(board, jobs, now), places = boardPlaces(jobs.map((j) => j.location ?? ""));
        const roles = new Map(jobs.flatMap((j) => { const l = lightRole(j, provider, places, now, true); return l ? [[l.id, l] as const] : []; }));
        if (roles.size) {
          let employer = result.employer || light?.name;
          if (!employer && UNNAMED.has(provider)) {
            // One extra page, read once for each hiring board at the lane's own pace.
            slot = Math.max(slot + gap, Date.now());
            await delay(slot - Date.now());
            employer = (await employerPage(provider, slug).catch(() => "")) || undefined;
          }
          kept.set(slug, { at: now, ok: true, fails: 0, name: employer, total: jobs.length, lights: [...roles.values()] });
        } else kept.delete(slug);
        s.index += roles.size;
        seen.set(board, { at: now, ok: true, v: LIGHT_READING, leads: result.leads.length, lights: roles.size, fails: 0, etag: result.leads.length || roles.size ? jobs.etag : undefined });
        if (result.leads.length) { s.hiring++; s.roles += result.leads.length; }
        if (result.leads.length || last) appendFileSync(dir + "/reads.jsonl", JSON.stringify(result) + "\n");
      }
    }
    await Promise.all(Array.from({ length: lane.workers }, worker));
  }));
  clearInterval(timer);
  save();
  saveLights();
  console.log(JSON.stringify(stats, null, 1));
}

/** One lane's memory in a single file: when each board was read, and what it was hiring for. */
export async function packState(dir: string) {
  const seen = JSON.parse(readFileSync(dir + "/seen.json", "utf8")) as Record<string, Seen>;
  const reads = [...(await latestReads(dir)).values()].filter((r) => r.leads.length && seen[r.board]?.leads);
  return gzipSync(JSON.stringify({ reads, seen }), { level: 9 });
}
export function unpackState(dir: string, data: Buffer) {
  const { reads, seen } = JSON.parse(gunzipSync(data, { maxOutputLength: 32000000 }).toString()) as { reads: BoardRead[]; seen: Record<string, Seen> };
  mkdirSync(dir, { recursive: true });
  writeFileSync(dir + "/seen.json", JSON.stringify(seen));
  writeFileSync(dir + "/reads.jsonl", reads.map((r) => JSON.stringify(r) + "\n").join(""));
}
// Each lane has one writer. Replacing the same private file is safe even if the first reply was lost.
export async function saveSweepCheckpoint(lane: string, data: Buffer) {
  validateSweepState(lane, data);
  const body = { data: data.toString("base64") };
  for (let attempt = 0; ; attempt++) {
    try {
      await request("?sweep=" + lane, body);
      return;
    } catch (error) {
      const status = (error as { status?: number })?.status;
      const transient = (status !== undefined && status >= 500 && status < 600) ||
        error instanceof TypeError || (error instanceof Error && error.name === "TimeoutError");
      if (!transient || attempt >= 2) throw error;
      console.warn("Retrying private sweep save", lane, status ?? "network", attempt + 1);
      await delay(3000 * 2 ** attempt);
    }
  }
}
async function cloud(roots: string, lane: string, minutes: number) {
  const dir = "test-results/aggregate/" + lane;
  const { data } = (await request("?sweep=" + lane)) as { data: string | null };
  if (data) unpackState(dir, Buffer.from(data, "base64"));
  const lights = await loadState("lane-" + lane);
  mkdirSync(dir, { recursive: true });
  if (lights) writeFileSync(lightFile(dir, lane), lights);
  let review: Review | undefined;
  if (lane === "workable" || lane === "teamtailor") {
    review = { approved: new Set(approvedBoards(readFileSync(new URL("../index/approved.txt", import.meta.url), "utf8")).keys()) };
    if (lane === "workable") try {
      const saved = await loadState("catalogue");
      const boards = saved && JSON.parse(gunzipSync(saved, { maxOutputLength: 64000000 }).toString("utf8")).boards;
      if (Array.isArray(boards) && boards.every(b => typeof b === "string")) review.registered = boards;
    } catch { /* A missing snapshot keeps the normal queue order. */ }
  }
  await sweep(roots, dir, minutes, [lane], review);
  // The index first: a count without its roles only costs one extra read of that board tomorrow.
  if (existsSync(lightFile(dir, lane))) await saveState("lane-" + lane, readFileSync(lightFile(dir, lane)));
  await saveSweepCheckpoint(lane, await packState(dir));
}
function pull(dir: string) {
  mkdirSync(dir, { recursive: true });
  for (const lane of sweepLanes) {
    // The storage client refuses to overwrite, so each pull lands beside the last and replaces it.
    const file = dir + "/" + lane + ".gz", fresh = file + "." + Date.now();
    try {
      execFileSync("supabase", ["--experimental", "storage", "cp", "ss:///world-index-private/sweep/" + lane + ".gz", fresh, "--linked"], { stdio: "pipe" });
      unpackState(dir + "/" + lane, readFileSync(fresh));
      renameSync(fresh, file);
      console.log(lane, "ready");
    } catch (error) {
      // A lane that has never run leaves an empty download behind.
      const missing = existsSync(fresh) && !statSync(fresh).size;
      if (existsSync(fresh)) unlinkSync(fresh);
      const why = String((error as { stderr?: Buffer }).stderr ?? error);
      console.log(lane, missing ? "has no evidence yet" : "failed: " + (/"message":"([^"]{1,160})/.exec(why)?.[1] ?? why.slice(0, 160)));
    }
  }
}
/** A state folder may hold one sweep or a folder for each lane. An unchanged board counts as read again. */
export async function allReads(dir: string) {
  const reads = new Map<string, BoardRead>();
  for (const at of [dir, ...sweepLanes.map((l) => dir + "/" + l)]) {
    if (!existsSync(at + "/seen.json")) continue;
    const seen = JSON.parse(readFileSync(at + "/seen.json", "utf8")) as Record<string, Seen>;
    for (const r of (await latestReads(at)).values()) {
      const state = seen[r.board];
      if (state?.ok) r.at = Math.max(r.at, state.at);
      if (!(reads.get(r.board)?.at! > r.at)) reads.set(r.board, r);
    }
  }
  return reads;
}

async function report(dir: string) {
  const totals = new Map<string, { boards: Set<string>; roles: number; tech: number }>();
  for (const r of (await allReads(dir)).values())
    for (const l of r.leads) {
      const t = totals.get(l.country) ?? { boards: new Set<string>(), roles: 0, tech: 0 };
      t.boards.add(r.board); t.roles++; if (l.tech) t.tech++;
      totals.set(l.country, t);
    }
  console.table([...totals].map(([country, t]) => ({ country, boards: t.boards.size, roles: t.roles, tech: t.tech })).sort((a, b) => b.roles - a.roles));
}

if (import.meta.main) {
  const [action, ...args] = process.argv.slice(2);
  const flag = (name: string) => { const i = args.indexOf("--" + name); return i < 0 ? undefined : args[i + 1]; };
  // One line per missing board would bury the summary.
  console.error = () => {};
  if (action === "sweep" && args[1]) await sweep(args[0], args[1], Number(flag("minutes") ?? 50), flag("only")?.split(","));
  else if (action === "report" && args[0]) await report(args[0]);
  else if (action === "cloud" && args[1]) await cloud(args[0], args[1], Number(flag("minutes") ?? 45));
  else if (action === "pull" && args[0]) pull(args[0]);
  else throw Error("aggregate.ts sweep <roots.json> <state dir> [--minutes 50] [--only provider,...] | report <state dir> | cloud <roots.json> <lane> | pull <state dir>");
}
