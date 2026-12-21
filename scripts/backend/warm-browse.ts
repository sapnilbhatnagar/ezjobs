// Run after establishing a quiet period or recovering from a crash.
// Each page commits independently. An interruption leaves the live path in use.
import { setTimeout as delay } from "node:timers/promises";
import { withBulkSlot } from "../../server/bulk.ts";
import { serviceRpc } from "../../server/serviceRpc.ts";

const pages = Number(process.argv[2] ?? 6);
if (!Number.isInteger(pages) || pages < 1 || pages > 40) throw Error("Choose 1 to 40 pages.");
const summary = await withBulkSlot("expand", async (p_owner) => {
  let scanned = 0, maximumMs = 0;
  for (let at = 0; at < pages; at++) {
    if (at) await delay(350);
    const started = Date.now();
    const next = await serviceRpc<{ bytes: number; scanned?: number; ready: boolean }>(
      "ezjobs_warm_browse", { p_owner }, 1500);
    scanned += next.scanned ?? 0;
    maximumMs = Math.max(maximumMs, Date.now() - started);
    if (next.ready || maximumMs >= 1000 || at + 1 === pages)
      return { ...next, scanned, maximumMs, stopped: maximumMs >= 1000 };
  }
});
console.log(JSON.stringify(summary ?? { stopped: true }));
if (!summary || summary.stopped) process.exitCode = 1;
