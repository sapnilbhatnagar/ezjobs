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
let filled = 0, stop = false, misses = 0;
let groups = Array.from({ length: Math.ceil(sources.length / 4) }, (_, i) => sources.slice(i * 4, i * 4 + 4));
while (groups.length && !stop && Date.now() < deadline) {
  const again: string[][] = [];
  for (const group of groups) {
    if (stop || Date.now() >= deadline) break;
    if (!(await visitorsFirst())) { stop = true; break; }
    // A slow database call is retried on the next round. Five in a row means it needs a rest.
    try {
      const pending = await serviceRpc<Record<string, unknown>[]>("ezjobs_pending_descriptions", { p_sources: group }, 8000);
      const details = [];
      for (const role of pending) {
        const result = await hydrateRoleDetail(role, { onRateLimit: () => { stop = true; } });
        if (typeof result?.description === "string" && result.description.length >= 200) details.push(result);
        await delay(200);
      }
      const n = details.length ? await serviceRpc<number>("ezjobs_attach_descriptions", { p_rows: details }, 8000) : 0;
      filled += n;
      // A group that yields nothing holds only adverts too short to store.
      if (n) again.push(group);
      misses = 0;
    } catch {
      again.push(group);
      if (++misses >= 5) stop = true;
      await delay(2000 * misses);
    }
  }
  groups = again;
}
console.log(JSON.stringify({ filled, groupsLeft: groups.length, stopped: stop }));
