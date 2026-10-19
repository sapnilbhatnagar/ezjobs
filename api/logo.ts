import type { IncomingMessage, ServerResponse } from "node:http";
import { json } from "../server/http.ts";
import { LOGO_MAX_BYTES, logoDomain, logoSources, parseBoard, resolveBoard } from "../server/logo.ts";

function imageType(b: Buffer): string | null {
  if (b.length < 12) return null;
  if (b[0] === 0x89 && b.toString("latin1", 1, 4) === "PNG") return "image/png";
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.toString("latin1", 0, 3) === "GIF") return "image/gif";
  if (b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP") return "image/webp";
  if (b[0] === 0 && b[1] === 0 && b[2] === 1 && b[3] === 0) return "image/x-icon";
  return null;
}
/** GET /api/logo?domain=monzo.com (or ?board=<job board URL>): the company's icon, cached at the edge for a week. */
export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== "GET") {
    json(res, 405, { error: "Use GET." });
    return;
  }
  const query = new URL(req.url ?? "", "http://localhost").searchParams;
  let sources: string[];
  const boardParam = query.get("board");
  if (boardParam !== null) {
    // GET /api/logo?board=https://jobs.ashbyhq.com/acme: a company whose website is its job board.
    const board = boardParam.length <= 300 ? parseBoard(boardParam) : null;
    if (!board) {
      json(res, 400, { error: "Give a supported job board address." });
      return;
    }
    const found = await resolveBoard(board);
    sources = found.image ? [found.image] : found.domain ? logoSources(found.domain) : [];
  } else {
    const domain = logoDomain(query.get("domain") ?? "");
    if (!domain || query.get("domain")!.length > 253) {
      json(res, 400, { error: "Give a company website domain." });
      return;
    }
    sources = logoSources(domain);
  }
  for (const source of sources) {
    try {
      const upstream = await fetch(source, { signal: AbortSignal.timeout(4000), redirect: "follow" });
      if (!upstream.ok) continue;
      const bytes = Buffer.from(await upstream.arrayBuffer());
      // The bytes decide the type: some image hosts label logos as binary, and SVG or HTML is never served.
      const type = imageType(bytes);
      if (!type || bytes.length > LOGO_MAX_BYTES) continue;
      res.statusCode = 200;
      res.setHeader("Content-Type", type);
      res.setHeader("Cache-Control", "public, max-age=86400, s-maxage=604800, stale-while-revalidate=2592000");
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.end(bytes);
      return;
    } catch {
      /* Try the next source. */
    }
  }
  res.statusCode = 404;
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "public, max-age=86400, s-maxage=86400");
  res.end(JSON.stringify({ error: "No logo found." }));
}
