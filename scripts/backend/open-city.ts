// Open more cities from roles EzJobs already lists.
//   node scripts/backend/open-city.ts bristol,leeds            show what each city would hold
//   node scripts/backend/open-city.ts bristol,leeds --stage    link its employers and queue them
//   npm run ingest -- 12                                       read them again
//   node scripts/backend/open-city.ts bristol,leeds --open     publish each city that passes the rule
// Finish all three steps together: a role linked only to an unopened city is not shown anywhere.
// Operator only, through the linked Supabase project.
import { placeInCity } from "../../server/cityMapLayout.ts";
import { boardEvidence, placeCountry } from "../../server/placeCountry.ts";
import { matchesLocation } from "../../server/sourceWorker.ts";
import { query, type City } from "./publish-boards.ts";

export type Board = { id: string; company: string; name: string; cities: string[]; labels: Record<string, number> };

/** The employers whose own wording places roles in this city, and any wording that leaves doubt. */
export function cityBoards(city: City, boards: Board[]) {
  const sure: { board: Board; roles: number }[] = [], doubt: { board: string; label: string }[] = [];
  for (const board of boards) {
    const evidence = boardEvidence(Object.keys(board.labels));
    const here = Object.keys(board.labels).filter((l) => matchesLocation(l, city));
    if (!here.length) continue;
    const unclear = here.filter((l) => !boardEvidence([l]).explicit.has(city.country_code) && placeCountry(l, evidence) !== city.country_code);
    // The collector applies one rule to the whole board, so one unclear label holds the board.
    if (unclear.length) unclear.forEach((label) => doubt.push({ board: board.id, label }));
    else sure.push({ board, roles: here.reduce((n, l) => n + board.labels[l], 0) });
  }
  return { sure, doubt };
}

async function main() {
  const [list, action] = process.argv.slice(2), ids = (list ?? "").split(",");
  if (!ids.every((id) => /^[a-z][a-z0-9-]{1,59}$/.test(id)) || ![undefined, "--stage", "--open"].includes(action)) throw Error("open-city.ts <city,...> [--stage | --open]");
  if (action === "--open") {
    for (const id of ids) {
      try { console.log(id, query(`with r as materialized (select * from ezjobs.review_market('${id}',true)) select * from r`)[0]); }
      catch (error) { console.log(id, "stays closed:", /Insufficient verified coverage|Unsupported market|Expansion paused/.exec(String((error as { stderr?: Buffer }).stderr ?? error))?.[0] ?? "failed"); }
    }
    return;
  }
  const cities = query<City>(`select '' office_id,c.id city_id,c.name,k.name country,k.code country_code,true enabled,c.lat,c.lng from ezjobs.cities c join ezjobs.countries k on k.code=c.country_code and k.enabled where c.id in (${ids.map((i) => `'${i}'`).join()}) and not c.enabled`);
  const boards = query<Board>(`select s.id,s.company_id company,c.name,
    coalesce((select json_agg(o.city_id) from ezjobs.source_offices so join ezjobs.offices o on o.id=so.office_id where so.source_id=s.id),'[]') cities,
    json_object_agg(l.label,l.n) labels from ezjobs.sources s join ezjobs.companies c on c.id=s.company_id
    join lateral (select j.location_label label,count(distinct j.source_url) n from ezjobs.jobs j where j.source_provider=s.provider and j.source_board=s.slug and j.status='open'
      and not j.is_illustrative and j.professional_role and j.posted_precision<>'unknown' and octet_length(j.description)>=200 and j.published_at>now()-interval '21 days' and j.location_label is not null group by 1) l on true
    where s.enabled group by s.id,c.name`);
  const batch = new Map<string, { board: Board; locations: object[] }>();
  for (const city of cities) {
    const { sure, doubt } = cityBoards(city, boards);
    const roles = sure.reduce((n, s) => n + s.roles, 0), employers = new Set(sure.map((s) => s.board.company)).size, passes = roles >= 30 && employers >= 10;
    console.log(city.city_id, { roles, employers, passes, unlinked: sure.filter((s) => !s.board.cities.includes(city.city_id)).length }, doubt.map((d) => d.board + " " + d.label));
    if (!passes) continue;
    for (const { board } of sure) {
      if (board.cities.includes(city.city_id)) continue;
      const entry = batch.get(board.id) ?? { board, locations: [] };
      entry.locations.push({ city: city.city_id, ...placeInCity(city.city_id + "-" + board.company, { id: city.city_id, lat: city.lat, lng: city.lng }) });
      batch.set(board.id, entry);
    }
  }
  if (action !== "--stage") return;
  const rows = [...batch.values()].map(({ board, locations }) => ({ provider: board.id.slice(0, board.id.indexOf(":")), slug: board.id.slice(board.id.indexOf(":") + 1), company: board.company, name: board.name, stage: true, locations, regions: {} }));
  for (let i = 0; i < rows.length; i += 100) {
    const hex = Buffer.from(JSON.stringify(rows.slice(i, i + 100))).toString("hex");
    const [{ r }] = query<{ r: { extended: string[]; skipped: unknown[] } }>(`select ezjobs.intake_boards(convert_from(decode('${hex}','hex'),'UTF8')::jsonb) r`);
    console.log({ linked: r.extended.length, skipped: r.skipped });
  }
}
if (import.meta.main) await main();
