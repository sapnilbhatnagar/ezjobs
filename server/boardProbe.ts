import { PROVIDER_ENDPOINTS, bamboohrLocation, teamtailorJobs } from "./atsAdapters.ts";
import { countryWideRole, LISTED_DAYS, matchesLocation } from "./sourceWorker.ts";
import { serviceRpc } from "./serviceRpc.ts";
import { BRAND_WORDS, sponsorNorm, splitTrading } from "./sponsorRegister.ts";

// Finding job boards for licensed sponsors (22 October 2026; every listed UK city since
// 10 November 2026). Each sponsor on the Home Office register in a listed city is checked once: its
// likely board names are tried on each provider that can be read by name, and a board with roles
// in that city or UK-wide becomes a suggestion for an administrator to review. Nothing is added to
// the map without that review.
type Probeable = "greenhouse" | "lever" | "ashby" | "smartrecruiters" | "workable" | "teamtailor" | "bamboohr" | "recruitee";
interface Light {
  title: string;
  location: string | null;
  postedAt: string | null;
}
const UA = { "User-Agent": "EzJobs/1.0 (employer catalogue)" };
const DAY = 86_400_000;

/** Board names to try for an organisation: joined and hyphenated, with and without trailing
 *  business words ("Monzo Bank Ltd" gives monzobank, monzo-bank and monzo). */
export function slugCandidates(name: string): string[] {
  const { legal, trading } = splitTrading(name);
  const out = new Set<string>();
  for (const part of [trading, legal]) {
    if (!part) continue;
    const words = sponsorNorm(part).split(" ").filter(Boolean);
    const core = [...words];
    while (core.length > 1 && BRAND_WORDS.has(core[core.length - 1])) core.pop();
    for (const w of [words, core]) {
      if (!w.length) continue;
      out.add(w.join(""));
      if (w.length > 1) out.add(w.join("-"));
    }
  }
  return [...out].filter((s) => s.length >= 3 && s.length <= 60 && /^[a-z0-9][a-z0-9-]*$/.test(s)).slice(0, 4);
}

async function read(url: string, signal: AbortSignal): Promise<Buffer | null> {
  try {
    const r = await fetch(url, { redirect: "error", signal, headers: UA });
    if (!r.ok || !r.body) return null;
    const reader = r.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 6_000_000) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
    return Buffer.concat(chunks);
  } catch {
    return null;
  }
}
const json = async (url: string, signal: AbortSignal) => {
  const body = await read(url, signal);
  try {
    return body ? JSON.parse(body.toString("utf8")) : null;
  } catch {
    return null;
  }
};

/** Light reads of each provider's public board: titles, places and dates only. */
export const PROBES: Record<Probeable, (slug: string, signal: AbortSignal) => Promise<Light[] | null>> = {
  greenhouse: async (s, signal) => {
    const d = await json(`https://boards-api.greenhouse.io/v1/boards/${s}/jobs`, signal);
    return Array.isArray(d?.jobs)
      ? d.jobs.map((j: Record<string, any>) => ({ title: String(j.title ?? ""), location: j.location?.name ?? null, postedAt: j.first_published ?? null }))
      : null;
  },
  lever: async (s, signal) => {
    const d = await json(PROVIDER_ENDPOINTS.lever(s), signal);
    return Array.isArray(d)
      ? d.map((j: Record<string, any>) => ({
          title: String(j.text ?? ""),
          location: j.categories?.location ?? null,
          postedAt: j.createdAt ? new Date(j.createdAt).toISOString() : null,
        }))
      : null;
  },
  ashby: async (s, signal) => {
    const d = await json(`https://api.ashbyhq.com/posting-api/job-board/${s}`, signal);
    return Array.isArray(d?.jobs)
      ? d.jobs
          .filter((j: Record<string, any>) => j.isListed !== false)
          .map((j: Record<string, any>) => ({
            title: String(j.title ?? ""),
            location: [j.location, ...(j.secondaryLocations ?? []).map((l: Record<string, any>) => l?.location)].filter(Boolean).join("; ") || null,
            postedAt: j.publishedAt ?? null,
          }))
      : null;
  },
  smartrecruiters: async (s, signal) => {
    const d = await json(`https://api.smartrecruiters.com/v1/companies/${s}/postings?limit=100`, signal);
    // SmartRecruiters answers for any name; only a board with postings exists.
    return Array.isArray(d?.content) && d.totalFound > 0
      ? d.content.map((j: Record<string, any>) => ({
          title: String(j.name ?? ""),
          location: [j.location?.city, j.location?.region, j.location?.country === "gb" ? "United Kingdom" : j.location?.country].filter(Boolean).join(", ") || null,
          postedAt: j.releasedDate ?? null,
        }))
      : null;
  },
  workable: async (s, signal) => {
    const d = await json(`https://apply.workable.com/api/v1/widget/accounts/${s}`, signal);
    return Array.isArray(d?.jobs)
      ? d.jobs.map((j: Record<string, any>) => ({
          title: String(j.title ?? ""),
          location: [j.city, j.country].filter(Boolean).join(", ") || null,
          postedAt: j.published_on ?? null,
        }))
      : null;
  },
  teamtailor: async (s, signal) => {
    const body = await read(`https://${s}.teamtailor.com/jobs.rss`, signal);
    const xml = body?.toString("utf8") ?? "";
    return /<rss[\s>]/i.test(xml) ? teamtailorJobs(xml).map((j) => ({ title: j.title, location: j.location, postedAt: j.postedAt })) : null;
  },
  bamboohr: async (s, signal) => {
    const d = await json(`https://${s}.bamboohr.com/careers/list`, signal);
    return Array.isArray(d?.result)
      ? d.result.map((j: Record<string, any>) => ({ title: String(j.jobOpeningName ?? ""), location: bamboohrLocation(j), postedAt: null }))
      : null;
  },
  recruitee: async (s, signal) => {
    const d = await json(`https://${s}.recruitee.com/api/offers/`, signal);
    return Array.isArray(d?.offers)
      ? d.offers.map((j: Record<string, any>) => ({
          title: String(j.title ?? ""),
          location: j.location || [j.city, j.country].filter(Boolean).join(", ") || null,
          postedAt: j.published_at ?? null,
        }))
      : null;
  },
};

const LONDON = { office_id: "london", city_id: "london", name: "London", country: "United Kingdom", country_code: "GB" };
type Place = typeof LONDON;

/** Count once, keeping only the first few fresh examples and fallbacks for each admin preview. */
export function boardPreview(jobs: Light[], now: number, place: Place, limit: number) {
  let here = 0, fresh = 0;
  const recent: Light[] = [], fallback: Light[] = [];
  for (const job of jobs) {
    if (!matchesLocation(job.location, place) && !countryWideRole(job.location, place.country_code)) continue;
    here++;
    const age = now - Date.parse(job.postedAt ?? "");
    if (age >= 0 && age <= LISTED_DAYS * DAY) {
      fresh++;
      if (recent.length < limit) recent.push(job);
    } else if (fallback.length < limit) fallback.push(job);
  }
  return { here, fresh, sample: recent.concat(fallback.slice(0, limit - recent.length)) };
}

export function boardSummary(jobs: Light[], now = Date.now(), place: Place = LONDON) {
  const { here, fresh, sample } = boardPreview(jobs, now, place, 3);
  return {
    board_total: jobs.length,
    here,
    fresh,
    sample: sample.map((j) => ({ title: j.title.slice(0, 160), location: j.location?.slice(0, 160) ?? null })),
  };
}

interface Claimed {
  norm: string;
  name: string;
  town: string;
  rating: string;
  routes: string[];
  /** The listed city the sponsor is registered in (every listed UK city since 10 November 2026). */
  city_id?: string;
  city_name?: string;
}

/** Checks the next sponsors' likely boards within a time budget and records what was found. */
export async function probeSponsors(options: { limit?: number; budgetMs?: number; concurrency?: number; /** Only sponsors in this city. */ city?: string } = {}) {
  const started = Date.now(),
    deadline = started + (options.budgetMs ?? 40000);
  const orgs = await serviceRpc<Claimed[]>("ezjobs_probe_claim", { p_limit: options.limit ?? 12, ...(options.city ? { p_city: options.city } : {}) });
  const tasks = orgs.flatMap((org) =>
    slugCandidates(org.name).flatMap((slug) => (Object.keys(PROBES) as Probeable[]).map((provider) => ({ org, slug, provider }))),
  );
  const found: Record<string, unknown>[] = [];
  let next = 0,
    requests = 0;
  async function worker() {
    while (next < tasks.length && Date.now() < deadline - 3000) {
      const { org, slug, provider } = tasks[next++];
      requests++;
      const jobs = await PROBES[provider](slug, AbortSignal.timeout(Math.max(1000, Math.min(6000, deadline - Date.now() - 2000))));
      if (!jobs?.length) continue;
      const city = org.city_id && org.city_name ? { ...LONDON, office_id: org.city_id, city_id: org.city_id, name: org.city_name } : LONDON;
      const summary = boardSummary(jobs, Date.now(), city);
      if (summary.here > 0)
        found.push({ norm: org.norm, register_name: org.name, town: org.town, rating: org.rating, routes: org.routes, provider, slug, city_id: city.city_id, ...summary });
    }
  }
  await Promise.all(Array.from({ length: options.concurrency ?? 8 }, worker));
  // Organisations whose checks did not finish are recorded as checked with nothing found; the
  // register refreshes weekly, and a later admin run can reset them.
  const rows = [...found, ...orgs.map((o) => ({ norm: o.norm, register_name: o.name }))];
  const suggested = rows.length ? await serviceRpc<number>("ezjobs_probe_record", { p_rows: rows.slice(0, 200) }) : 0;
  return { checked: orgs.length, requests, found: found.length, suggested, ms: Date.now() - started };
}
