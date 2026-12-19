// Read-only shortlist. These are evidence counts, never advertised job totals.
import { readFileSync } from "node:fs";
import {
  latestEvidence,
  overlappingBoards,
  currentPosting,
} from "./bulkFeeds.ts";
const [log, ...approved] = process.argv.slice(2);
if (!log)
  throw Error(
    "Provide a JSONL checkpoint and optional previous approval files",
  );
const rows = latestEvidence(readFileSync(log, "utf8"));
const overlaps = overlappingBoards(rows.values());
const skip = new Set(
  approved.flatMap((file) =>
    JSON.parse(readFileSync(file, "utf8")).map(
      (a: { board: string }) => a.board,
    ),
  ),
);
const now = Date.now();
let failed = 0,
  raw = 0;
const shortlist = [];
for (const e of rows.values()) {
  if (e.failed) {
    failed++;
    continue;
  }
  raw += e.raw;
  if (skip.has(e.board) || e.checked > now || now - e.checked >= 86400000)
    continue;
  const roles = e.fresh.filter((j) => currentPosting(j.date, now));
  if (!roles.length) continue;
  const overlap = !e.company && overlaps.get(e.board);
  shortlist.push({
    board: e.board,
    employer: e.name ?? "New",
    candidates: new Set(roles.map((j) => j.id)).size,
    cities: [...new Set(roles.flatMap((j) => j.places))].join(", "),
    review: overlap
      ? "Held for overlap with " + overlap
      : e.conflicts
        ? "Check duplicates"
        : "Verify employer and roles",
  });
}
console.log({
  boards: rows.size,
  failed,
  raw,
  remainingWithMatches: shortlist.length,
});
for (const entry of shortlist.sort((a, b) => b.candidates - a.candidates))
  console.log(JSON.stringify(entry));
