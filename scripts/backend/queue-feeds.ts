// Apply ONLY explicit operator approvals. No directory-derived SQL or URL reads.
// The transaction queues the existing collector. It never writes jobs itself.
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { placeInCity } from "../../server/cityMapLayout.ts";
import { validBoardSlug } from "../../server/atsAdapters.ts";
import {
  currentPosting,
  heldBoard,
  latestEvidence,
  overlappingBoards,
  type Board,
} from "./bulkFeeds.ts";
type Approval = {
  board: string;
  cities: string[];
  company?: string;
  name?: string;
  reviewedConflicts?: boolean;
  stage?: boolean;
};
const [log, manifest, action] = process.argv.slice(2);
if (!log || !manifest || (action && action !== "--apply"))
  throw Error("Provide evidence.jsonl and approvals.json, optionally --apply");
function query(sql: string) {
  return JSON.parse(
    execFileSync("supabase", ["db", "query", "--linked", sql, "-o", "json"], {
      encoding: "utf8",
    }),
  ).rows;
}
const evidence = latestEvidence(readFileSync(log, "utf8"));
const overlaps = overlappingBoards(evidence.values());
const approvals: Approval[] = JSON.parse(readFileSync(manifest, "utf8"));
if (
  !Array.isArray(approvals) ||
  approvals.length < 1 ||
  approvals.length > 50 ||
  new Set(approvals.map((a) => a.board)).size !== approvals.length
)
  throw Error("Choose 1 to 50 distinct boards");
const market: { id: string; lat: number; lng: number; enabled: boolean; bytes: number }[] = query(
  "select c.id,c.lat,c.lng,c.enabled,pg_database_size(current_database()) bytes from ezjobs.cities c join ezjobs.countries k on k.code=c.country_code where k.enabled limit 500",
);
const ids = new Set<string>(),
  urls = new Set<string>();
const plans = approvals.map(
  ({ board, cities, company, name, reviewedConflicts, stage }) => {
    const e = evidence.get(board);
    const [provider, slug, extra] = board.split(":");
    if (
      !e?.fresh?.length ||
      !Number.isFinite(e.checked) ||
      e.checked > Date.now() ||
      Date.now() - e.checked > 86400000 ||
      extra !== undefined ||
      !["greenhouse", "ashby", "lever"].includes(provider) ||
      !slug ||
      !validBoardSlug(provider as Board["provider"], slug) ||
      heldBoard(provider, slug)
    )
      throw Error("Missing, stale or invalid board " + board);
    if (!e.company && overlaps.has(board))
      throw Error(
        "Overlapping board inventory " + board + " and " + overlaps.get(board),
      );
    if (e.conflicts && reviewedConflicts !== true)
      throw Error("Check possible duplicates on " + board);
    if (e.company && (name || company))
      throw Error("Existing identity must not change");
    if (stage === true && !e.company)
      throw Error("Only existing boards can stage cities");
    const id = e.company || company,
      label = e.name || name;
    if (
      !id ||
      !label?.trim() ||
      !cities.length ||
      new Set(cities).size !== cities.length
    )
      throw Error("Review company and cities " + board);
    const fresh = e.fresh.filter(
      (j) =>
        j.places.some((p) => cities.includes(p)) &&
        currentPosting(j.date, Date.now()),
    );
    for (const j of fresh) {
      if (ids.has(j.id) || urls.has(j.url))
        throw Error("Repeated source ID or URL " + board);
      ids.add(j.id);
      urls.add(j.url);
    }
    const locations = cities.map((city) => {
      const c = market.find((c) => c.id === city);
      if (!c || (!c.enabled && stage !== true) || !fresh.some((j) => j.places.includes(city)))
        throw Error("No current evidence " + board + " " + city);
      return { city, ...placeInCity(city + "-" + id, c) };
    });
    return {
      provider,
      slug,
      company: id,
      name: label,
      stage: stage === true,
      create_board: !e.company,
      locations,
    };
  },
);
// An estimate, not a hard upper bound. Allow for index overhead and country matches.
const bytes = Number(market[0].bytes);
const projected = bytes + ids.size * 24000 + plans.length * 50000;
console.log({
  boards: plans.length,
  links: plans.reduce((n, b) => n + b.locations.length, 0),
  candidates: ids.size,
  bytes,
  projected,
});
if (!Number.isFinite(projected) || projected >= 450000000)
  throw Error("Reduce batch to preserve storage reserve");
if (action === "--apply") {
  // Hex transport prevents input strings from changing the SQL statement.
  const payload = Buffer.from(JSON.stringify(plans)).toString("hex");
  console.log(
    JSON.stringify(
      query(
        "select ezjobs.queue_reviewed_coverage(convert_from(decode('" +
          payload +
          "','hex'),'UTF8')::jsonb) as queued",
      )[0],
    ),
  );
}
