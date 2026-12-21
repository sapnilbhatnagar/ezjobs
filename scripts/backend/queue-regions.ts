import { regionalFeed, regionalTenants } from "../../server/greenhouseRegions.ts";
import { LISTED_DAYS } from "../../server/sourceWorker.ts";
// Operator-only. Pass the fresh board screen and a separate, manually reviewed
// manifest. Never derive permission to publish from a country classifier.
import { setTimeout as wait } from "node:timers/promises";
import { checkApplication } from "./applicationLinks.ts";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { heldBoard, regionalBoard } from "./bulkFeeds.ts";
import { validDate, type WorldRole } from "../../server/worldIndex.ts";
import { professionalRole } from "../../shared/jobScope.ts";

type Screen = { oversized?: boolean; intake?: boolean; board: string; now: number; potential: WorldRole[] };
type Approval = { employer?: { id: string; name: string }; board: string; regions: Record<string, string> };
const [log, manifest, action] = process.argv.slice(2);
if (!log || !manifest || process.argv.length > 5 || (action !== undefined && !["--check-links", "--apply"].includes(action)))
  throw Error("Provide reads.jsonl and approvals.json, optionally --check-links or --apply");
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
const checks: { board: string; role: WorldRole }[] = [];
const intake = approvals[0].employer !== undefined;
if (intake && approvals.length !== 1) throw Error("Review each new employer separately");
for (const { board, regions, employer } of approvals) {
  const s = screens.get(board);
  const [provider, slug] = board.split(":");
  if (s?.oversized && action !== "--check-links" && !(intake && provider === "greenhouse" && regionalTenants.has(slug)))
    throw Error("Board exceeds the scheduled refresh limit: " + board);
  if (!s || !!s.intake !== intake || intake !== (employer !== undefined) || !slug || heldBoard(provider, slug) || !Number.isFinite(s.now) ||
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
      if (action === "--check-links") checks.push({ board, role: r });
      urls.add(r.url);
      titles.add(title);
    }
  }
}
// This mode performs no database reads or writes. Never treat an HTTP
// match as approval or fall through into either registration path.
if (action === "--check-links") {
  if (checks.length > 100) throw Error("Review at most 100 links at a time");
  for (const { board, role } of checks) {
    const status = await checkApplication(board, role);
    console.log(JSON.stringify({ board, id: role.id, status }));
    if (status !== "matched") process.exitCode = 1;
    if (status === "rate_limited") break;
    await wait(1000);
  }
  process.exit(process.exitCode ?? 0);
}
if (intake) {
  const { board, regions, employer } = approvals[0];
  const [provider, slug, extra] = board.split(":");
  if (!employer || !/^[a-z0-9-]{1,80}$/.test(employer.id) || !employer.name.trim() ||
      employer.name.length > 180 || extra !== undefined ||
      !regionalBoard(provider, slug)) throw Error("Check reviewed employer identity");
  if (provider === "greenhouse" && regionalTenants.has(slug)) {
    const snapshot = await regionalFeed(slug, regions, now - LISTED_DAYS * 86400000, now,
      AbortSignal.timeout(20000), () => false);
    if (snapshot.length !== urls.size || snapshot.some(j => !j.url || !urls.has(j.url)))
      throw Error("Regional feed differs from reviewed links");
  }
  const plan = [{ provider, slug, company: employer.id, name: employer.name.trim(),
    create_board: true, locations: [], regions }];
  const hex = Buffer.from(JSON.stringify(plan)).toString("hex");
  const links = Buffer.from(JSON.stringify([...urls])).toString("hex");
  if (hex.length + links.length > 100000) throw Error("Reduce intake size");
  // Check the existing registry, even disabled sources, and historical URLs.
  // Registration rechecks the identity and scheduler reserve under its lock.
  const sql = `with plan as (
    select convert_from(decode('${hex}','hex'),'UTF8')::jsonb as batch
  ), reviewed as (
    select batch from plan where
      not exists(select from ezjobs.sources where lower(slug)=lower(batch->0->>'slug'))
      and not exists(select from ezjobs.companies where id=batch->0->>'company' or lower(name)=lower(batch->0->>'name'))
      and not exists(select from jsonb_each_text(batch->0->'regions') e
        where not exists(select from ezjobs.countries k where k.code=e.value and k.enabled))
      and not exists(select from ezjobs.jobs where source_url in (
        select jsonb_array_elements_text(convert_from(decode('${links}','hex'),'UTF8')::jsonb)))
      and pg_database_size(current_database())+${urls.size * 24000 + 50000}<450000000
      and (select coalesce(sum(86400/extract(epoch from ezjobs.poll_interval(provider,slug))),0)
        from ezjobs.sources where enabled)+16<=5529
  ) select ${action ? "ezjobs.queue_reviewed_coverage(batch)" : "jsonb_array_length(batch)"} as boards from reviewed`;
  const [result] = JSON.parse(execFileSync("supabase", ["db", "query", "--linked", sql, "-o", "json"],
    { encoding: "utf8" })).rows;
  if (!result) throw Error("Check employer aliases, existing URLs, labels and capacity");
  console.log({ ...result, screened: urls.size, queued: !!action });
  process.exit(0);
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
