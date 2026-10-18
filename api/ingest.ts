import { timingSafeEqual } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import { collectSources } from "../server/sourceWorker.ts";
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
    const report = await collectSources();
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify(report));
  } catch {
    res.statusCode = 503;
    res.end(JSON.stringify({ error: "Collection could not start." }));
  }
}
