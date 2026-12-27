import { withBulkSlot } from "../server/bulk.ts";
import { timingSafeEqual } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import { collectSources } from "../server/sourceWorker.ts";
import { refreshRegister } from "../server/sponsorRegister.ts";
import { sendJobAlerts } from "../server/jobAlerts.ts";
import { probeSponsors } from "../server/boardProbe.ts";
export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
) {
  res.setHeader("Cache-Control", "no-store");
  const expected = `Bearer ${process.env.CRON_SECRET ?? ""}`,
    provided = req.headers.authorization ?? "";
  if (
    req.method !== "GET" ||
    !process.env.CRON_SECRET ||
    Buffer.byteLength(expected) !== Buffer.byteLength(provided) ||
    !timingSafeEqual(Buffer.from(expected), Buffer.from(provided))
  ) {
    res.statusCode = 401;
    res.end("Unauthorised");
    return;
  }
  try {
    // The same scheduler also loads the sponsor register weekly and looks for sponsors' boards.
    const task = new URL(req.url ?? "/", "https://www.ezjobs.company").searchParams.get("task");
    const report = await runTask(task);
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify(report));
  } catch (error) {
    console.warn(JSON.stringify({ event: "scheduled_task_failure", kind: (error as Error).message.slice(0, 80) }));
    res.statusCode = 503;
    res.end(JSON.stringify({ error: "Collection could not start." }));
  }
}

// The HTTP reserve and the daily schedule share the same feed budget.
// Workers Free allows 50 subrequests, including leases, feed reads and writes.
export async function runTask(task: string | null) {
  if (task === "sponsors")
    return await withBulkSlot("expand", () => refreshRegister()) ?? { deferred: true };
  if (task === "probe")
    return await withBulkSlot("expand", () => probeSponsors({ limit: 1 })) ?? { deferred: true };
  if (task === "alerts") return sendJobAlerts();
  return collectSources({ limit: 12, concurrency: 1 });
}
