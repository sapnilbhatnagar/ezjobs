// Read the adverts that SmartRecruiters lists leave out, for roles already accepted.
//   npm run ingest reads the lists. Then: node --env-file=.env.local scripts/backend/fill-descriptions.ts [--minutes 10]
// Uses the same checks as the Edge collector, which fills two adverts a pass on its own.
import { visitorsFirst } from "./visitors-first.ts";
import { setTimeout as delay } from "node:timers/promises";
import { hydrateRoleDetail } from "../../server/roleDetail.ts";
import { serviceRpc } from "../../server/serviceRpc.ts";

const at = process.argv.indexOf("--minutes"), minutes = at < 0 ? 10 : Number(process.argv[at + 1]);
if (!(minutes > 0 && minutes <= 60)) throw Error("Choose 1 to 60 minutes.");
const deadline = Date.now() + minutes * 60000;
const sources = process.argv.slice(2).filter((a) => a.startsWith("smartrecruiters:"));
if (!sources.length) throw Error("Name the boards to fill, for example smartrecruiters:Wise");
let filled = 0, stop = false, misses = 0, checked = 0;
let groups = Array.from({ length: Math.ceil(sources.length / 4) }, (_, i) => sources.slice(i * 4, i * 4 + 4));
while (groups.length && !stop && Date.now() < deadline) {
  const again: string[][] = [];
  // Each group offers two roles. Five groups make one write, which is the most the database accepts.
  for (let at = 0; at < groups.length && !stop && Date.now() < deadline; at += 5) {
    const batch = groups.slice(at, at + 5);
    if (Date.now() - checked > 30_000) {
      if (!(await visitorsFirst())) { stop = true; break; }
      checked = Date.now();
    }
    // A slow database call is retried on the next round. Five in a row means it needs a rest.
    try {
      const pending = await Promise.all(batch.map((group) =>
        serviceRpc<Record<string, unknown>[]>("ezjobs_pending_descriptions", { p_sources: group }, 8000)));
      const queue = pending.flat(), details: Record<string, unknown>[] = [];
      await Promise.all([0, 1].map(async () => {
        for (let role = queue.shift(); role && !stop; role = queue.shift()) {
          const result = await hydrateRoleDetail(role, { onRateLimit: () => { stop = true; } });
          if (typeof result?.description === "string" && result.description.length >= 200) details.push(result);
          await delay(200);
        }
      }));
      if (details.length) filled += await serviceRpc<number>("ezjobs_attach_descriptions", { p_rows: details }, 8000);
      // A group whose adverts are all too short to store has nothing more to give.
      const useful = new Set(details.map((role) => "smartrecruiters:" + role.source_board));
      again.push(...batch.filter((group) => group.some((source) => useful.has(source))));
      misses = 0;
    } catch {
      again.push(...batch);
      if (++misses >= 5) stop = true;
      await delay(2000 * misses);
    }
  }
  groups = again;
}
console.log(JSON.stringify({ filled, groupsLeft: groups.length, stopped: stop }));
