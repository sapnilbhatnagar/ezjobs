import type { IncomingMessage, ServerResponse } from "node:http";
import { json } from "../server/http.ts";
import { getLogo, logoCache } from "../server/logo.ts";

/** GET /api/logo?domain=monzo.com (or ?board=<job board URL>): the company's icon, cached at the edge for a week. */
export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== "GET") {
    json(res, 405, { error: "Use GET." });
    return;
  }
  const query = new URL(req.url ?? "", "http://localhost").searchParams;
  const logo = await getLogo(query);
  if (logo === null) {
    json(res, 400, { error: "Give a company domain or supported board." });
    return;
  }
  if (logo) {
    res.statusCode = 200;
    res.setHeader("Content-Type", logo.type);
    res.setHeader("Cache-Control", logoCache);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.end(logo.bytes);
    return;
  }
  res.statusCode = 404;
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "public, max-age=86400, s-maxage=86400");
  res.end(JSON.stringify({ error: "No logo found." }));
}
