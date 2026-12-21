// Only accepted, current SmartRecruiters roles. Pass reviewed source IDs,
// UK employers first. The query prioritises UK postings within each group.
import { visitorsFirst } from "./visitors-first.ts";
import { setTimeout as delay } from "node:timers/promises";
import { hydrateRoleDetail } from "../../server/roleDetail.ts";
import { serviceRpc } from "../../server/serviceRpc.ts";

const at = process.argv.indexOf("--minutes"), minutes = at < 0 ? 10 : Number(process.argv[at + 1]);
if (!(minutes > 0 && minutes <= 60)) throw Error("Choose up to 60 minutes.");
const deadline = Date.now() + minutes * 60000;
const sources = [...new Set(process.argv.slice(2).filter((a) => a.startsWith("smartrecruiters:")))];
if (!sources.length) throw Error("Name the boards to fill, for example smartrecruiters:Wise");
let filled = 0, stopped = false, attempted = 0;

try {
  for (let start = 0; start < sources.length && !stopped; start += 12) {
    const group = sources.slice(start, start + 12);
    const skipped: string[] = [];
    while (Date.now() < deadline && !stopped && skipped.length <= 496) {
      const count = await visitorsFirst(async () => {
        const pending = await serviceRpc<Record<string, unknown>[]>("ezjobs_detail_batch",
          { p_sources: group, p_skipped: skipped }, 1500);
        const details = [];
        for (const role of pending) {
          if (Date.now() >= deadline || stopped) break;
          attempted++;
          skipped.push(String(role.id));
          const item = await hydrateRoleDetail(role, { onRateLimit: () => { stopped = true; } });
          if (typeof item?.description === "string" && item.description.trim().length >= 200)
            details.push(item);
          if (!stopped) await delay(1500);
        }
        if (!stopped && details.length)
          filled += await serviceRpc<number>("ezjobs_attach_descriptions", { p_rows: details }, 1500);
        return pending.length;
      });
      if (count < 4 || stopped || Date.now() >= deadline) break;
      await delay(5000);
    }
  }
} catch (error) {
  stopped = true;
  process.exitCode = 1;
  console.error((error as Error).message);
}
console.log(JSON.stringify({ attempted, filled, stopped }));
