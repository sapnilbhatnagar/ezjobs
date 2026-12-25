import { trackedCollections } from "../../shared/searchPilot.ts";
import guideJobs from "./guideJobs.json" with { type: "json" };

export const hubs = new Set([...trackedCollections, ...guideJobs]);

// The same public collection paths are used by the publisher and the edge.
// Only the publisher can narrow this set to lists in its current index.
export function snapshotPath(path: string) {
  return /^\/jobs(?:\/[a-z0-9-]{1,80}){0,6}$/.test(path) &&
    (hubs.has(path) || path === "/jobs/japan/tokyo" || /^\/jobs(?:\/[a-z0-9-]+)?$/.test(path) || path.startsWith("/jobs/remote/") ||
      /^\/jobs(?:\/[a-z0-9-]+)?\/role\/[a-z0-9-]+$/.test(path) || path.endsWith("/tech")) &&
    !/\/(?:page|sitemap|statistics|hiring-report|salaries|companies)(?:\/|$)/.test(path);
}

export const lifetime = 12 * 3600;
export function secondsLeft(at: number) {
  const remaining = at + lifetime - Math.floor(Date.now() / 1000);
  return Number.isSafeInteger(at) && remaining > 0 && remaining <= lifetime ? remaining : 0;
}
export type ListFiles = { fetch(input: Request): Promise<Response> };

/** Files only contain public lists. A missing file, stale copy or failed read
 * always gives control back to the live index. Never extend the original TTL. */
export async function snapshot(files: ListFiles, path: string, at: number) {
  if (!secondsLeft(at)) return null;
  try {
    const file = await files.fetch(new Request("https://www.ezjobs.company" + path + ".html", { redirect: "manual" }));
    if (file.status !== 200 || file.headers.has("set-cookie") || !/^text\/html\b/i.test(file.headers.get("content-type") ?? "")) return null;
    const version = file.headers.get("x-ezjobs-version");
    const remaining = secondsLeft(at);
    if (!version || !/^[0-9a-f]{16}$/.test(version) || !remaining || file.headers.get("x-ezjobs-snapshot") !== String(at)) return null;
    return new Response(file.body, { headers: {
      "Content-Type": "text/html; charset=utf-8", "X-Content-Type-Options": "nosniff",
      "X-EzJobs-Version": version, "X-EzJobs-Snapshot": String(at), Vary: "Accept-Encoding",
      "Cache-Control": "public, max-age=0, must-revalidate",
      "Cloudflare-CDN-Cache-Control": "public, max-age=" + remaining,
    } });
  } catch { return null; }
}
