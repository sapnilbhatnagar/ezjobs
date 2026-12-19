import { timingSafeEqual } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import { collectSources } from "../server/sourceWorker.ts";
import { refreshRegister } from "../server/sponsorRegister.ts";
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
        ? await refreshRegister()
        : task === "probe"
          ? await probeSponsors()
          : // Every 10 minutes (pg_cron): up to 48 due boards, four at a time. Most answer "unchanged"
            // to a conditional request, so a run spends little CPU (Vercel free tier, 20 November 2026).
            await collectSources({ limit: 48, concurrency: 4 });
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify(report));
  } catch {
    res.statusCode = 503;
    res.end(JSON.stringify({ error: "Collection could not start." }));
  }
}
