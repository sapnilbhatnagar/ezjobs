import { secondsLeft } from "./listSnapshot.ts";
import { internationalPages, internationalRevision, resultPages, resultRevision } from "../../shared/searchPilot.ts";

// Each file holds independently compressed public HTML. One edge cache read
// covers many different lists, without opening the search index.
export const parts = 384;
export const maxBytes = 340 * 1024 * 1024;
export type Release = { version: string; at: number; pages: number; bytes: number };

export function collection(path: string) {
  return /^\/jobs(?:\/[a-z0-9-]{1,80}){0,6}$/.test(path) &&
    !/\/(?:page|sitemap|statistics|hiring-report|salaries|companies)(?:\/|$)/.test(path);
}

export function bucket(path: string) {
  let h = 0;
  for (let i = 0; i < path.length; i++) h = Math.imul(h ^ path.charCodeAt(i), 16777619);
  return (h >>> 0) % parts;
}

// A list file can predate a renderer deployment by four hours. Refresh only
// the files with revised results and keep one shared cache key per file.
const revised = new Set(resultPages.map(bucket));
const international = new Set([...internationalPages, "/jobs/united-kingdom", "/jobs/germany", "/jobs/india", "/jobs/united-states", "/jobs/canada", "/jobs/greece", "/jobs/israel", "/jobs/romania", "/jobs/singapore", "/jobs", "/jobs/europe", "/jobs/remote"].map(bucket));
// The employer links and internship correction followed the first render
// on the same day. Refresh those files without another submission to Bing.
const revisedKey = resultRevision + "-2";

export function directory(file: Uint8Array, part: number) {
  const end = file.indexOf(10);
  if (end < 2 || end > 65000 || file.length > 1_800_000) throw Error("Invalid file");
  const rows = JSON.parse(new TextDecoder().decode(file.subarray(0, end)));
  if (!Array.isArray(rows)) throw Error("Invalid list directory");
  let offset = end + 1;
  const pages = new Map<string, Uint8Array>();
  for (const [path, size] of rows) {
    if (typeof path !== "string" || !collection(path) || bucket(path) !== part || pages.has(path) ||
        !Number.isSafeInteger(size) || size < 18 || file[offset] !== 31 || file[offset + 1] !== 139)
      throw Error("Invalid list entry");
    pages.set(path, file.subarray(offset, offset + size));
    offset += size;
  }
  if (offset !== file.length) throw Error("Truncated list file");
  return pages;
}

type CacheStore = Pick<Cache, "match" | "put">;
export async function cachedList(path: string, cache: CacheStore, load: (part: number) => Promise<Response>,
                                 keep: (work: Promise<unknown>) => void) {
  if (!collection(path)) return null;
  const part = bucket(path);
  // Separate cache keys from every routable document. No visitor headers or query parameters.
  const key = `https://www.ezjobs.company/.ezjobs-list-cache/${international.has(part) ? internationalRevision + "-2" : revised.has(part) ? revisedKey : "v1"}/${part}`;
  try {
    const cached = await cache.match(key).catch(() => undefined);
    const res = cached ?? await load(part);
    if (res.status !== 200) return null;
    const version = res.headers.get("x-ezjobs-version"), at = Number(res.headers.get("x-ezjobs-snapshot"));
    if (!version || !/^[a-f0-9]{16}$/.test(version) || !secondsLeft(at)) return null;
    const file = await res.arrayBuffer(), selected = directory(new Uint8Array(file), part).get(path);
    if (!cached) keep(cache.put(key, new Response(file, { headers: res.headers })).catch(() => {}));
    const remaining = secondsLeft(at);
    if (!selected || !remaining) return null;
    const stream = new Blob([selected.slice()]).stream().pipeThrough(new DecompressionStream("gzip"));
    const body = await new Response(stream).arrayBuffer();
    return new Response(body, { headers: {
      "Content-Type": "text/html; charset=utf-8", "X-Content-Type-Options": "nosniff",
      "X-EzJobs-Version": version, "X-EzJobs-Snapshot": String(at), "X-EzJobs-Delivery": "static",
      "Cache-Control": "public, max-age=0, must-revalidate", Vary: "Accept-Encoding",
      "Cloudflare-CDN-Cache-Control": "public, max-age=" + Math.min(remaining, 4 * 3600),
    } });
  } catch { return null; }
}
