// Read-only trial. No project secrets, Supabase client or production writes.
// Emit summaries only, with stable URL fingerprints for cross-host comparison.
import { createHash } from "node:crypto";
import { completeBoard, fetchBoard, validBoardSlug } from "../../server/atsAdapters.ts";
import { heldBoard } from "./bulkFeeds.ts";
import { LISTED_DAYS } from "../../server/sourceWorker.ts";
import { professionalRole } from "../../shared/jobScope.ts";

const leads = [...new Set(process.argv.slice(2))];
if (!leads.length || leads.length > 50) throw Error("Supply 1 to 50 reviewed board IDs");
const boards = leads.map(lead => {
  const [provider, slug, ...extra] = lead.split(":");
  if ((provider !== "greenhouse" && provider !== "ashby" && provider !== "lever") ||
      !slug || extra.length || !validBoardSlug(provider, slug) || heldBoard(provider, slug))
    throw Error("Unsupported board ID");
  return { provider, slug, lead } as const;
});
const started = Date.now();
const paused = new Set<string>();
const queue = boards.values();
async function collect() {
  for (const { provider, slug, lead } of queue) {
    const at = Date.now();
    const read = (etag?: string) => fetchBoard(provider, slug, AbortSignal.timeout(20000),
      etag, () => paused.add(provider)).catch(() => null);
    const jobs = paused.has(provider) ? null : await read();
    if (!jobs || !completeBoard(jobs)) {
      console.log(JSON.stringify({ lead, status: paused.has(provider) ? "rate-limited" : "incomplete" }));
      process.exitCode = 1;
      continue;
    }
    const urls = new Set<string>(), candidates = new Set<string>();
    for (const job of jobs) {
      if (!job.url?.startsWith("https://")) continue;
      urls.add(job.url);
      const age = started - Date.parse(job.postedAt ?? "");
      if (age >= 0 && age <= LISTED_DAYS * 86400000 && job.postedPrecision !== "unknown" &&
          job.title.trim() && professionalRole(job.title)) candidates.add(job.url);
    }
    const refresh = jobs.etag && !paused.has(provider) ? await read(jobs.etag) : undefined;
    const check = refresh === undefined ? "skipped" : refresh?.notModified ? "unchanged" :
      refresh && completeBoard(refresh) ? "full" : "failed";
    if (check === "failed") process.exitCode = 1;
    console.log(JSON.stringify({
      lead, status: "complete", raw: jobs.length, urls: urls.size, reviewOnly21: candidates.size,
      fingerprint: createHash("sha256").update([...urls].sort().join("\n")).digest("hex").slice(0, 12),
      check, ms: Date.now() - at,
    }));
  }
}
await Promise.all([collect(), collect()]);
console.error(JSON.stringify({ started, elapsedMs: Date.now() - started, peakKiB: process.resourceUsage().maxRSS }));
