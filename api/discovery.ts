import type { IncomingMessage, ServerResponse } from "node:http";
import { serviceRpc } from "../server/serviceRpc.ts";
import {
  directory,
  collection,
  detail,
  sitemap,
  type City,
  type Entry,
} from "../server/discovery.ts";
import type { CatalogueRole } from "../src/lib/catalogueTypes.ts";

async function snapshot() {
  const [rows, cities] = await Promise.all([
    serviceRpc<Entry[]>("ezjobs_public_directory", {}, 9000),
    serviceRpc<City[]>("ezjobs_geographies", {}, 9000),
  ]);
  if (!rows.length || !cities.length) throw Error("No catalogue");
  return directory(rows, cities);
}
let pending: ReturnType<typeof snapshot> | undefined;
let until = 0;
export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
) {
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (!["GET", "HEAD"].includes(req.method ?? "")) {
    res.statusCode = 405;
    res.end();
    return;
  }
  const params = new URL(req.url ?? "/", "https://www.ezjobs.company")
    .searchParams;
  const path = params.get("page") || "";
  const missing = () => {
    res.statusCode = 404;
    res.setHeader("X-Robots-Tag", "noindex");
    res.end(
      '<title>Unavailable | EzJobs</title><p>This listing is unavailable. <a href="/jobs">Browse current roles</a></p>',
    );
  };
  if (
    !/^\/(?:jobs(?:\/[a-z0-9-]{1,80}){0,5}|job\/[a-z0-9-]{1,180}|jobs-sitemap\.xml)$/.test(
      path,
    )
  )
    return missing();
  try {
    if (!pending || Date.now() > until) {
      until = Date.now() + 120000;
      pending = snapshot().catch((e) => {
        pending = undefined;
        throw e;
      });
    }
    const d = await pending;
    let html: string | null;
    if (path === "/jobs-sitemap.xml") {
      res.setHeader("Content-Type", "application/xml; charset=utf-8");
      html = sitemap(d);
    } else if (path.startsWith("/job/")) {
      const j = d.roles.get(path.slice(5));
      if (!j) return missing();
      html = detail(
        d,
        j,
        await serviceRpc<CatalogueRole>("ezjobs_job", { p_id: j.id }, 5000),
      );
    } else html = collection(d, path);
    if (!html) return missing();
    res.setHeader(
      "Cache-Control",
      "public, max-age=0, s-maxage=300, stale-while-revalidate=60",
    );
    res.end(req.method === "HEAD" ? undefined : html);
  } catch {
    res.statusCode = 503;
    res.setHeader("Retry-After", "60");
    res.end("Job catalogue temporarily unavailable.");
  }
}
