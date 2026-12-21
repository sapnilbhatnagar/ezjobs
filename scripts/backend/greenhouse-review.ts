// Offline only. No customer data, DB access, registration or public listings.
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { setTimeout as wait } from "node:timers/promises";
import { greenhouseJob, greenhouseRead, postingPath } from "../../server/atsAdapters.ts";
import { validDate, worldCountries, worldRole, type WorldRole } from "../../server/worldIndex.ts";
import { professionalRole } from "../../shared/jobScope.ts";
import { regionalBoard } from "./bulkFeeds.ts";

import { revision, completeMetadata, type Listing } from "../../server/greenhouseRegions.ts";
type Entry = { revision: string; requisition: number; role: WorldRole | null };
type Snapshot = { slug: string; country: string; checked: number; entries: Record<string, Entry> };

async function pacedRead(slug: string, id?: number) {
  if (id !== undefined) await wait(1100);
  return greenhouseRead(slug, id);
}

export async function review(slug: string, country: string, previous?: Snapshot,
  read = pacedRead, now = Date.now()) {
  if (!regionalBoard("greenhouse", slug) || !/^[A-Z]{2}$/.test(country) ||
      (previous && (previous.slug !== slug || previous.country !== country)))
    throw Error("Check employer and market");
  const jobs = completeMetadata(await read(slug));
  const ids = new Set(jobs.map(job => job.id));
  const entries: Record<string, Entry> = {};
  const pending: Listing[] = [];
  for (const job of jobs) {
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
