// Public metadata only. A hit identifies a board to review with screen-regions.ts.
// Never accept a fetch destination from the directory or write a production row.
import { readFileSync, renameSync, writeFileSync, existsSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import {
  completeBoard,
  fetchBoard,
  validBoardSlug,
  type BoardJobs,
} from "../../server/atsAdapters.ts";
import { digest, validDate, worldRole } from "../../server/worldIndex.ts";
import { heldBoard } from "./bulkFeeds.ts";
import { priorities } from "./uk-employers.ts";
import { providers } from "./discoveryQueue.ts";

const hour = 3600000;
type Read = {
  checked: number;
  due: number;
  dates: number[];
  techDates?: number[];
  etag?: string;
  failed?: boolean;
};
type State = { boards: Record<string, Read>; paused: Record<string, number> };
const towns =
  /\b(?:london|manchester|belfast|edinburgh|cardiff|swansea|newport|wrexham|glasgow|dundee|aberdeen|derry|lisburn|leeds|bristol|sheffield|liverpool|birmingham|brighton|oxford|cambridge|reading|milton keynes|nottingham|leicester|newcastle upon tyne|york|coventry|southampton|bath|portsmouth|exeter|derby|norwich|bournemouth|plymouth|swindon|slough|guildford|warrington|tywyn|basingstoke|ipswich|haywards heath|leamington spa|cheltenham|southend-on-sea|woking|farnborough|watford|solihull|bracknell|wokingham|lincolnshire|middlesbrough|gateshead)\b/i;

// Rank review work only. Never use a title or town match as approval.
const techTitle =
  /\b(?:software|developers?|devops|sre|site reliability|front[ -]?end|back[ -]?end|full[ -]?stack|cyber(?:security)?|machine learning|artificial intelligence|data (?:analyst|engineer|scientist|architect)|(?:ai|security|platform|systems|network|qa|infrastructure|cloud|it) (?:engineer|analyst|architect|specialist)|programmer|engineering (?:lead(?:er)?|manager))\b/i;

function reviewDates(jobs: BoardJobs, now: number) {
  const urls = new Map<string, number>();
  const techDates: number[] = [];
  for (const job of jobs) {
    const r = worldRole(job, now);
    if (!r || urls.has(r.url) || /\bnhs\b/i.test(r.title)) continue;
    if (
      r.countries.includes("GB") ||
      (!r.countries.length &&
        towns.test(r.location.replace(/\bnew\s+(?:york|london)\b/gi, "")))
    ) {
      urls.set(r.url, r.posted);
      if (techTitle.test(r.title)) techDates.push(r.posted);
    }
  }
  return { dates: [...urls.values()], techDates };
}

export function update(
  previous: Read | undefined,
  jobs: BoardJobs | null,
  now: number,
): Read {
  if (!jobs || !completeBoard(jobs) || (jobs.notModified && !previous?.etag))
    return { checked: now, due: now + 48 * hour, dates: [], failed: true };
  const { dates, techDates } = jobs.notModified
    ? {
        dates: previous!.dates.filter((t) => validDate(t, now)),
        techDates: previous!.techDates?.filter((t) => validDate(t, now)),
      }
    : reviewDates(jobs, now);
  return {
    checked: now,
    due: now + (dates.length ? 12 : 168) * hour,
    dates,
    techDates,
    etag: jobs.etag || (jobs.notModified ? previous?.etag : undefined),
  };
}

function discoveryRank(hint: boolean | undefined, ukName: boolean) {
  if (hint) return 1;
  if (ukName) return 2;
  return hint === false ? 3 : 4;
}

export function candidates(
  provider: (typeof providers)[number],
  input: string[],
  state: State,
  now: number,
  leads = new Map<string, boolean>(),
) {
  if (state.paused[provider] > now) return [];
  const unique = new Map<string, string>();
  for (const slug of input) {
    if (
      typeof slug !== "string" ||
      !validBoardSlug(provider, slug) ||
      heldBoard(provider, slug) ||
      /referrals?|job-description|sampleboard|examplecompany/i.test(slug) ||
      (provider === "teamtailor" && !/^[a-z0-9][a-z0-9-]{0,62}$/.test(slug))
    )
      continue;
    unique.set(slug.toLowerCase(), slug);
  }
  return [...unique.values()]
    .map((slug) => {
      const id = provider + ":" + slug;
      const old = state.boards[id];
      const hint = leads.get(id.toLowerCase());
      const priority =
        /uk$|^uk|london|british|belfast|cardiff|scotland|edinburgh|glasgow|wales|oxford|cambridge|manchester|leeds|bristol/i.test(
          slug,
        );
      return {
        id,
        slug,
        old,
        rank: old ? (old.dates.length ? 0 : 5) : discoveryRank(hint, priority),
        key: digest(id),
      };
    })
    .filter((b) => !b.old || b.old.due <= now)
    .sort(
      (a, b) =>
        a.rank - b.rank ||
        (a.old?.due ?? 0) - (b.old?.due ?? 0) ||
        a.key.localeCompare(b.key),
    );
}

async function main() {
  const [input, path, action] = process.argv.slice(2);
  if (!path || input === path || !["scan", "report"].includes(action))
    throw Error("roots.json state.json scan|report");
  const state: State = existsSync(path)
    ? JSON.parse(readFileSync(path, "utf8"))
    : { boards: {}, paused: {} };
  const start = Date.now();
  if (action === "scan") {
    const roots = JSON.parse(readFileSync(input, "utf8"));
    const deadline = start + 240000;
    let attempts = 0,
      complete = 0,
      unchanged = 0;
    const leads = await priorities(path + ".priorities", roots, start);
    console.log("Register shortlist", leads.size);
    const queues = providers.map((provider) => ({
      provider,
      batch: candidates(
        provider,
        roots[provider] ?? [],
        state,
        start,
        leads,
      ).slice(0, 12),
      failures: 0,
    }));
    // Interleave providers. One request chain at a time, at most 84 boards per pass.
    for (let i = 0; i < 12; i++)
      for (const q of queues) {
        const b = q.batch[i],
          p = q.provider;
        if (
          !b ||
          q.failures >= 4 ||
          state.paused[p] > start ||
          Date.now() >= deadline
        )
          continue;
        attempts++;
        const jobs = await fetchBoard(
          p,
          b.slug,
          AbortSignal.timeout(15000),
          b.old?.etag,
          () => {
            state.paused[p] = Date.now() + 6 * hour;
          },
        ).catch(() => null);
        const result = update(b.old, jobs, Date.now());
        state.boards[b.id] = result;
        if (result.failed) {
          if (++q.failures >= 4)
            state.paused[p] = Math.max(state.paused[p] ?? 0, Date.now() + hour);
        } else {
          q.failures = 0;
          complete++;
          if (jobs?.notModified) unchanged++;
        }
        await delay(1200);
      }
    writeFileSync(path + ".tmp", JSON.stringify(state), { mode: 0o600 });
    renameSync(path + ".tmp", path);
    console.log(new Date().toISOString(), {
      attempts,
      complete,
      unchanged,
      paused: providers.filter((p) => state.paused[p] > start),
    });
  }
  const now = Date.now();
  const hits = Object.entries(state.boards)
    .filter(([, b]) => b.checked >= now - 24 * hour)
    .map(([board, b]) => ({
      board,
      tech: b.techDates?.filter((t) => validDate(t, now)).length ?? 0,
      count: b.dates.filter((t) => validDate(t, now)).length,
    }))
    .filter((b) => b.count)
    .sort((a, b) => b.tech - a.tech || b.count - a.count);
  console.log({
    scanned: Object.keys(state.boards).length,
    reviewBoards: hits.length,
  });
  if (action === "report")
    for (const { board, count, tech } of hits)
      console.log(board, count, "tech", tech);
}
if (import.meta.main) await main();
