import { trackedCollections } from "../shared/searchPilot.ts";
import { bingReport, type BingDay } from "../shared/bing.ts";
export type { BingDay } from "../shared/bing.ts";

// Who reads EzJobs for ChatGPT, Perplexity, Claude, Google and Bing, for administrators. Cloudflare counts every
// request in front of the site, so these need no cookies and no consent, and hold nothing about a person.
// It needs CLOUDFLARE_ANALYTICS_TOKEN, a key that can only read the analytics of this one site.
const dayMs = 86400000, api = "https://api.cloudflare.com/client/v4", index = "https://ezjobs-index.sapnilbhatnagar07.workers.dev";

/** asked: opened to answer one person. search: read so that it can be found later. training: read to teach a model. */
type Kind = "asked" | "search" | "training";
const agents: [agent: string, reader: Reader["source"], kind: Kind][] = [
  ["ChatGPT-User", "chatgpt", "asked"], ["OAI-SearchBot", "chatgpt", "search"], ["GPTBot", "chatgpt", "training"],
  ["Perplexity-User", "perplexity", "asked"], ["PerplexityBot", "perplexity", "search"],
  ["Claude-User", "claude", "asked"], ["Claude-SearchBot", "claude", "search"], ["ClaudeBot", "claude", "training"],
  ["Google-Agent", "google", "asked"], ["Googlebot", "google", "search"],
  ["bingbot", "bing", "search"],
  ["ExaUser", "exa", "asked"], ["ExaSearchBot", "exa", "search"],
];
export type Reader = {
  source: "chatgpt" | "perplexity" | "claude" | "google" | "bing" | "exa";
  asked: number; search: number; training: number;
  refused: number; refusedByKind: Record<Kind, number>;
  daily: { date: string; asked: number; search: number }[];
  pages: { path: string; asked: number; search: number }[];
};
type Row = { count: number; dimensions: { userAgent: string; date?: string; edgeResponseStatus?: number; clientRequestPath?: string } };
// Verification runs advertise the target token to check routing. Exclude them from reader counts.
const who = (userAgent: string) => userAgent.includes("EzJobs-SEO-Check/") ? undefined : agents.find(([name]) => userAgent.toLowerCase().includes(name.toLowerCase()));
const named = (list: typeof agents) => `OR:[${list.map(([name]) => `{userAgent_like:"%${name}%"}`).join(",")}]`;

// Count failures across all content types. A rate limit may return plain text.
// Request only aggregates. A missing series is not evidence of zero failures.
const delivery = {
  lists: 'OR:[{clientRequestPath:"/jobs"},{clientRequestPath_like:"/jobs/%"}]',
  vacancies: 'OR:[{clientRequestPath_like:"/job/%"},{clientRequestPath_like:"/role/%"}]',
  bingbot: 'verifiedBotCategory_neq:"",OR:[{userAgent_like:"%bingbot%"},{userAgent_like:"%Bingbot%"}]',
  googlebot: 'verifiedBotCategory_neq:"",userAgent_like:"%Googlebot%"',
};
type Series = keyof typeof delivery;
function availabilityQuery(from: string, to: string) {
  const filters = `datetime_geq:"${from}T00:00:00Z",datetime_leq:"${to}",clientRequestHTTPHost:"www.ezjobs.company",clientRequestHTTPMethodName:"GET",userAgent_notlike:"%EzJobs-SEO-Check%"`;
  return Object.entries(delivery).map(([key, group]) =>
    `${key}:httpRequestsAdaptiveGroups(limit:1000,filter:{${filters},${group}}){count dimensions{date edgeResponseStatus}}`).join(" ");
}

function availability(found: Record<string, Row[]>, dates: string[]) {
  const complete = (key: Series) => Array.isArray(found[key]) && found[key].length < 1000;
  if (!(Object.keys(delivery) as Series[]).some(complete)) return;
  return dates.map(date => {
    const count = (key: Series) => {
      if (!complete(key)) return;
      let requests = 0, failed = 0, http402 = 0;
      for (const { count, dimensions: d } of found[key]) if (d.date === date) {
        requests += count;
        if (d.edgeResponseStatus === 402) http402 += count;
        if (d.edgeResponseStatus === 429 || d.edgeResponseStatus! >= 500) failed += count;
      }
      return { requests, failed: failed + http402, http402 };
    };
    return { date, lists: count("lists"), vacancies: count("vacancies"), bingbot: count("bingbot"), googlebot: count("googlebot") };
  });
}

async function readerClient(token: string, send: typeof fetch) {
  const ask = async (path: string, init: RequestInit = {}) => {
    const answer = await send(api + path, { ...init, signal: AbortSignal.timeout(9000), headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" } });
    if (!answer.ok) throw Error("cloudflare_" + answer.status);
    return answer.json();
  };
  const zone = (await ask("/zones?name=ezjobs.company")).result?.[0]?.id;
  if (!/^[a-f0-9]{32}$/.test(zone)) throw Error("cloudflare_missing_site");
  return { ask, zone };
}

// One exact path allowlist, independent of the sitewide top pages. A truncated
// aggregate cannot tell us which pages had zero verified requests.
export async function collectionReaders(at = Date.now(), send: typeof fetch = fetch) {
  const token = process.env.CLOUDFLARE_ANALYTICS_TOKEN;
  if (!token) return;
  const { ask, zone } = await readerClient(token, send);
  const from = new Date(at - 13 * dayMs).toISOString().slice(0, 10);
  const fields = ["ChatGPT-User", "OAI-SearchBot", "bingbot", "Googlebot"];
  const filters = `datetime_geq:"${from}T00:00:00Z",datetime_leq:"${new Date(at).toISOString()}",
    clientRequestHTTPHost:"www.ezjobs.company",clientRequestHTTPMethodName:"GET",edgeResponseStatus:200,
    edgeResponseContentTypeName:"html",verifiedBotCategory_neq:"",userAgent_notlike:"%EzJobs-SEO-Check%",
    clientRequestPath_in:${JSON.stringify(trackedCollections)}`;
  const groups = fields.map((agent, i) =>
    `bot${i}:httpRequestsAdaptiveGroups(limit:${trackedCollections.length + 1},filter:{${filters},userAgent_like:"%${agent}%"}){count dimensions{clientRequestPath}}`);
  const body = await ask("/graphql", { method: "POST", body: JSON.stringify({
    query: `{viewer{zones(filter:{zoneTag:"${zone}"}){${groups.join(" ")}}}}`,
  }) });
  const data = body.data?.viewer?.zones?.[0];
  if (body.errors?.length || !data) throw Error("cloudflare_missing_results");
  const series = fields.map((_, i) => {
    const rows: Row[] = data["bot" + i];
    if (!Array.isArray(rows) || rows.length > trackedCollections.length) throw Error("incomplete_collection_counts");
    return new Map(rows.map(row => [row.dimensions.clientRequestPath, row.count]));
  });
  return trackedCollections.map(path => ({ path, counts: series.map(values => values.get(path) ?? 0) }));
}

export async function siteReaders(at = Date.now(), send: typeof fetch = fetch) {
  const token = process.env.CLOUDFLARE_ANALYTICS_TOKEN;
  if (!token) return { status: "disconnected" as const };
  const { ask, zone } = await readerClient(token, send);
  const dates = Array.from({ length: 14 }, (_, i) => new Date(at - (13 - i) * dayMs).toISOString().slice(0, 10));
  // Anyone can call themselves ChatGPT, so only readers Cloudflare has confirmed count. It does not confirm Perplexity's.
  const scope = `datetime_geq:"${dates[0]}T00:00:00Z",datetime_leq:"${new Date(at).toISOString()}",edgeResponseContentTypeName:"html"`;
  const real = `AND:[{OR:[{verifiedBotCategory_neq:""},{userAgent_like:"%Perplexity%"}]}]`;
  const sources = [...new Set(agents.map(([, source]) => source))], listed = sources.filter((source) => source !== "exa");
  const top = (source: string) => `${source}:httpRequestsAdaptiveGroups(limit:60,filter:{${scope},${real},edgeResponseStatus_lt:400,${named(agents.filter(([, s, kind]) => s === source && kind !== "training"))}},orderBy:[count_DESC]){count dimensions{userAgent clientRequestPath}}`;
  const body = await ask("/graphql", { method: "POST", body: JSON.stringify({ query: `{viewer{zones(filter:{zoneTag:"${zone}"}){all:httpRequestsAdaptiveGroups(limit:5000,filter:{${scope},${real},${named(agents)}},orderBy:[count_DESC]){count dimensions{userAgent date edgeResponseStatus}}${listed.map(top).join(" ")} ${availabilityQuery(dates[7], new Date(at).toISOString())}}}}` }) });
  const found = body.data?.viewer?.zones?.[0] as Record<string, Row[]> | undefined;
  if (body.errors?.length || !found?.all) throw Error("cloudflare_missing_results");
  const readers = sources.map((source): Reader => {
    const reader: Reader = { source, asked: 0, search: 0, training: 0, refused: 0, refusedByKind: { asked: 0, search: 0, training: 0 }, daily: dates.map((date) => ({ date, asked: 0, search: 0 })), pages: [] };
    for (const { count, dimensions: d } of found.all) {
      const agent = who(d.userAgent);
      if (agent?.[1] !== source) continue;
      // A page that closed is an answer. 403, 429 and 5xx are visits EzJobs turned away.
      if (d.edgeResponseStatus! >= 400) {
        if (d.edgeResponseStatus !== 404 && d.edgeResponseStatus !== 410) {
          reader.refused += count;
          reader.refusedByKind[agent[2]] += count;
        }
        continue;
      }
      reader[agent[2]] += count;
      const day = reader.daily.find((one) => one.date === d.date);
      if (day && agent[2] !== "training") day[agent[2]] += count;
    }
    const pages = new Map<string, Reader["pages"][number]>();
    for (const { count, dimensions: d } of found[source] ?? []) {
      const agent = who(d.userAgent);
      if (!agent || agent[1] !== source || agent[2] === "training") continue;
      const kind = agent[2], path = d.clientRequestPath!.slice(0, 200), page = pages.get(path) ?? { path, asked: 0, search: 0 };
      page[kind] += count;
      pages.set(path, page);
    }
    reader.pages = [...pages.values()].sort((a, b) => b.asked - a.asked || b.search - a.search || (a.path < b.path ? -1 : 1)).slice(0, 12);
    return reader;
  });
  const first = found.all.filter(row => who(row.dimensions.userAgent)).map((row) => row.dimensions.date!).sort()[0] ?? null;
  return { status: "connected" as const, since: first, readers, availability: availability(found, dates.slice(7)) };
}

type Sent = { today: number; yesterday: number; waiting: number; last: string | null; failed: string | null } | null;

function reportDate(day: string, year = true) {
  return new Date(day).toLocaleDateString("en-GB", { timeZone: "UTC", day: "numeric", month: "short", year: year ? "numeric" : undefined });
}

function period(start: string, end: string) {
  if (start === end) return reportDate(end);
  return reportDate(start, start.slice(0, 4) !== end.slice(0, 4)) + " to " + reportDate(end);
}

/** Keep dates beside the totals they describe, including when only one feed has results. */
export function bingFigures(rows: BingDay[] | null) {
  const { days, latest, change, impressions, clicks } = bingReport(rows ?? []);
  const difference = change?.difference ?? 0;
  const comparison = !change ? "" : (difference === 0 ? "Unchanged" :
    Math.abs(difference).toLocaleString("en-GB") + (difference > 0 ? " more" : " fewer")) + " since " + reportDate(change.since, false);
  const traffic = (metric: typeof clicks) => metric && ({
    value: metric.total,
    note: period(metric.start, metric.end) + (metric.days > 1 ? " · " + metric.days + " reported days" : ""),
  });
  return {
    bingDays: rows ? days : null,
    bingStats: {
      indexed: latest && { value: latest.held!, date: latest.date, comparison, links: latest.links,
        note: reportDate(latest.date) + (comparison ? " · " + comparison : "") },
      impressions: traffic(impressions), clicks: traffic(clicks),
    },
  };
}

/** Referred requests counted at the Worker, submission totals and Bing's own figures. The Worker checks the administrator itself. */
export async function siteArrivals(authorization: string, at = Date.now(), send: typeof fetch = fetch) {
  const answer = await send(index + "/report", { headers: { Authorization: authorization }, signal: AbortSignal.timeout(9000) });
  if (!answer.ok) throw Error("report_" + answer.status);
  const { arrivals, bing, google, assistants, bingDays } = (await answer.json()) as { arrivals: Record<string, Record<string, number>>; bing: Sent; google: Sent; assistants: { today: number; yesterday: number }; bingDays?: BingDay[] | null };
  const start = new Date(Math.max(at - 13 * dayMs, Date.UTC(2026, 11, 24))).toISOString().slice(0, 10);
  const end = new Date(at).toISOString().slice(0, 10), people: Record<string, number> = {};
  for (const [day, sources] of Object.entries(arrivals)) if (day >= start && day <= end) for (const [source, count] of Object.entries(sources)) people[source] = (people[source] ?? 0) + count;
  return { status: "connected" as const, period: period(start, end), people, bing, google, assistants, ...bingFigures(bingDays ?? null) };
}
