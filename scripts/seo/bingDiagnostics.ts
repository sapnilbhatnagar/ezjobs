import { guidePaths } from "../../shared/analytics.ts";
import { bingReport } from "../../shared/bing.ts";
import { site } from "../../shared/marketing.ts";

type Row = Record<string, unknown>;
const count = (n: unknown) => typeof n === "number" && Number.isSafeInteger(n) && n >= 0 ? n : null;

export function bingDate(value: unknown) {
  const ms = typeof value === "string" && /^\/Date\((\d{1,15})(?:[+-]\d{4})?\)\/$/.exec(value)?.[1];
  if (!ms) return null;
  const date = new Date(Number(ms));
  return Number.isFinite(date.getTime()) ? date.toISOString().slice(0, 10) : null;
}

/** Only exact canonical matches count. A missing page row is not a measured zero. */
export function trialPage(path: string, revision: string | null, info: Row, stats: Row[]) {
  const lastCrawl = bingDate(info.LastCrawledDate);
  const afterRevisionDay = lastCrawl && revision ? lastCrawl > revision : null;
  const traffic = stats.flatMap(row => {
    const day = bingDate(row.Date);
    if (row.Query !== site + path || !day) return [];
    return [{ day, impressions: count(row.Impressions), clicks: count(row.Clicks) }];
  });
  return { path, revision, lastCrawl, afterRevisionDay, traffic: traffic.length ? traffic : null };
}

const publicPages = new Set([
  "/", "/about", "/auto-apply", "/map", "/mcp", "/pricing", "/privacy", "/guides", ...guidePaths,
  "/robots.txt", "/llms.txt", "/sitemap.xml", "/jobs-sitemap.xml",
]);
const host = new URL(site).hostname;

// Only return the public part of a first-party address. A filtered homepage
// must not get counted as a problem with the canonical homepage.
function publicPath(value: unknown, secret: string) {
  if (typeof value !== "string" || !/^https?:\/\//i.test(value) || !URL.canParse(value)) return null;
  const url = new URL(value), path = url.pathname;
  if ((url.hostname !== host && url.hostname !== host.replace(/^www\./, "")) || url.port || url.username ||
      url.password || (secret && path.includes(secret)) || (path === "/" && (url.search || url.hash))) return null;
  if (publicPages.has(path) || /^\/jobs(?:\/[a-z0-9-]{1,80}){0,8}$/.test(path) ||
      /^\/job\/[a-z0-9-]{1,180}$/.test(path) || /^\/jobs-sitemap-\d{1,5}\.xml$/.test(path) ||
      /^\/(?:assets|guide-assets)\/[a-zA-Z0-9_-]{1,120}\.(?:js|css|webp|png|jpg|svg)$/.test(path)) return path;
  return null;
}

function issueStatus(row: Row) {
  for (const field of [row.HttpStatus, row.HttpStatusCode, row.HttpCode, row.StatusCode, row.Code]) {
    if ((typeof field === "number" || typeof field === "string") && /^[1-5]\d\d$/.test(String(field))) return Number(field);
  }
  return null;
}

function category(row: Row, status: number | null) {
  // UrlWithCrawlIssues.CrawlIssues flags can describe a failure even with
  // HttpCode 0 or 200. Preserve combined categories on the same source row.
  if (typeof row.Issues === "number" && Number.isSafeInteger(row.Issues) && row.Issues > 0 && row.Issues <= 511) {
    const flags = row.Issues;
    const names = [[1, "http301"], [2, "http302"], [4, "http4xx"], [8, "http5xx"], [16 | 64, "robots"],
      [32, "malware"], [128, "dns"], [256, "timeout"]] as const;
    return names.filter(([mask]) => flags & mask).map(([, name]) => name).join("+");
  }
  const label = row.IssueType ?? row.CrawlIssueType ?? row.Type;
  if (typeof label === "string" && /robots/i.test(label)) return "robots";
  if (status) return "http" + Math.floor(status / 100) + "xx";
  if (typeof label === "string" && /timeout/i.test(label)) return "timeout";
  if (typeof label === "string" && /dns/i.test(label)) return "dns";
  return "other";
}

export function bingDiagnostics(feeds: Row[], crawls: Row[], issues: Row[], quota: Row | null, secret = "", traffic: Row[] = []) {
  const { change, impressions, clicks } = bingReport([
    ...crawls.map(row => ({ date: bingDate(row.Date) ?? "", held: count(row.InIndex) ?? undefined })),
    ...traffic.map(row => ({ date: bingDate(row.Date) ?? "", shown: count(row.Impressions) ?? undefined, clicks: count(row.Clicks) ?? undefined })),
  ]);
  const history = crawls.flatMap(row => {
    const day = bingDate(row.Date);
    return day ? [{
      day, indexed: count(row.InIndex), crawled: count(row.CrawledPages), crawlErrors: count(row.CrawlErrors),
      robots: count(row.BlockedByRobotsTxt), http4xx: count(row.Code4xx), http5xx: count(row.Code5xx),
    }] : [];
  }).sort((a, b) => a.day.localeCompare(b.day)).slice(-7);
  const paths = new Set<string>(), categories: Record<string, number> = {};
  const examples = new Map<string, { path: string; category: string; status: number | null; day: string | null }>();
  let withheld = 0;
  for (const row of issues) {
    const status = issueStatus(row), kind = category(row, status);
    categories[kind] = (categories[kind] ?? 0) + 1;
    const path = publicPath(row.Url ?? row.URL, secret);
    if (!path) { withheld++; continue; }
    paths.add(path);
    const key = path + ":" + kind + ":" + status;
    const day = bingDate(row.Date ?? row.LastCrawledDate);
    if (!examples.has(key) || (day ?? "") > (examples.get(key)?.day ?? ""))
      examples.set(key, { path, category: kind, status, day });
  }
  return {
    feeds: feeds.filter(f => f.Url === site + "/sitemap.xml" || f.Url === site + "/jobs-sitemap.xml").map(f => ({
      url: f.Url, status: ["Success", "Pending", "Failed", "Error", "Warning"].find(s => s === f.Status) ?? "Unknown",
      submitted: bingDate(f.Submitted), fetched: bingDate(f.LastCrawled), entries: count(f.UrlCount),
    })),
    quotaRemaining: { daily: count(quota?.DailyQuota), monthly: count(quota?.MonthlyQuota) },
    latest: history.at(-1) ?? null, history,
    indexChange: change, impressions, clicks,
    note: "Bing reports crawl errors, robots exclusions and HTTP counts separately. They can overlap. The issue list may be empty even when crawl errors are reported.",
    urlIssues: issues.length,
    issueRowsByCategory: categories,
    distinctPublicPaths: paths.size,
    withheldRows: withheld,
    publicIssues: [...examples.values()].sort((a, b) => (b.day ?? "").localeCompare(a.day ?? "")).slice(0, 30),
    omittedExamples: Math.max(0, examples.size - 30),
  };
}

// A separate read of the edge logs. Cloudflare observes requests, whereas
// robots exclusions can happen before a crawler requests a URL at all.
export async function bingEdge(token: string, at = Date.now(), send = fetch) {
  const from = new Date(at - 5 * 86400000).toISOString().slice(0, 10) + "T00:00:00Z";
  const to = new Date(at).toISOString(), limit = 300;
  const ask = async (path: string, query?: string) => {
    const response = await send("https://api.cloudflare.com/client/v4" + path, {
      headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
      redirect: "error", signal: AbortSignal.timeout(12000),
      ...(query ? { method: "POST", body: JSON.stringify({ query }) } : {}),
    });
    if (!response.ok) throw Error();
    const body = await response.json();
    if (body.errors?.length || body.success === false) throw Error();
    return body;
  };
  try {
    const zone = (await ask("/zones?name=ezjobs.company")).result?.[0]?.id;
    if (typeof zone !== "string" || !/^[a-f0-9]{32}$/.test(zone)) throw Error();
    const result = await ask("/graphql", `{viewer{zones(filter:{zoneTag:"${zone}"}){
      bad:httpRequestsAdaptiveGroups(limit:${limit},filter:{
        datetime_geq:"${from}",datetime_leq:"${to}",clientRequestHTTPHost:"${host}",
        verifiedBotCategory_neq:"",edgeResponseStatus_geq:400,
        OR:[{userAgent_like:"%bingbot%"},{userAgent_like:"%Bingbot%"}]
      },orderBy:[count_DESC]){count dimensions{date clientRequestPath edgeResponseStatus verifiedBotCategory userAgent}}
    }}}`);
    const groups = result.data?.viewer?.zones?.[0]?.bad;
    if (!Array.isArray(groups) || groups.length > limit) throw Error();
    const requestsByStatus: Record<number, number> = {}, paths = new Set<string>();
    const examples: { day: string; status: number; requests: number; path: string }[] = [];
    let withheldRequests = 0;
    for (const { dimensions: d, count: requests } of groups) {
      const { edgeResponseStatus: status, date: day, clientRequestPath: raw, userAgent } = d;
      if (!d.verifiedBotCategory || !/bingbot/i.test(userAgent) || /EzJobs-SEO-Check\//i.test(userAgent)) continue;
      if (!count(requests) || !count(status) || status < 400 || status > 599 || !/^\d{4}-\d\d-\d\d$/.test(day) ||
          day < from.slice(0, 10) || day > to.slice(0, 10)) throw Error();
      requestsByStatus[status] = (requestsByStatus[status] ?? 0) + requests;
      const path = typeof raw === "string" && raw.startsWith("/") && !raw.includes(zone)
        ? publicPath(site + raw, token) : null;
      if (!path) { withheldRequests += requests; continue; }
      paths.add(path);
      examples.push({ day, status, requests, path });
    }
    return {
      from, to, groupLimit: limit, limitReached: groups.length === limit, requestsByStatus,
      distinctPublicPaths: paths.size, withheldRequests, publicErrors: examples.slice(0, 30),
      omittedExamples: Math.max(0, examples.length - 30),
      note: "Cloudflare adaptive groups for verified Bingbot requests. These counts can be sampled and cannot identify URLs excluded before a request.",
    };
  } catch { throw Error("Could not verify Cloudflare Bingbot analytics"); }
}
