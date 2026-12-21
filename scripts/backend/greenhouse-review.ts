// Offline only. No customer data, DB access, registration or public listings.
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { setTimeout as wait } from "node:timers/promises";
import { greenhouseJob, greenhouseRead, postingPath } from "../../server/atsAdapters.ts";
import { digest, validDate, worldCountries, worldRole, type WorldRole } from "../../server/worldIndex.ts";
import { professionalRole } from "../../shared/jobScope.ts";
import { regionalBoard } from "./bulkFeeds.ts";

type Listing = {
  id: number; internal_job_id: number; updated_at: string; first_published: string;
  location: { name: string }; title: string; absolute_url: string; application_deadline?: string;
};
type Entry = { revision: string; requisition: number; role: WorldRole | null };
type Snapshot = { slug: string; country: string; checked: number; entries: Record<string, Entry> };

function revision(j: Listing) {
  return digest(JSON.stringify([j.id, j.internal_job_id, j.updated_at, j.first_published,
    j.location?.name, j.title, j.absolute_url, j.application_deadline]));
}

async function pacedRead(slug: string, id?: number) {
  if (id !== undefined) await wait(1100);
  return greenhouseRead(slug, id);
}

export async function review(slug: string, country: string, previous?: Snapshot,
  read = pacedRead, now = Date.now()) {
  if (!regionalBoard("greenhouse", slug) || !/^[A-Z]{2}$/.test(country) ||
      (previous && (previous.slug !== slug || previous.country !== country)))
    throw Error("Check employer and market");
  const data = await read(slug) as { jobs: Listing[]; meta: { total: number } } | null;
  if (!Array.isArray(data?.jobs) || !data.jobs.length || data.meta?.total !== data.jobs.length)
    throw Error("Incomplete or empty board");
  const ids = new Set<number>();
  const entries: Record<string, Entry> = {};
  const pending: Listing[] = [];
  for (const job of data.jobs) {
    if (!Number.isSafeInteger(job.id) || job.id <= 0 || ids.has(job.id) ||
        typeof job.location?.name !== "string" || typeof job.title !== "string" ||
        !Number.isFinite(Date.parse(job.updated_at))) throw Error("Invalid metadata");
    ids.add(job.id);
    if (!validDate(Date.parse(job.first_published), now) ||
        (job.application_deadline && !(Date.parse(job.application_deadline) > now)) ||
        !worldCountries(job.location.name).includes(country) ||
        !professionalRole(job.title) || /\bnhs\b/i.test(job.title) ||
        !Number.isSafeInteger(job.internal_job_id) || job.internal_job_id <= 0 ||
        postingPath("greenhouse", slug, "greenhouse:" + job.id, new URL(job.absolute_url)) !== "job")
      continue;
    const old = previous?.entries[job.id];
    if (old && old.revision === revision(job)) entries[job.id] = old;
    else pending.push(job);
  }
  // A partial detail pass is a checkpoint. Missing details never count as withdrawals.
  const batch = pending.slice(0, 25);
  for (const job of batch) {
    const full = await read(slug, job.id) as (Listing & { content: string }) | null;
    if (!full?.content || revision(full) !== revision(job)) throw Error("Detail unavailable or changed during scan");
    entries[job.id] = { revision: revision(job), requisition: job.internal_job_id,
      role: worldRole(greenhouseJob(full), now) };
  }
  const snapshot: Snapshot = { slug, country, checked: now, entries };
  const roles = Object.values(entries).filter(x => x.role);
  return { snapshot, total: ids.size, details: batch.length, pending: pending.length - batch.length,
    removed: Object.keys(previous?.entries ?? {}).filter(id => !ids.has(Number(id))),
    links: roles.length, requisitions: new Set(roles.map(x => x.requisition)).size };
}

if (import.meta.main) {
  const [slug, country, file] = process.argv.slice(2);
  if (!file) throw Error("Provide Greenhouse slug, country code and private snapshot path");
  const old = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : undefined;
  const { snapshot, ...stats } = await review(slug, country, old);
  writeFileSync(file + ".tmp", JSON.stringify(snapshot), { mode: 0o600 });
  renameSync(file + ".tmp", file);
  console.log(JSON.stringify(stats));
}
