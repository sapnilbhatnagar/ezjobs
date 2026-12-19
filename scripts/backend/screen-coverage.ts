// Read-only opportunity report. Never add a source or assign an office from a text match.
import { execFileSync } from "node:child_process";
import { fetchBoard } from "../../server/atsAdapters.ts";

const limit = Number(process.argv[2] ?? 8);
if (!Number.isInteger(limit) || limit < 1 || limit > 20)
  throw Error("Choose 1 to 20 boards");
type Board = {
  provider: "ashby" | "greenhouse" | "lever";
  slug: string;
  targets: { city: string; place: string }[];
  stored: string[];
  bytes: number;
};
const sql = `
with gaps as (
 select s.provider,s.slug,c.id city,p->>'place' place,(p->>'count')::integer mentions
 from ezjobs.sources s join ezjobs.cities c on c.enabled
 join ezjobs.countries co on co.enabled and co.code=c.country_code
 cross join lateral jsonb_array_elements(s.board_places) p
 where s.enabled and s.provider in ('ashby','greenhouse','lever')
 and strpos(lower(p->>'place'),lower(c.name))>0
 and not exists (select 1 from ezjobs.source_offices so join ezjobs.offices o on o.id=so.office_id
                 where so.source_id=s.id and o.city_id=c.id)
), shortlist as (
 select provider,slug,jsonb_agg(jsonb_build_object('city',city,'place',place)) targets,sum(mentions) volume
 from gaps group by provider,slug order by volume desc,provider,slug limit ${limit}
)
select provider,slug,targets,pg_database_size(current_database()) bytes,
 array(select distinct j.source_job_id from ezjobs.jobs j
       where j.source_provider=b.provider and j.source_board=b.slug) stored
 from shortlist b order by volume desc,provider,slug`;
const boards: Board[] = JSON.parse(
  execFileSync("supabase", ["db", "query", "--linked", sql, "-o", "json"], {
    encoding: "utf8",
    maxBuffer: 8 * 1024 * 1024,
  }),
).rows;
const now = Date.now();
const seen = new Set<string>();
const report: { board: string; city: string; candidates: number }[] = [];
const failed: string[] = [];
for (const { provider, slug, targets, stored } of boards) {
  const board = provider + "/" + slug;
  const jobs = await fetchBoard(
    provider,
    slug,
    AbortSignal.timeout(18000),
  ).catch(() => null);
  if (!jobs) {
    failed.push(board);
    continue;
  }
  const known = new Set(stored);
  const byCity = new Map<string, Set<string>>();
  for (const job of jobs) {
    const id = job.externalId.slice(provider.length + 1);
    const date = Date.parse(job.postedAt ?? "");
    if (
      !id ||
      id === "undefined" ||
      !job.title.trim() ||
      !job.url?.startsWith("https://") ||
      known.has(id) ||
      !Number.isFinite(date) ||
      date > now ||
      date < now - 21 * 86400000 ||
      job.postedPrecision === "unknown"
    )
      continue;
    const places = job.location?.split(";").map((p) => p.trim());
    for (const { place, city } of targets) {
      if (!places?.includes(place)) continue;
      seen.add(job.externalId);
      const ids = byCity.get(city) ?? new Set<string>();
      ids.add(id);
      byCity.set(city, ids);
    }
  }
  for (const [city, ids] of byCity)
    report.push({ board, city, candidates: ids.size });
}
console.log(
  JSON.stringify(
    {
      checkedAt: new Date(now),
      databaseBytes: boards[0]?.bytes,
      boards: boards.length,
      failed,
      uniqueCandidateIds: seen.size,
      reviewOnly: report.sort((a, b) => b.candidates - a.candidates),
    },
    null,
    2,
  ),
);
