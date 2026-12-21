// Read only. Redirect stdout to an ignored JSONL file, then review exact
// labels, employer pages and URL overlap before preparing any approvals.
import { execFileSync } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";
import { fetchBoard, completeBoard } from "../../server/atsAdapters.ts";
import { normaliseSource, type Source } from "../../server/sourceWorker.ts";
import { worldRole } from "../../server/worldIndex.ts";
import { heldBoard, regionalBoard } from "./bulkFeeds.ts";

const intake = process.argv[2] === "--new";
const ids = [...new Set(process.argv.slice(intake ? 3 : 2))];
if (!ids.length || ids.length > 50) throw Error("Choose 1 to 50 board IDs");
const hex = Buffer.from(JSON.stringify(ids)).toString("hex");
const sql = `select s.id,s.slug,s.provider,s.company_id,c.name company_name,s.reviewed_regions,
 coalesce((select json_agg(json_build_object('office_id',o.id,'city_id',ct.id,
   'name',ct.name,'country',co.name,'country_code',co.code,'enabled',ct.enabled and co.enabled))
   from ezjobs.source_offices so join ezjobs.offices o on o.id=so.office_id
   join ezjobs.cities ct on ct.id=o.city_id join ezjobs.countries co on co.code=ct.country_code
   where so.source_id=s.id),'[]') locations
 from ezjobs.sources s join ezjobs.companies c on c.id=s.company_id
 where s.enabled and s.fail_streak=0 and s.id in
 (select jsonb_array_elements_text(convert_from(decode('${hex}','hex'),'UTF8')::jsonb))`;
const boards = intake ? ids.map((id) => {
  const [provider, slug, extra] = id.split(":");
  if (extra !== undefined || !slug || !regionalBoard(provider, slug)) throw Error("Invalid intake board");
  return { id, provider, slug } satisfies Pick<Source,"id"|"provider"|"slug">;
}) : JSON.parse(execFileSync("supabase", ["db", "query", "--linked", sql, "-o", "json"],
  { encoding: "utf8" })).rows as Source[];
if (boards.length !== ids.length) throw Error("Check enabled boards and failed feeds");
const limited = new Set<string>();
for (const b of boards) {
  if (heldBoard(b.provider, b.slug) || limited.has(b.provider)) continue;
  const jobs = await fetchBoard(b.provider, b.slug, AbortSignal.timeout(20000),
    undefined, () => limited.add(b.provider), "offline-discovery").catch(() => null);
  if (jobs?.length && completeBoard(jobs)) {
    if (jobs.oversized) console.error("Offline review only, exceeds scheduled limit", b.id);
    const now = Date.now();
    const listed = new Set("locations" in b ? normaliseSource(b, jobs).map((j) => j.source_url) : []);
    const potential = jobs.map((j) => worldRole(j, now)).filter((r) => r && !listed.has(r.url));
    console.log(JSON.stringify({ board: b.id, now, potential, intake, oversized: jobs.oversized }));
  } else console.error("Skipped incomplete read", b.id);
  await wait(1000);
}
