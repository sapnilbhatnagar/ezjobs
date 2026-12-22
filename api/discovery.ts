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

function transient(error: unknown) {
  return error instanceof Error && (error.message === "fetch failed" ||
    /_(?:57014|5[0-9]{2}|PGRST003)$/.test(error.message));
}

// Retry a fast transient failure once. A timed-out request may still be
// running upstream. Repeating it doubles pressure during a database outage.
async function read<T>(
  name: string,
  args: Record<string, string | null>,
  timeout: number,
) {
  const started = Date.now();
  try {
    return await serviceRpc<T>(name, args, timeout);
  } catch (error) {
    if (Date.now() - started >= 2000 || !transient(error)) throw error;
    await new Promise((resolve) => setTimeout(resolve, 150));
    return serviceRpc<T>(name, args, timeout);
  }
}

// Keep aligned with migration 072. Avoid serializing the same field names
// thousands of times on every cold Directory read.
type DirectoryRow = [
  id: string, title: string, company_id: string, name: string, team: string,
  workplace: string, published_at: string, posted_precision: string,
  location_scope: string, salary_min: number | null, salary_max: number | null,
  currency: string | null, substantive: boolean, cities: string[],
  listing_country?: string, location_label?: string,
];

function unpack(row: DirectoryRow): Entry {
  if ((row.length !== 14 && row.length !== 16) || !Array.isArray(row[13])) throw Error("Invalid Directory row");
  const [id, title, company_id, name, team, workplace, published_at, posted_precision,
    location_scope, salary_min, salary_max, currency, substantive, cities, listing_country, location_label] = row;
  return { id, title, company_id, name, team, workplace, published_at, posted_precision,
    location_scope, salary_min, salary_max, currency, substantive, cities, ...(listing_country ? { listing_country, location_label } : {}) };
}

// Migration 059 pages by the exact database timestamp and id. Never round
// the boundary to JS milliseconds or publish a truncated snapshot.
export async function directoryRows(at = new Date()) {
  const rows: Entry[] = [];
  const p_asof = at.toISOString();
  let cursor: Entry | undefined;
  for (;;) {
    const data = await read<DirectoryRow[]>("ezjobs_directory_rows", {
      p_asof, p_before: cursor?.published_at ?? null, p_after: cursor?.id ?? null
    }, 8000);
    const batch = data.map(unpack);
    if (batch.length && cursor?.id === batch.at(-1)?.id) throw Error("Repeated directory cursor");
    rows.push(...batch);
    if (rows.length > 60000) throw Error("Directory exceeds snapshot budget");
    if (batch.length < 12000) return rows;
    cursor = batch.at(-1);
  }
}

type SnapshotPart = { version: string; parts: number; cities: City[] | null; rows: DirectoryRow[] };

// The manifest and first page travel together. A stale version or a lost
// unlogged cache falls back to the existing cursor path, never a partial list.
async function published(at: Date) {
  const rows: Entry[] = [];
  let first: SnapshotPart | undefined;
  for (let part = 0; part < 5; part++) {
    const page: SnapshotPart | null = await serviceRpc<SnapshotPart | null>(
      "ezjobs_directory_snapshot", { p_version: first?.version ?? null, p_part: part }, 3000,
    );
    if (!page) return null;
    first ??= page;
    if (!first.cities?.length || !first.version || page.version !== first.version ||
        page.parts !== first.parts || !page.rows.length || page.rows.length > 12000 ||
        (part + 1 < first.parts && page.rows.length !== 12000)) return null;
    rows.push(...page.rows.map(unpack));
    if (part + 1 === first.parts) {
      const result = directory(rows, first.cities, at);
      return result.roles.size ? result : null;
    }
  }
  return null;
}
async function snapshot() {
  const at = new Date();
  const cached = await published(at).catch((error) => {
    if (transient(error) || (error instanceof Error && error.name === "TimeoutError")) return null;
    throw error;
  });
  if (cached) return cached;
  const [rows, cities] = await Promise.all([
    directoryRows(at),
    read<City[]>("ezjobs_directory_cities", {}, 8000),
  ]);
  if (!rows.length || !cities.length) throw Error("No catalogue");
  return directory(rows, cities, at);
}
let pending: ReturnType<typeof snapshot> | undefined;
let lastGood: ReturnType<typeof directory> | undefined;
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
  const started = Date.now();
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
      const d = directory(data.rows, data.cities, new Date(), id);
      const job = d.roles.get(id);
      if (!job) return missing();
      const html = detail(d, job, data.role);
      if (!html) return missing();
      // As long as the job index keeps its own role pages. A copy that outlives a short database
      // stall also keeps readers and crawlers on a real page.
      res.setHeader(
        "Cache-Control",
        "public, max-age=0, s-maxage=3600, stale-while-revalidate=3600, stale-if-error=21600",
      );
      res.end(req.method === "HEAD" ? undefined : html);
      return;
    }
    // An edge MISS can still reuse a warm function snapshot. Give the
    // browser enough information to distinguish these from a new read.
    const previous = lastGood;
    let delivery = "warm";
    if (!pending || Date.now() >= until) {
      delivery = "cold";
      // Ten minutes keeps CPU flat as the catalogue grows. The 21-day limit has day precision.
      until = Date.now() + 600000;
      pending = snapshot().then(d => {
        lastGood = d;
        return d;
      }).catch((e) => {
        const now = new Date();
        if (lastGood && now.getTime() - lastGood.at.getTime() < 1200000 &&
            (transient(e) || (e instanceof Error && e.name === "TimeoutError"))) {
          // Recheck the 21-day cutoff and back off briefly during an outage.
          until = Math.min(now.getTime() + 15000, lastGood.at.getTime() + 1200000);
          console.warn(JSON.stringify({ event: "directory_fallback" }));
          const fallback = directory([...lastGood.roles.values()], [...lastGood.places.values()], now);
          if (fallback.roles.size) return fallback;
        }
        pending = undefined;
        lastGood = undefined;
        throw e;
      });
    }
    const d = await pending;
    if (d !== lastGood) delivery = "fallback";
    else if (delivery === "warm" && previous !== d) delivery = "shared";
    res.setHeader("X-EzJobs-Snapshot", delivery);
    res.setHeader("Server-Timing", "snapshot;dur=" + (Date.now() - started));
    let html: string | null;
    const shard = path.match(/^\/jobs\/sitemap\/(0|[1-9]\d{0,4})$/);
    if (path === "/jobs-sitemap.xml" || shard) {
      html = sitemap(d, shard ? Number(shard[1]) : undefined);
      if (html) res.setHeader("Content-Type", "application/xml; charset=utf-8");
    } else html = collection(d, path);
    if (!html && d !== lastGood) throw Error("Unconfirmed directory path");
    if (!html) return missing();
    res.setHeader(
      "Cache-Control",
      d === lastGood ? "public, max-age=0, s-maxage=300, stale-while-revalidate=60" : "no-store",
    );
    res.end(req.method === "HEAD" ? undefined : html);
  } catch (error) {
    const code = error instanceof Error && error.name === "TimeoutError"
      ? "timeout"
      : error instanceof Error && /^source_rpc_ezjobs_\w+_[A-Z0-9]{3,12}$/.test(error.message)
        ? error.message : "unavailable";
    console.warn(JSON.stringify({ event: "directory_failure", code, elapsed_ms: Date.now() - started,
      surface: path.startsWith("/job/") ? "detail" : path.includes("sitemap") ? "sitemap" : "collection" }));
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
