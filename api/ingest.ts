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
    const report =
      task === "sponsors"
        ? await withBulkSlot("expand", () => refreshRegister()) ?? { deferred: true }
        : task === "probe"
          ? await withBulkSlot("expand", () => probeSponsors()) ?? { deferred: true }
          : task === "alerts"
          ? await sendJobAlerts()
          : // A missed Edge tick takes one five-minute slot. A full rollback uses ten minutes.
            await collectSources({ limit: task === "reserve" ? 24 : 48, concurrency: 1 });
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify(report));
  } catch (error) {
    console.warn(JSON.stringify({ event: "scheduled_task_failure", kind: (error as Error).message.slice(0, 80) }));
    res.statusCode = 503;
    res.end(JSON.stringify({ error: "Collection could not start." }));
  }
}
