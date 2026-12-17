import type { IncomingMessage, ServerResponse } from "node:http";
import { serviceRpc } from "../server/serviceRpc.ts";
import {
  directory,
  directoryNotice,
  collection,
  detail,
  sitemap,
  type City,
  type Entry,
} from "../server/discovery.ts";
import type { CatalogueRole } from "../src/lib/catalogueTypes.ts";

// Only public, idempotent reads. Keep two attempts inside the 20s function limit.
// In particular a cold database can cancel a query at its 6s statement limit.
async function read<T>(
  name: string,
  args: Record<string, string>,
  timeout: number,
) {
  try {
    return await serviceRpc<T>(name, args, timeout);
  } catch (error) {
    const transient =
      error instanceof Error &&
      (error.name === "TimeoutError" ||
        error.message === "fetch failed" ||
        /_(?:57014|5[0-9]{2}|PGRST003)$/.test(error.message));
    if (!transient) throw error;
    await new Promise((resolve) => setTimeout(resolve, 150));
    return serviceRpc<T>(name, args, timeout);
  }
}

async function snapshot() {
  const [rows, cities] = await Promise.all([
    read<Entry[]>("ezjobs_public_directory", {}, 8000),
    read<City[]>("ezjobs_geographies", {}, 8000),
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
  const valid =
    /^\/(?:jobs(?:\/[a-z0-9-]{1,80}){0,5}|job\/[a-z0-9-]{1,180}|jobs-sitemap\.xml)$/.test(
      path,
    );
  const missing = () => {
    res.statusCode = 404;
    res.setHeader("X-Robots-Tag", "noindex");
    res.end(
      req.method === "HEAD"
        ? undefined
        : directoryNotice(valid ? path : "/jobs", false),
    );
  };
  if (!valid) return missing();
  try {
    // A direct link must not wait for the entire worldwide directory.
    if (path.startsWith("/job/")) {
      const id = path.slice(5);
      const data = await read<{
        role: CatalogueRole;
        rows: Entry[];
        cities: City[];
      } | null>("ezjobs_job_page", { p_id: id }, 6000);
      if (!data?.role) return missing();
      const d = directory(data.rows, data.cities);
      const job = d.roles.get(id);
      if (!job) return missing();
      const html = detail(d, job, data.role);
      if (!html) return missing();
      res.setHeader(
        "Cache-Control",
        "public, max-age=0, s-maxage=180, stale-while-revalidate=30",
      );
      res.end(req.method === "HEAD" ? undefined : html);
      return;
    }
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
    res.setHeader("Cache-Control", "no-store");
    res.end(
      req.method === "HEAD"
        ? undefined
        : path === "/jobs-sitemap.xml"
          ? "Job catalogue temporarily unavailable."
          : directoryNotice(path, true),
    );
  }
}
