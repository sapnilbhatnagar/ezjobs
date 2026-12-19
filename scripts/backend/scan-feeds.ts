// Read only. A local checkpoint retains candidate evidence, never credentials or descriptions.
import { readFileSync, appendFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { completeBoard, fetchBoard } from "../../server/atsAdapters.ts";
import {
  screen,
  directoryLeads,
  latestEvidence,
  type Market,
  type Board,
} from "./bulkFeeds.ts";
const [path, out, count = "100"] = process.argv.slice(2);
const limit = Number(count);
if (
  !path ||
  !out?.endsWith(".jsonl") ||
  !Number.isInteger(limit) ||
  limit < 1 ||
  limit > 500
)
  throw Error(
    "Expected a board-directory CSV, local JSONL checkpoint and 1 to 500 reads",
  );
const sql = `
select
(select json_agg(json_build_object('office_id',c.id,'city_id',c.id,'name',c.name,'country',k.name,'country_code',c.country_code))
 from ezjobs.cities c join ezjobs.countries k on k.code=c.country_code where c.enabled and k.enabled) cities,
(select json_agg(json_build_object('provider',s.provider,'slug',s.slug,'enabled',s.enabled,'volume',s.board_total,'company',s.company_id,'name',f.name,
 'places',array(select o.city_id from ezjobs.source_offices so join ezjobs.offices o on so.office_id=o.id where so.source_id=s.id),
 'gaps',s.board_places)) from ezjobs.sources s join ezjobs.companies f on f.id=s.company_id) boards`;
type Known = Board & {
  enabled: boolean;
  name: string;
  company: string;
  places: string[];
  gaps: { place: string; count: number }[] | null;
};
function query(sql: string) {
  return JSON.parse(
    execFileSync("supabase", ["db", "query", "--linked", sql, "-o", "json"], {
      encoding: "utf8",
      maxBuffer: 12 * 1024 * 1024,
    }),
  ).rows[0];
}
const base: { cities: Market[]; boards: Known[] } = query(sql);
const known = new Set(base.boards.map((b) => b.slug.toLowerCase()));
const done = new Set<string>();
if (existsSync(out))
  for (const row of latestEvidence(readFileSync(out, "utf8")).values()) {
    if (Date.now() - row.checked < (row.failed ? 6 : 24) * 3600000)
      done.add(row.board);
  }
const extra = base.boards
  .filter(
    (b) =>
      b.enabled &&
      ["ashby", "greenhouse", "lever"].includes(b.provider) &&
      b.gaps?.some((g) =>
        base.cities.some(
          (c) =>
            !b.places.includes(c.city_id) &&
            g.place.toLowerCase().includes(c.name.toLowerCase()),
        ),
      ),
  )
  .sort((a, b) => b.volume - a.volume);
const leads = directoryLeads(readFileSync(path, "utf8")).filter(
  (b) => b.volume >= 5 && b.volume < 800 && !known.has(b.slug.toLowerCase()),
);
const boards: (Known | Board)[] = [...extra, ...leads]
  .filter((b) => !done.has(b.provider + ":" + b.slug))
  .slice(0, limit);
console.log({
  addresses: leads.length,
  possibleExtensions: extra.length,
  scheduled: boards.length,
});
// Keyset pages include historical IDs so reposts do not inflate the estimate.
const keys = new Set<string>();
let cursor = "";
while (boards.length) {
  const page: { ids: string[] | null; last_id: string } = query(`
    select array_agg(source_provider||':'||source_job_id) ids, max(id) last_id
    from (select id, source_provider, source_job_id from ezjobs.jobs
      where id > convert_from(decode('${Buffer.from(cursor).toString("hex")}','hex'),'UTF8')
      and source_provider in ('ashby','greenhouse','lever')
      order by id limit 25000) p`);
  if (!page.ids) break;
  for (const id of page.ids) keys.add(id);
  if (page.ids.length < 25000) break;
  cursor = page.last_id;
}
// Single lane per provider with pacing and a circuit breaker. Resume from disk.
await Promise.all(
  ["ashby", "greenhouse", "lever"].map(async (provider) => {
    let failures = 0;
    for (const b of boards.filter((b) => b.provider === provider)) {
      const board = b.provider + ":" + b.slug;
      const jobs = await fetchBoard(
        b.provider,
        b.slug,
        AbortSignal.timeout(15000),
        undefined,
        () => {
          failures = 4;
        },
      ).catch(() => null);
      const checked = Date.now();
      const info = {
        board,
        checked,
        ...("company" in b
          ? { company: b.company, name: b.name, places: b.places }
          : {}),
      };
      if (!jobs || !completeBoard(jobs)) {
        appendFileSync(out, JSON.stringify({ ...info, failed: true }) + "\n");
        if (++failures >= 4) break;
      } else {
        failures = 0;
        const cities =
          "company" in b
            ? base.cities.filter((c) => !b.places.includes(c.city_id))
            : base.cities;
        const result = screen(jobs, cities, keys, checked);
        appendFileSync(
          out,
          JSON.stringify({ ...info, raw: jobs.length, ...result }) + "\n",
        );
      }
      await delay(1000 * 2 ** failures);
    }
  }),
);
