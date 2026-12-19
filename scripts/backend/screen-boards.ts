// Read-only: pass up to 30 provider:slug leads. Never follow directory-supplied URLs.
// Resolve feeds via the existing adapters and exclude known boards and jobs.
import { matchesLocation } from "../../server/sourceWorker.ts";
import { execFileSync } from "node:child_process";
import { fetchBoard, validBoardSlug } from "../../server/atsAdapters.ts";
const leads = [...new Set(process.argv.slice(2))];
if (!leads.length || leads.length > 30)
  throw Error("Expected 1 to 30 board IDs");
const baseline = JSON.parse(
  execFileSync(
    "supabase",
    [
      "db",
      "query",
      "--linked",
      `
select pg_database_size(current_database()) bytes,
array(select lower(slug) from ezjobs.sources) boards,
(select json_agg(json_build_object('office_id',c.id,'city_id',c.id,'name',c.name,'country',k.name,'country_code',c.country_code))
 from ezjobs.cities c join ezjobs.countries k on k.code=c.country_code where c.enabled and k.enabled) cities,
array(select distinct source_provider||':'||source_job_id from ezjobs.jobs limit 60001) stored`,
      "-o",
      "json",
    ],
    { encoding: "utf8", maxBuffer: 8 * 1024 * 1024 },
  ),
).rows[0];
if (baseline.stored.length > 60000)
  throw Error(
    "Stored ID limit reached. Partition screening before proceeding.",
  );
const known = new Set(baseline.stored);
const now = Date.now();
const seenUrls = new Set<string>();
const report = [];
for (const lead of leads) {
  const [provider, slug, ...extra] = lead.split(":");
  if (
    (provider !== "greenhouse" &&
      provider !== "ashby" &&
      provider !== "lever") ||
    !slug ||
    extra.length ||
    !validBoardSlug(provider, slug) ||
    /internal|nhs/i.test(slug)
  )
    throw Error("Invalid lead");
  if (baseline.boards.includes(slug.toLowerCase())) {
    report.push({ lead, known: true });
    continue;
  }
  const jobs = await fetchBoard(
    provider,
    slug,
    AbortSignal.timeout(15000),
  ).catch(() => null);
  if (!jobs) {
    report.push({ lead, failed: true });
    continue;
  }
  const review = [];
  for (const j of jobs) {
    const age = now - Date.parse(j.postedAt ?? "");
    if (
      !(age >= 0 && age <= 21 * 86400000) ||
      j.postedPrecision === "unknown" ||
      !j.title.trim() ||
      !j.url?.startsWith("https://") ||
      !j.externalId ||
      /:(undefined|null)?$/.test(j.externalId) ||
      known.has(j.externalId) ||
      seenUrls.has(j.url)
    )
      continue;
    known.add(j.externalId);
    seenUrls.add(j.url);
    const mentions = baseline.cities
      .filter((place: Parameters<typeof matchesLocation>[1]) =>
        matchesLocation(j.location, place),
      )
      .map((place: { city_id: string }) => place.city_id);
    review.push({
      id: j.externalId,
      title: j.title,
      location: j.location,
      date: j.postedAt,
      url: j.url,
      mentions,
    });
  }
  report.push({
    lead,
    raw: jobs.length,
    dated: review.length,
    cityMentions: review.filter((j) => j.mentions.length).length,
    review,
  });
}
console.log(
  JSON.stringify(
    {
      checkedAt: new Date(now),
      databaseBytes: baseline.bytes,
      reviewOnly: report,
    },
    null,
    2,
  ),
);
