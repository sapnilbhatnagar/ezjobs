import { createHash } from "node:crypto";
import { greenhouseJob, greenhouseRead, postingPath, type BoardJobs } from "./atsAdapters.ts";
import { professionalRole } from "../shared/jobScope.ts";

// Only enable a tenant after comparing the regional read against the full feed.
export const regionalTenants = new Set(["andurilindustries"]);
export const detailLimit = 12;

export type Listing = {
  id: number; internal_job_id: number; updated_at: string; first_published: string;
  location: { name: string }; title: string; absolute_url: string; application_deadline?: string;
};

export function revision(j: Listing) {
  return createHash("sha256").update(JSON.stringify([j.id, j.internal_job_id, j.updated_at, j.first_published,
    j.location?.name, j.title, j.absolute_url, j.application_deadline])).digest("hex");
}

export function completeMetadata(raw: unknown): Listing[] {
  const data = raw as { jobs: Listing[]; meta: { total: number } } | null;
  if (!Array.isArray(data?.jobs) || !data.jobs.length || data.meta?.total !== data.jobs.length)
    throw Error("Incomplete or empty board");
  const ids = new Set<number>();
  for (const job of data.jobs) {
    if (!Number.isSafeInteger(job.id) || job.id <= 0 || ids.has(job.id) ||
        typeof job.location?.name !== "string" || typeof job.title !== "string" ||
        !Number.isFinite(Date.parse(job.updated_at))) throw Error("Invalid metadata");
    ids.add(job.id);
  }
  return data.jobs;
}

async function pacedRead(slug: string, id?: number, signal?: AbortSignal) {
  if (id !== undefined) await new Promise(resolve => setTimeout(resolve, 1000));
  return greenhouseRead(slug, id, signal);
}

export async function regionalFeed(
  slug: string, labels: Record<string, string>, since: number, now: number,
  signal: AbortSignal, unchanged: (hash: string) => boolean,
  read = pacedRead,
): Promise<BoardJobs> {
  if (!regionalTenants.has(slug) || !Object.keys(labels).length)
    throw Error("Unreviewed regional board");
  async function snapshot() {
    const all = completeMetadata(await read(slug, undefined, signal));
    const selected = new Map<number, Listing>();
    for (const j of all) {
      if (!Object.hasOwn(labels, j.location.name) || !professionalRole(j.title) || /\bnhs\b/i.test(j.title)) continue;
      const date = Date.parse(j.first_published);
      if (!Number.isFinite(date) || !Number.isSafeInteger(j.internal_job_id) || j.internal_job_id <= 0 ||
          (j.application_deadline && !Number.isFinite(Date.parse(j.application_deadline))) ||
          postingPath("greenhouse", slug, "greenhouse:" + j.id, new URL(j.absolute_url)) !== "job")
        throw Error("Invalid regional listing");
      if (date < since || date > now || (j.application_deadline && Date.parse(j.application_deadline) <= now)) continue;
      // Stable representative for multiple location ads of one requisition.
      if (j.id < (selected.get(j.internal_job_id)?.id ?? Infinity)) selected.set(j.internal_job_id, j);
    }
    if (selected.size > detailLimit) throw Error("Regional detail budget exceeded");
    const rows = [...selected.values()].sort((a, b) => a.id - b.id);
    const fingerprint = createHash("sha256").update("regional-v1:" + rows.map(revision).join(",")).digest("hex");
    return { rows, fingerprint, total: all.length };
  }
  const { rows, fingerprint, total } = await snapshot();
  if (unchanged(fingerprint)) return Object.assign([], { notModified: true });
  const jobs: BoardJobs = [];
  for (const row of rows) {
    signal.throwIfAborted();
    const full = await read(slug, row.id, signal) as (Listing & { content: string }) | null;
    if (!full?.content || revision(full) !== revision(row)) throw Error("Regional detail changed");
    const job = greenhouseJob(full);
    const text = job.jdText;
    if (!text || text.trim().length < 200) throw Error("Incomplete regional detail");
    Object.defineProperty(job, "jdText", { value: text });
    jobs.push(job);
  }
  // Never reconcile from a truncated detail pass or a moving snapshot.
  if ((await snapshot()).fingerprint !== fingerprint) throw Error("Regional snapshot changed");
  return Object.assign(jobs, { fingerprint, boardTotal: total });
}
