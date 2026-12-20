// Operator-only. Pass the fresh board screen and a separate, manually reviewed
// manifest. Never derive permission to publish from a country classifier.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { heldBoard } from "./bulkFeeds.ts";
import { validDate, type WorldRole } from "../../server/worldIndex.ts";
import { professionalRole } from "../../shared/jobScope.ts";

type Screen = { board: string; now: number; potential: WorldRole[] };
type Approval = { board: string; regions: Record<string, string> };
const [log, manifest, action] = process.argv.slice(2);
if (!log || !manifest || (action && action !== "--apply"))
  throw Error("Provide reads.jsonl and approvals.json, optionally --apply");
const approvals: Approval[] = JSON.parse(readFileSync(manifest, "utf8"));
if (!Array.isArray(approvals) || !approvals.length || approvals.length > 50 ||
    new Set(approvals.map((a) => a.board)).size !== approvals.length)
  throw Error("Choose 1 to 50 distinct approved boards");
const screens = new Map<string, Screen>();
for (const line of readFileSync(log, "utf8").trim().split("\n")) {
  const s: Screen = JSON.parse(line);
  screens.set(s.board, s);
}
const now = Date.now(), urls = new Set<string>();
for (const { board, regions } of approvals) {
  const s = screens.get(board);
  const [provider, slug] = board.split(":");
  if (!s || !slug || heldBoard(provider, slug) || !Number.isFinite(s.now) ||
      s.now > now || now - s.now > 86400000 || !Object.keys(regions).length)
    throw Error("Missing, held or stale board " + board);
  for (const [label, code] of Object.entries(regions)) {
    const matches = s.potential.filter((r) => r.location === label);
    const titles = new Set<string>();
    if (!matches.length || !label.trim() || label.length > 500 || !/^[A-Z]{2}$/.test(code))
      throw Error("Invalid region for " + board);
    for (const r of matches) {
      const title = r.title.trim().toLowerCase();
      if (!title || titles.has(title) || !professionalRole(title) || !validDate(r.posted, now) ||
          !r.body || !r.url.startsWith("https://") || urls.has(r.url))
        throw Error("Review role or duplicate on " + board);
      urls.add(r.url);
      titles.add(title);
    }
  }
}
// Hex encoding keeps employer text and board names outside SQL syntax.
// Recheck available space and lock only the selected sources at commit.
const hex = Buffer.from(JSON.stringify(approvals)).toString("hex");
if (hex.length > 100000) throw Error("Split this batch");
const sql = `with requested as (
  select * from jsonb_to_recordset(convert_from(decode('${hex}','hex'),'UTF8')::jsonb)
    as x(board text,regions jsonb)
), eligible as materialized (
  select s.id,r.regions from requested r join ezjobs.sources s on s.id=r.board
  where s.enabled and s.fail_streak=0 and (s.lease_expires_at is null or s.lease_expires_at<now())
  and not exists(select from jsonb_each_text(r.regions) e
    where not exists(select from ezjobs.countries k where k.code=e.value and k.enabled)
       or s.reviewed_regions ? e.key)
  and pg_database_size(current_database())<450000000
  for update of s skip locked
), accepted as (
  select * from eligible where (select count(*) from eligible)=(select count(*) from requested)
)${action ? `, queued as (
  update ezjobs.sources s set reviewed_regions=s.reviewed_regions||a.regions,
    next_poll_at=least(s.next_poll_at,now())
  from accepted a where a.id=s.id returning s.id
)` : ""}
select count(*) as boards,pg_database_size(current_database()) as bytes from ${action ? "queued" : "accepted"}`;
const [result] = JSON.parse(execFileSync("supabase", ["db", "query", "--linked", sql, "-o", "json"],
  { encoding: "utf8" })).rows;
if (result.boards !== approvals.length) throw Error("Review leases, existing labels, status or storage. Nothing queued.");
console.log({ ...result, screened: urls.size, queued: !!action });
