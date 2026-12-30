// The job index on Cloudflare. One Durable Object keeps the whole index in memory and answers
// searches and Directory pages from it. A second one keeps the reader's private working state.
//   Public:  /jobs..., /job/{id} (also /role/{id} there, for roles only in this index) and /jobs-sitemap*.xml (through www.ezjobs.company),
//            /roles, /role/{id}, /atlas, /places, /front and /status, and /mcp for assistants (assistant.ts)
//   Builder: /private/... and /build/..., only for the scheduled workflow on main
import { DurableObject } from "cloudflare:workers";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { directoryNotice } from "../../server/discovery.ts";
import { knownSources, referral } from "../../shared/analytics.ts";
import { internationalPages, internationalRevision, resultPages, resultRevision } from "../../shared/searchPilot.ts";
import { bucketOf, hexId, indexId, open as openIndex, type RecordRow } from "../../shared/jobIndex/codec.ts";
import { JobIndex } from "../../shared/jobIndex/engine.ts";
import { announce, BING_DAY, bingAnswerDates, bingDays, type BingDay, count, type Counted, dailyLists, EVERY, GOOGLE_BATCH, GOOGLE_DAY, googleDay, hasJobData, jobsForGoogle, learned, listsForBing, news, newsForGoogle, NOTICES, publicAddresses, techPages, tellBing, tellGoogle } from "./announce.ts";
import { atlasCounts, placeList, publicRole, roleList, searchFilter } from "./api.ts";
import { assistant, connectPage } from "./assistant.ts";
import { front } from "./front.ts";
import { cachedList, collection, directory, maxBytes, parts as listParts, type Release } from "./listPacks.ts";
import { hubs, secondsLeft, snapshot, snapshotPath, type ListFiles } from "./listSnapshot.ts";
import { indexableRole, nearest, render, rolePage, sitemap } from "./render.ts";
import { lastWeek, REPORT, reportPaths, reports, type Week, weekOf } from "./reports.ts";
import { statisticsPaths } from "./statistics.ts";

/** Both Supabase values are the public ones every browser already uses. */
interface Env {
  STORE: DurableObjectNamespace<Store>;
  SITE: { fetch: typeof fetch };
  LISTS?: ListFiles;
  LIST_BUILT_AT?: string;
  SUPABASE_URL?: string;
  SUPABASE_PUBLISHABLE_KEY?: string;
  /** The service account that may tell Google about job pages: JSON with client_email and private_key. */
  GOOGLE_INDEXING?: string;
  /** The key of the site's own Bing Webmaster account. */
  BING_WEBMASTER?: string;
}
const site = "https://www.ezjobs.company", self = "https://ezjobs-index.sapnilbhatnagar07.workers.dev";
const issuer = "https://token.actions.githubusercontent.com", keys = createRemoteJWKSet(new URL(issuer + "/.well-known/jwks"));
const workflows = new Set(["job-index.yml", "world-index.yml"].map((f) => `sapnilbhatnagar/ezjobs/.github/workflows/${f}@refs/heads/main`));
/** Only the scheduled workflows on main hold this identity. GitHub issues it for a few minutes. */
async function builder(req: Request) {
  const token = /^Bearer ([\w.-]+)$/.exec(req.headers.get("authorization") ?? "")?.[1];
  if (!token) return false;
  try {
    const { payload: p } = await jwtVerify(token, keys, { issuer, audience: self, algorithms: ["RS256"], maxTokenAge: "10m" });
    return p.repository_id === "1423663525" && p.repository === "sapnilbhatnagar/ezjobs" && p.ref === "refs/heads/main" && workflows.has(String(p.workflow_ref)) &&
      (p.event_name === "schedule" || p.event_name === "workflow_dispatch");
  } catch { return false; }
}
/** Asks Supabase about the caller with the caller's own token. Any doubt means null. */
async function ask(token: string, env: Env, question: "ezjobs_entitlement" | "ezjobs_is_admin"): Promise<unknown> {
  if (!/^Bearer [A-Za-z0-9._-]{20,8192}$/.test(token) || !env.SUPABASE_URL || !env.SUPABASE_PUBLISHABLE_KEY) return null;
  try {
    const res = await fetch(env.SUPABASE_URL + "/rest/v1/rpc/" + question, { method: "POST", body: "{}", signal: AbortSignal.timeout(5000), headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, authorization: token, "content-type": "application/json" } });
    return res.ok ? await res.json() : null;
  } catch { return null; }
}
const passes = new Map<string, { active: boolean; until: number }>();
async function hasPass(req: Request, env: Env) {
  const token = req.headers.get("authorization") ?? "", known = passes.get(token);
  if (known && known.until > Date.now()) return known.active;
  const said = (await ask(token, env, "ezjobs_entitlement")) as { active?: boolean } | null;
  if (!said) return false;
  if (passes.size > 500) passes.clear();
  passes.set(token, { active: said.active === true, until: Date.now() + 60000 });
  return said.active === true;
}
/** Set only here, after the check above. The same header on an incoming request is ignored. */
const PASS = "x-ezjobs-pass";
const open = { "Access-Control-Allow-Origin": site, "X-Content-Type-Options": "nosniff", "X-Robots-Tag": "noindex" };
const json = (body: unknown, status = 200, cache = "no-store") => new Response(JSON.stringify(body), { status, headers: { ...open, "Content-Type": "application/json", "Cache-Control": cache } });
// Pages change when a new index lands, a few times a day. Cloudflare keeps every finished answer in front of this Worker
// ("cache" in wrangler.jsonc) and hands it out again without waking the store.
// "Vary" keeps a compressed copy away from readers that cannot unpack it, which includes some answer engines.
const HOUR = 3600, DAY = 86400;
const keep = (fresh: number, stale: number, outage: number) => ({ Vary: "Accept-Encoding", "Cloudflare-CDN-Cache-Control": `public, max-age=${fresh}, stale-while-revalidate=${stale}, stale-if-error=${outage}` });
const pageCache = { ...keep(12 * HOUR, 12 * HOUR, 3 * DAY), "Cache-Control": "public, max-age=0, must-revalidate", "Vercel-CDN-Cache-Control": "public, s-maxage=3600, stale-while-revalidate=21600, stale-if-error=259200" };
// A role can close between two indexes, so its page is not kept for long.
const roleCache = { ...pageCache, ...keep(3 * HOUR, 3 * HOUR, DAY), "Vercel-CDN-Cache-Control": "public, s-maxage=3600, stale-while-revalidate=3600, stale-if-error=21600" };
/** Answers for the site's own lists and map. */
const answerCache = (seconds: number) => ({ ...open, ...keep(seconds, seconds, DAY), "Content-Type": "application/json", "Cache-Control": "public, max-age=60" });

/** A share limits new page builds. Cache hits and requests made on behalf of a
 *  user by an assistant are separate. Match the bulk agent, never a site's referrer. */
const CRAWLERS: [name: string, agent: RegExp, pages: number][] = [
  ["exa", /ExaSearchBot/i, 6_500], ["epochal", /Epochal-Search/i, 6_500],
  ["perplexity", /PerplexityBot/i, 36_000],
  ["googleother", /\bGoogleOther\b/i, 3_000], ["river", /\bRiverBot\b/i, 1_500],
  ["gptbot", /GPTBot/i, 4_000], ["claudebot", /ClaudeBot/i, 1_000], ["meta", /meta-(?:externalagent|webindexer)/i, 1_000],
  ["others", /ElevenlabsCrawler|ShapBot|Bytespider|CCBot|Amazonbot|AhrefsBot|SemrushBot|DotBot|MJ12bot|PetalBot|backlinks/i, 500],
];
// Reserve the last 512 builds for navigation and search, then guide links, then
// sitemaps. Worker requests (including refusals) and store reads have separate limits.
const budgets = { bulk: 76_000, documents: 86_000, navigation: 86_192, hubs: 86_384, all: 86_512 };
const CRAWLER = "x-ezjobs-crawler", REST = "x-ezjobs-rest", LIMITS = "x-ezjobs-limits";
const NAVIGATION = "x-ezjobs-navigation", limits = Object.values(budgets).join(",");
// Hints for allocating public HTML only. Never use these for access checks.
const search = /\b(?:bingbot|Googlebot|Google-InspectionTool|OAI-SearchBot|ChatGPT-User|Claude-SearchBot|Claude-User|Perplexity-User)\b/i;
const tier = (path: string, crawler: string | null | undefined, navigation: boolean) =>
  path.startsWith("/jobs-sitemap") ? "all" : hubs.has(path) ? "hubs" : crawler ? "bulk" : navigation ? "navigation" : "documents";
/** Which search engine, assistant or social site sent a person to a page. Only a daily total per site is kept, never who came. */
const FROM = "x-ezjobs-from", ROBOT = /bot|crawl|spider|compatible;|-User\//i;
function sentBy(req: Request, url: URL, agent: string) {
  if (req.method !== "GET" || !/^Mozilla\//.test(agent) || ROBOT.test(agent) || (req.headers.get("sec-fetch-dest") ?? "document") !== "document") return undefined;
  const from = referral(url.search, req.headers.get("referer") ?? "").utm_source;
  return typeof from === "string" && knownSources.has(from) ? from : undefined;
}
/** Until when this instance stops asking for new pages: for one crawler, and for everyone. */
const rest = new Map<string, number>(), midnight = () => Math.ceil(Date.now() / 86400_000) * 86400_000;
/** 503 with Retry-After keeps a page's place in search while the index cannot write it. */
const resting = (path: string, until = Date.now() + 3600_000) => new Response(directoryNotice(path, true), { status: 503, headers: { "Content-Type": "text/html; charset=utf-8", "X-Content-Type-Options": "nosniff", "Cache-Control": "no-store", "Retry-After": String(Math.ceil((until - Date.now()) / 1000)) } });

/** Assistants ask here from any site or app. Nothing behind it is private, and nothing can be changed. */
const anyone = { "Access-Control-Allow-Origin": "*", "X-Content-Type-Options": "nosniff", "X-Robots-Tag": "noindex", "Cache-Control": "no-store" };
const refused = (status: number, message: string, more = {}) => new Response(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32000, message } }), { status, headers: { ...anyone, "Content-Type": "application/json", ...more } });
/** Questions from one address in the current minute, and how many all assistants may ask in a day: the free plan serves the whole site. */
const asking = new Map<string, number>(), EACH_MINUTE = 120, EACH_DAY = 20_000;
let minute = 0;
async function connector(req: Request, serve: DurableObjectStub<Store>) {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...anyone, "Access-Control-Allow-Methods": "GET, POST", "Access-Control-Allow-Headers": "Content-Type, Accept, Authorization, MCP-Protocol-Version, Mcp-Method, Mcp-Name, Mcp-Session-Id", "Access-Control-Max-Age": "86400" } });
  if (req.method !== "POST") return refused(405, "Send a POST request", { Allow: "POST" });
  const now = Math.floor(Date.now() / 60_000), from = (req.headers.has("x-vercel-id") && req.headers.get("x-forwarded-for")?.split(",")[0].trim()) || req.headers.get("cf-connecting-ip") || "", n = (now === minute && asking.get(from)) || 0;
  if (now !== minute) { minute = now; asking.clear(); }
  if (n >= EACH_MINUTE) return refused(429, "Too many questions in one minute", { "Retry-After": "60" });
  asking.set(from, n + 1);
  if (Number(req.headers.get("content-length")) > 65_536) return refused(413, "The message is too long");
  const body = await req.text();
  if (body.length > 65_536) return refused(413, "The message is too long");
  const headers = new Headers(["mcp-protocol-version", "mcp-method", "mcp-name"].flatMap((name) => { const value = req.headers.get(name); return value === null ? [] : [[name, value] as [string, string]]; }));
  try { return await serve.fetch(self + "/mcp", { method: "POST", body, headers }); } catch { return refused(503, "EzJobs is updating. Try again in a minute.", { "Retry-After": "60" }); }
}

// An expired or unavailable release affects every part. Avoid doubling live
// store traffic during a missed refresh. Already cached files still qualify.
let retryListsAt = 0;
const own = {
  async fetch(req: Request, env: Env, publicPath?: string, ctx?: ExecutionContext): Promise<Response> {
    const url = new URL(req.url), path = url.pathname, read = req.method === "GET" || req.method === "HEAD";
    const store = (name: string) => env.STORE.get(env.STORE.idFromName(name), { locationHint: "weur" });
    if (path === "/robots.txt") return new Response("User-agent: *\nDisallow: /\n", { headers: { "Content-Type": "text/plain" } });
    // A person opens /mcp as a page. Everything else there is an assistant.
    if (path === "/mcp" && !(read && !/text\/event-stream/.test(req.headers.get("accept") ?? ""))) return connector(req, store("serve"));
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...open, "Access-Control-Allow-Methods": "GET", "Access-Control-Allow-Headers": "authorization", "Access-Control-Max-Age": "86400" } });
    if (path.startsWith("/private/") || path.startsWith("/build/")) {
      if (!(await builder(req))) return json({ error: "Not authorised" }, 401);
      const answer = await store(path.startsWith("/private/") ? "private" : path.startsWith("/build/lists/") ? "lists" : "serve").fetch(req), out = new Response(answer.body, answer);
      // Kept copies are handed out before the check above, so nothing from the builder's side may become one.
      out.headers.set("Cache-Control", "private, no-store");
      return out;
    }
    if (!read) return json({ error: "Invalid method" }, 405);
    if (path === "/report") return (await ask(req.headers.get("authorization") ?? "", env, "ezjobs_is_admin")) === true ? store("serve").fetch(self + path) : json({ error: "Administrator access only." }, 403);
    if (!/^\/(?:jobs(?:\/[a-z0-9-]{1,80}){0,8}|jobs-sitemap(?:-\d{1,5})?\.xml|roles|atlas|places|front|(?:job|role)\/[a-z0-9-]{1,180}|mcp|status)$/.test(path)) return json({ error: "Not found" }, 404);
    // Older sitemaps used a different split. Their numbers no longer name
    // equivalent files. Send those addresses to the current index.
    if (/^\/jobs\/sitemap\/(?:[0-9]|1[0-5])$/.test(path)) return Response.redirect(site + "/jobs-sitemap.xml", 301);
    // "manual", because the store would otherwise follow its own redirect and show one list at the address of another.
    const list = path === "/roles" || path === "/atlas", key = new Request(url.origin + path + (list ? "?" + [...url.searchParams].sort().map(([k, v]) => k + "=" + encodeURIComponent(v)).join("&") : ""), { redirect: "manual" });
    if (list && url.search.length > 1200) return json({ error: "Check the search options." }, 400);
    if ((list || path.startsWith("/role/")) && url.searchParams.get("access") === "full") {
      const full = await hasPass(req, env), ask = new Request(key, full ? { headers: { [PASS]: "1" } } : undefined), private_ = await store("serve").fetch(ask);
      const answer = new Response(private_.body, private_);
      answer.headers.set("Cache-Control", "private, no-store"); answer.headers.delete("Cloudflare-CDN-Cache-Control");
      return answer;
    }
    const page = path.startsWith("/job"), agent = req.headers.get("user-agent") ?? "", crawls = page ? CRAWLERS.find(([, name]) => name.test(agent))?.[0] : undefined;
    const navigation = page && !crawls && (search.test(agent) ||
      (req.headers.get("sec-fetch-mode") === "navigate" && req.headers.get("sec-fetch-dest") === "document"));
    const group = tier(path, crawls, navigation);
    const until = page ? Math.max(rest.get("all") ?? 0, rest.get(crawls ?? "") ?? 0, rest.get(group) ?? 0) : 0;
    const from = page && !crawls ? sentBy(req, url, agent) : undefined;
    // Public www only. Preserve live referral counting, crawler redirects,
    // credentials and all individual job and search routes.
    if (publicPath && !from && !url.search && !req.headers.has("authorization") &&
        !req.headers.has("cookie") && collection(path)) {
      if (ctx) {
        const copy = await cachedList(path, caches.default, async part => {
          if (Date.now() < retryListsAt) return new Response(null, { status: 503 });
          const file = await store("lists").fetch(self + "/portion/" + part).catch(() => new Response(null, { status: 503 }));
          if (!file.ok) retryListsAt = Date.now() + 60_000;
          return file;
        }, work => ctx.waitUntil(work));
        if (copy) return copy;
      }
      if (env.LISTS && snapshotPath(path)) {
        const copy = await snapshot(env.LISTS, path, Number(env.LIST_BUILT_AT));
        if (copy) return copy;
      }
    }
    if (until > Date.now()) return resting(publicPath ?? path, until);
    let answer: Response;
    if (crawls) key.headers.set(CRAWLER, crawls);
    if (from) key.headers.set(FROM, from);
    if (group === "navigation") key.headers.set(NAVIGATION, "1");
    try { answer = await store("serve").fetch(key); } catch (error) {
      console.warn(JSON.stringify({ event: "store_unreachable", message: String((error as Error)?.message ?? error).slice(0, 200) }));
      answer = new Response("Unavailable", { status: 503, headers: { ...open, "Retry-After": "60", "Cache-Control": "no-store" } });
    }
    const spent = answer.headers.get(REST);
    if (spent) {
      // A newly deployed edge can still be talking to the previous store.
      // Never remember an older limit until midnight across a rollout.
      const reset = midnight();
      const recheck = answer.headers.get(LIMITS) === limits || spent === crawls
        ? reset : Math.min(reset, Date.now() + 60_000);
      rest.set(spent, recheck);
      if (spent !== group && spent !== crawls && recheck !== reset) rest.set(group, recheck);
      return resting(publicPath ?? path, recheck);
    }
    // Only a role this index has not seen yet is written by the site. When the index itself cannot answer, asking the
    // site for every page would spend its own allowance, so visitors get a short page and search engines come back later.
    if (answer.status !== 503 || !page) {
      // ChatGPT names itself in the address, which no other visitor uses. Without a kept copy every one of its visitors is counted.
      if (from && url.searchParams.has("utm_source")) { answer = new Response(answer.body, answer); answer.headers.set("Cloudflare-CDN-Cache-Control", "no-store"); }
      return answer;
    }
    if (!answer.headers.has("x-ask-site")) return resting(publicPath ?? path);
    // A same-zone fetch can bypass the site Worker and reach the old origin.
    // Send only the public job path, without the visitor's headers or query.
    let told: Response;
    try {
      told = await env.SITE.fetch(site + "/api/discovery?page=" + path, { redirect: "manual", signal: AbortSignal.timeout(10000) });
    } catch { return resting(publicPath ?? path, Date.now() + 60_000); }
    if (told.status >= 400 && told.status !== 404 && told.status !== 410) {
      const retry = Number(told.headers.get("retry-after"));
      return resting(publicPath ?? path, Date.now() + (Number.isFinite(retry) && retry > 60 ? retry : 60) * 1000);
    }
    // Retain only the catalogue's explicitly public HTML.
    const policy = told.headers.get("cache-control") ?? "";
    if (told.status === 200 && path.startsWith("/job/") && !url.search &&
        /^text\/html\b/i.test(told.headers.get("content-type") ?? "") && !told.headers.has("set-cookie") &&
        /\bpublic\b/i.test(policy) && !/private|no-store|no-cache/i.test(policy)) {
      const page = new Response(told.body, told);
      page.headers.set("Cloudflare-CDN-Cache-Control", keep(HOUR, HOUR, 6 * HOUR)["Cloudflare-CDN-Cache-Control"]);
      return page;
    }
    if (told.status !== 404 && told.status !== 410) return told;
    // Crawlers ask for closed roles again and again. The site needs to say so once.
    const closed = new Response(told.body, told);
    closed.headers.set("Cloudflare-CDN-Cache-Control", `public, max-age=${6 * HOUR}`);
    return closed;
  },
};
/** The broad www route patterns also match a few addresses owned by the site Worker. */
const host = new URL(site).host, OURS = /^\/(?:jobs(?:$|\/|-sitemap)|(?:job|role)\/|mcp$)/;
export default {
  async fetch(req: Request, env: Env, ctx?: ExecutionContext): Promise<Response> {
    const url = new URL(req.url), path = url.pathname, agent = req.headers.get("user-agent") ?? "";
    if (url.host !== host) return own.fetch(req, env);
    if (!OURS.test(path)) return env.SITE.fetch(req);
    if (path.startsWith("/jobs/") ? /AhrefsBot/.test(agent) : /^\/(?:job|role)\//.test(path) && /AhrefsBot|GPTBot|meta-externalagent/.test(agent)) return Response.redirect(site + "/robots.txt", 307);
    url.pathname = path.replace(/^\/role\//, "/job/");
    const answer = await own.fetch(new Request(url, req), env, path, ctx), out = new Response(answer.body, answer);
    if (answer.status === 200 && path.startsWith("/role/")) out.headers.set("X-Robots-Tag", "noindex");
    out.headers.set("Strict-Transport-Security", "max-age=63072000");
    return out;
  },
};

const PART = /^\/(private\/[a-z0-9-]{1,60}|build\/index)\/([a-z0-9]{4,40})\/(\d{1,3})$/;
/** How far the current queue has been delivered, how much went out, and the day the large lists were last queued (for Google, the index it was made from). */
type Told = Counted & { sent: number; queued: number; listed: string; last?: string; failed?: string; /** Not before this time. */ due?: number; /** The queue holds changes only. */ changes?: true;
  /** Changed lists at the front of this IndexNow queue. */ daily?: number; dailyStats?: Record<string, string>;
  /** Index version and recovery window survive a rebuild during backoff. */ planned?: string; slowUntil?: number;
  /** Published page dates already acknowledged by Bing. */ accepted?: Record<string, string> };
const gzip = async (lines: string[]) => new Response(new Blob([lines.join("\n")]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer();
export class Store extends DurableObject<Env> {
  #sql = this.ctx.storage.sql;
  #index?: Promise<JobIndex | null>;
  /** Questions from assistants and pages built, by day. Saved once a minute at most. */
  #counts = new Map<string, Counted>(); #saved = new Map<string, number>();
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.#sql.exec("CREATE TABLE IF NOT EXISTS parts(name TEXT, version TEXT, part INTEGER, data BLOB, PRIMARY KEY(name,version,part)) WITHOUT ROWID");
    this.#sql.exec("CREATE TABLE IF NOT EXISTS heads(name TEXT PRIMARY KEY, value TEXT) WITHOUT ROWID");
    this.#sql.exec("CREATE TABLE IF NOT EXISTS packs(bucket INTEGER PRIMARY KEY, data BLOB)");
  }
  /** For the admin report: pages IndexNow accepted today, and those still waiting for their turn. */
  #announced(name: "announce" | "google" | "bing") {
    const s = this.#head<Told>(name);
    return s ? { ...count(s, name === "google" ? googleDay() : new Date().toISOString().slice(0, 10), 0), waiting: s.queued - s.sent, last: s.last ?? null, failed: s.failed ?? null,
      ...(name === "bing" ? { revisedListsAccepted: resultPages.filter(path => s.accepted?.[path] === resultRevision).length } : {}),
      ...(name === "announce" ? { dailyLimit: NOTICES, slowUntil: s.slowUntil && s.slowUntil > Date.now() ? new Date(s.slowUntil).toJSON() : null } : {}),
      retryAt: s.failed && s.due && s.due > Date.now() ? new Date(s.due).toJSON() : null } : null;
  }
  #count(name: "assistants" | "pages" | `pages/${string}`, more = 0) {
    const now = count(this.#counts.get(name) ?? this.#head<Counted>(name) ?? { day: "", today: 0, yesterday: 0 }, new Date().toISOString().slice(0, 10), more);
    this.#counts.set(name, now);
    if (more && Date.now() - (this.#saved.get(name) ?? 0) > 60_000) { this.#saved.set(name, Date.now()); this.#sql.exec("INSERT OR REPLACE INTO heads VALUES(?,?)", name, JSON.stringify(now)); }
    return now;
  }
  /** People who came from another site, by day and site. A month is kept. */
  #arrived(from: string) {
    const days = this.#head<Record<string, Record<string, number>>>("arrivals") ?? {}, day = new Date().toISOString().slice(0, 10);
    days[day] = { ...days[day], [from]: (days[day]?.[from] ?? 0) + 1 };
    this.#sql.exec("INSERT OR REPLACE INTO heads VALUES('arrivals',?)", JSON.stringify(Object.fromEntries(Object.entries(days).sort().slice(-31))));
  }
  #head<T>(name: string) { const row = this.#sql.exec<{ value: string }>("SELECT value FROM heads WHERE name=?", name).toArray()[0]; return row ? (JSON.parse(row.value) as T) : null; }
  /** Every finished week of the hiring report. A week is counted again for three days, then stays as it is. */
  #weeks(ix: JobIndex) {
    const read = () => this.#sql.exec<{ value: string }>("SELECT value FROM heads WHERE name>='report/' AND name<'report0' ORDER BY name DESC").toArray().map((row) => JSON.parse(row.value) as Week), all = read();
    if (!all.length) this.#report(ix);
    return all.length ? all : read();
  }
  #report(ix: JobIndex) {
    const { from, name, open } = lastWeek(ix.head.at);
    if (open || !this.#head("report/" + name)) this.#sql.exec("INSERT OR REPLACE INTO heads VALUES(?,?)", "report/" + name, JSON.stringify(weekOf(ix, from)));
  }
  async #load(version: string) {
    const read = (part: number) => this.#sql.exec<{ data: ArrayBuffer }>("SELECT data FROM parts WHERE name='build/index' AND version=? AND part=?", version, part).toArray()[0]?.data;
    let next = 0;
    if (!read(0)) return null;
    const parts = new ReadableStream<Uint8Array>({ pull: (out) => { const data = read(next++); if (data) out.enqueue(new Uint8Array(data)); else out.close(); } });
    return new JobIndex(await openIndex(parts.pipeThrough(new DecompressionStream("gzip")) as unknown as AsyncIterable<Uint8Array>));
  }
  index() { return this.#index ??= this.#open().catch((error) => { this.#index = undefined; throw error; }); }
  /** A file that has stopped this object three times gives way to the one before it, until the next build. */
  async #open() {
    const head = this.#head<{ version: string; before?: string }>("build");
    if (!head) return null;
    const last = this.#head<{ version: string; tries: number }>("opening"), tries = last?.version === head.version ? last.tries : 0, version = tries >= 3 && head.before ? head.before : head.version;
    this.#sql.exec("INSERT OR REPLACE INTO heads VALUES('opening',?)", JSON.stringify({ version: head.version, tries: tries + 1 }));
    await this.ctx.storage.sync();
    const ix = await this.#load(version);
    if (version === head.version) this.#sql.exec("DELETE FROM heads WHERE name='opening'");
    return ix;
  }
  async #stored(ix: JobIndex, i: number): Promise<RecordRow | null> {
    const pack = this.#sql.exec<{ data: ArrayBuffer }>("SELECT data FROM packs WHERE bucket=?", bucketOf(ix.c.idLow[i])).toArray()[0];
    if (!pack) return null;
    const rows = (await new Response(new Blob([pack.data]).stream().pipeThrough(new DecompressionStream("gzip"))).json()) as Record<string, RecordRow>;
    return rows[hexId(ix.c.idHigh[i], ix.c.idLow[i])] ?? null;
  }
  async #lines(name: string): Promise<string[] | null> {
    const row = this.#sql.exec<{ data: ArrayBuffer }>("SELECT data FROM parts WHERE name=? AND version='0' AND part=0", name).toArray()[0];
    return row ? (await new Response(new Blob([row.data]).stream().pipeThrough(new DecompressionStream("gzip"))).text()).split("\n").filter(Boolean) : null;
  }
  async #keepLines(name: string, lines: string[]) { this.#sql.exec("INSERT OR REPLACE INTO parts VALUES(?,'0',0,?)", name, await gzip(lines)); }
  #tell(state: Told, name: "announce" | "google" | "bing" = "announce") { this.#sql.exec("INSERT OR REPLACE INTO heads VALUES(?,?)", name, JSON.stringify(state)); }
  /** After a new index: works out what changed since the last notice and starts delivering it. */
  async #plan(ix: JobIndex, before: string[]) {
    const tech = techPages(ix), now = publicAddresses(ix, reportPaths(this.#weeks(ix)), tech), state = this.#head<Told>("announce"), today = new Date().toISOString().slice(0, 10);
    // The first time, everything already in the sitemaps counts as known.
    const previous = (await this.#lines("announce/queue")) ?? [];
    const known = state && !state.changes ? new Set(now) : learned((await this.#lines("announce/told")) ?? before, previous, state?.sent ?? 0);
    const daily = dailyLists(ix, known, today, previous, state), queue = news(known, now, daily.paths);
    await this.#keepLines("announce/told", [...known]);
    await this.#keepLines("announce/queue", queue);
    this.#tell({ day: "", today: 0, yesterday: 0, ...state, sent: 0, queued: queue.length, listed: today,
      planned: ix.head.version, daily: daily.paths.length, dailyStats: daily.stats, changes: true });
    const google = this.env.GOOGLE_INDEXING ? await this.#planGoogle(ix) : 0;
    // A timer left from before can be hours away. Each queue keeps its own waiting time, so waking early sends nothing too soon.
    const soon = Date.now() + EVERY;
    if ((queue.length || google || this.env.BING_WEBMASTER) && ((await this.ctx.storage.getAlarm()) ?? Infinity) > soon) await this.ctx.storage.setAlarm(soon);
  }
  async #planGoogle(ix: JobIndex) {
    const known = async () => learned((await this.#lines("google/told")) ?? [], (await this.#lines("google/queue")) ?? [], this.#head<Told>("google")?.sent ?? 0);
    const before = await known(), jobs: string[] = [], waiting = jobsForGoogle(ix).filter((path) => !before.has(path));
    for (const path of waiting.slice(0, 3 * GOOGLE_DAY)) if (jobs.length < GOOGLE_DAY && hasJobData(await this.#stored(ix, ix.findLive(path.slice(5))!))) jobs.push(path);
    // Reading the adverts takes a while, and notices may have gone out meanwhile.
    const told = await known(), queue = newsForGoogle(told, jobs, (path) => ix.findLive(path.slice(5)) !== null);
    await this.#keepLines("google/told", [...told]);
    await this.#keepLines("google/queue", queue);
    this.#tell({ day: "", today: 0, yesterday: 0, ...this.#head<Told>("google"), sent: 0, queued: queue.length, listed: ix.head.version }, "google");
    return queue.length;
  }
  async alarm() {
    const next = [await this.#deliver("announce"), await this.#deliver("google"), await this.#deliverBing()].filter((at) => at !== null);
    if (next.length) await this.ctx.storage.setAlarm(Math.max(Date.now() + 1000, Math.min(...next)));
  }
  /** Sends the next few lines of one queue. Gives the time of its next turn, or null when nothing is left. */
  async #deliver(name: "announce" | "google"): Promise<number | null> {
    const google = name === "google", key = this.env.GOOGLE_INDEXING, state = this.#head<Told>(name);
    if (!state || state.sent >= state.queued || (google ? !key : !state.changes)) return null;
    if ((state.due ?? 0) > Date.now()) return state.due!;
    const day = google ? googleDay() : new Date().toISOString().slice(0, 10), left = (google ? GOOGLE_DAY : NOTICES) - count(state, day, 0).today;
    if (left <= 0) return Date.now() + 3600_000;
    const single = state.failed || (state.slowUntil ?? 0) > Date.now();
    const batch = (await this.#lines(name + "/queue"))?.slice(state.sent, state.sent + Math.min(left, google ? GOOGLE_BATCH : single ? 1 : 2)) ?? [];
    if (!batch.length) return null;
    const answer = google ? await tellGoogle(batch, key!) : await announce(batch.length === 2 ? [batch[0], batch[1]] : batch[0]).then((said) => ({ ...said, done: said.failed ? 0 : batch.length }));
    // A new index may have arrived while this was on its way. Its own plan starts again from the start, but what went out still counts for the day.
    const now = this.#head<Told>(name)!, same = now.planned === state.planned && now.queued === state.queued && now.sent === state.sent && now.listed === state.listed;
    // Honour the full pause, then use single IndexNow notices for a day. A
    // provider's Retry-After and Google's independent queue keep their timing.
    const at = Date.now(), limited = !google && (state.failed === "HTTP 429" || answer.failed === "HTTP 429");
    const slowUntil = limited ? at + DAY * 1000 : now.slowUntil;
    const recovering = !google && !answer.failed && (slowUntil ?? 0) > at;
    const due = at + (recovering ? 8 * 60_000 : answer.wait);
    this.#tell({ ...now, ...count(now, day, answer.done), ...(same ? { sent: now.sent + answer.done } : {}),
      ...(answer.done ? { last: new Date(at).toISOString() } : {}), failed: answer.failed, due, slowUntil }, name);
    return same && !answer.failed && now.sent + answer.done >= now.queued ? null : due;
  }
  /** Give Bing a few new answers and job lists, remembering only accepted URLs. */
  async #deliverBing(): Promise<number | null> {
    const key = this.env.BING_WEBMASTER, state = this.#head<Told>("bing");
    if (!key) return null;
    if ((state?.due ?? 0) > Date.now()) return state!.due!;
    const day = new Date().toISOString().slice(0, 10), tally = count(state ?? { day: "", today: 0, yesterday: 0 }, day, 0);
    const remaining = BING_DAY - tally.today;
    if (remaining <= 0) return Date.parse(day) + 86400_000;
    const ix = await this.index().catch(() => null);
    if (!ix) return Date.now() + 3600_000;
    const [saved, dates] = await Promise.all([this.#lines("bing/told"), bingAnswerDates((url, init) => this.env.SITE.fetch(url, init))]);
    const told = new Set(saved), accepted = state?.accepted ?? {};
    // Earlier deployments kept only paths. Use their last successful submission
    // date once, so an upgrade alone never resubmits unchanged answers.
    if (!state?.accepted) for (const path of told) if (["/", "/auto-apply", "/map", "/about", "/pricing", "/guides"].includes(path) || path.startsWith("/guides/"))
      accepted[path] = state?.last?.slice(0, 10) ?? day;
    const research = [...statisticsPaths(ix), ...reportPaths(this.#weeks(ix)).map(([path]) => path)];
    const lists = listsForBing(ix, told, dates, accepted, research);
    const answer = await tellBing(lists.slice(0, remaining), key), due = Date.now() + answer.wait;
    if (answer.done) {
      const previous = told.size;
      for (const path of lists.slice(0, answer.done)) {
        told.add(path);
        if (resultPages.includes(path)) accepted[path] = resultRevision;
        else if (internationalPages.includes(path)) accepted[path] = internationalRevision;
        else if (dates?.[path]) accepted[path] = dates[path];
      }
      if (previous !== told.size) await this.#keepLines("bing/told", [...told]);
    }
    this.#tell({ ...state, ...count(tally, day, answer.done), sent: told.size, queued: told.size + lists.length - answer.done, listed: ix.head.version, accepted,
      ...(answer.done ? { last: new Date().toISOString() } : {}), failed: answer.failed ?? (dates ? undefined : "Static sitemap unavailable"), due }, "bing");
    return due;
  }
  /** Bing's own figures for the admin, read again after an hour. An older copy stays when Bing does not answer. */
  async #bingDays() {
    const key = this.env.BING_WEBMASTER, kept = this.#head<{ at: number; days: BingDay[] }>("bing/days");
    if (!key || (kept && Date.now() - kept.at < 3600_000)) return kept?.days ?? null;
    const days = await bingDays(key);
    if (days) this.#sql.exec("INSERT OR REPLACE INTO heads VALUES(?,?)", "bing/days", JSON.stringify({ at: Date.now(), days }));
    return days ?? kept?.days ?? null;
  }
  async record(id: string) {
    const ix = await this.index(), row = ix?.find(id);
    return ix && row !== undefined && row !== null ? { ix, row, record: await this.#stored(ix, row) } : null;
  }
  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url), path = url.pathname;
    try {
      if (path.startsWith("/build/lists/") || path.startsWith("/portion/")) return await this.#lists(req, path);
      if (path.startsWith("/private/") || path.startsWith("/build/")) return await this.#write(req, path);
      const ix = await this.index(), full = req.headers.get(PASS) === "1";
      if (path === "/status") return json(ix ? { version: ix.head.version, at: new Date(ix.head.at * 1000).toISOString(), roles: ix.head.roles, wide: ix.head.roles - ix.head.catalogue.length, ...ix.directoryTotals, employers: ix.employers, older: ix.head.older ?? 0, pages: ix.pages.size, salaries: ix.salaries.size, announced: this.#announced("announce"), google: this.#announced("google"), bing: this.#announced("bing"), next: await this.ctx.storage.getAlarm(), assistants: this.#count("assistants"), built: this.#count("pages"), budgets, crawlers: Object.fromEntries(CRAWLERS.map(([name, , pages]) => [name, { ...this.#count(`pages/${name}`), share: pages }])) } : { roles: 0 });
      if (path === "/report") return json({ arrivals: this.#head("arrivals") ?? {}, bing: this.#announced("bing"), google: this.#announced("google"), assistants: this.#count("assistants"), bingDays: await this.#bingDays() });
      // The site falls back to its own Directory while there is no index here.
      if (!ix) return new Response("No index yet", { status: 503, headers: { ...open, "Retry-After": "300", "Cache-Control": "no-store" } });
      if (path.startsWith("/job")) {
        const used = this.#count("pages").today, group = tier(path, req.headers.get(CRAWLER), req.headers.has(NAVIGATION));
        const pause = used >= budgets.all ? "all" : used >= budgets[group] ? group : "";
        if (pause) return new Response("Enough for today", { status: 503, headers: { ...open, [REST]: pause, [LIMITS]: limits, "Cache-Control": "no-store" } });
        const by = CRAWLERS.find(([name]) => name === req.headers.get(CRAWLER));
        if (by) {
          const [name, , share] = by;
          if (this.#count(`pages/${name}`).today >= share)
            return new Response("Enough for today", { status: 503, headers: { ...open, [REST]: name, [LIMITS]: limits, "Cache-Control": "no-store" } });
          this.#count(`pages/${name}`, 1);
        }
        this.#count("pages", 1);
        const from = req.headers.get(FROM);
        if (from) this.#arrived(from);
      }
      if (path === "/mcp" && req.method === "POST") {
        if (this.#count("assistants").today >= EACH_DAY) return refused(429, "EzJobs has answered its share of questions for today. Search at " + site, { "Retry-After": "3600" });
        const reply = await assistant(ix, await req.text(), req.headers, (row) => this.#stored(ix, row));
        if (reply.used) this.#count("assistants", 1);
        return new Response(reply.body === undefined ? null : JSON.stringify(reply.body), { status: reply.status, headers: { ...anyone, ...(reply.body === undefined ? {} : { "Content-Type": "application/json" }) } });
      }
      if (path === "/mcp") return new Response(connectPage(ix), { headers: { "Content-Type": "text/html; charset=utf-8", "X-Content-Type-Options": "nosniff", "Cache-Control": "no-store" } });
      if (path === "/places") return new Response(JSON.stringify(placeList(ix)), { headers: { ...answerCache(1800), "Cache-Control": "public, max-age=300" } });
      if (path === "/front") return new Response(JSON.stringify(front(ix)), { headers: answerCache(1800) });
      if (path === "/atlas") {
        const body = atlasCounts(ix, url.searchParams);
        if (!body) return json({ error: "Check the search options." }, 400);
        return new Response(JSON.stringify(body), { headers: answerCache(300) });
      }
      if (path === "/roles" && url.searchParams.has("ids")) {
        let ids: unknown;
        try { ids = JSON.parse(url.searchParams.get("ids")!); } catch { ids = null; }
        if (!Array.isArray(ids) || ids.length > 20 || ids.some((id) => typeof id !== "string" || !indexId.test(id))) return json({ error: "Check the search options." }, 400);
        const found = [];
        for (const id of ids as string[]) { const r = await this.record(id); if (r?.record) found.push(publicRole(r.ix, r.row, r.record, full)); }
        return new Response(JSON.stringify(found), { headers: answerCache(300) });
      }
      if (path === "/roles") {
        const filter = searchFilter(ix, url.searchParams);
        if (!filter) return json({ error: "Check the search options." }, 400);
        const body = await roleList(ix, filter, url.searchParams, async (rows) => { const out = new Map<number, RecordRow>(); for (const i of rows) { const r = ix.isWide(i) ? await this.#stored(ix, i) : null; if (r) out.set(i, r); } return out; }, full);
        if (!body) return json({ error: "Check the search options." }, 400);
        return new Response(JSON.stringify(body), { headers: answerCache(300) });
      }
      if (path.startsWith("/role/")) {
        const r = await this.record(path.slice(6));
        return r?.record ? new Response(JSON.stringify(publicRole(r.ix, r.row, r.record, full)), { headers: answerCache(600) }) : json({ error: "This posting is no longer available." }, 404);
      }
      if (path.startsWith("/job/")) {
        const id = path.slice(5), wide = indexId.test(id), row = wide ? ix.find(id) : ix.findLive(id), record = row === null ? null : await this.#stored(ix, row);
        if (row !== null && record) return new Response(rolePage(ix, row, record), { headers: { "Content-Type": "text/html; charset=utf-8", "X-Content-Type-Options": "nosniff", ...(wide && !indexableRole(ix, row, record) ? { "X-Robots-Tag": "noindex" } : {}), ...roleCache } });
        // The site writes the page of a free role, of one this index has not seen yet and of one without a preview here.
        if (!wide) return new Response("Ask the site", { status: 503, headers: { ...open, "x-ask-site": "1", "Cache-Control": "no-store" } });
      }
      const file = /^\/jobs-sitemap(?:-(\d+))?\.xml$/.exec(path), body = file ? sitemap(ix, file[1] === undefined ? undefined : Number(file[1]), reportPaths(this.#weeks(ix))) : path === REPORT || path.startsWith(REPORT + "/") ? reports(ix, this.#weeks(ix), path) : render(ix, path);
      const sheet = /^\/jobs\/statistics\/[a-z0-9-]+\/csv$/.test(path);
      const headers = { "Content-Type": file ? "application/xml; charset=utf-8" : sheet ? "text/csv; charset=utf-8" : "text/html; charset=utf-8", ...(sheet ? { "X-Robots-Tag": "noindex" } : {}), "X-Content-Type-Options": "nosniff", "X-EzJobs-Version": ix.head.version };
      const instead = body || file || sheet ? null : nearest(ix, path);
      if (instead) return new Response(null, { status: 302, headers: { Location: site + instead, "X-EzJobs-Version": ix.head.version, ...keep(HOUR, HOUR, DAY), "Cache-Control": "public, max-age=0", "Vercel-CDN-Cache-Control": "public, s-maxage=600" } });
      // Partitions can move or reappear at publication. Expire them with the root,
      // even when they were first requested at different times within the hour.
      const sitemapCache = file && keep(HOUR - Math.floor(Date.now() / 1000) % HOUR, 0, body ? 3 * DAY : 0);
      if (!body) return new Response(directoryNotice("/jobs", false), { status: 404, headers: { ...headers, "Content-Type": "text/html; charset=utf-8", "X-Robots-Tag": "noindex", ...(sitemapCache ?? keep(HOUR, HOUR, DAY)), "Cache-Control": "public, max-age=0", "Vercel-CDN-Cache-Control": "public, s-maxage=600" } });
      return new Response(body, { headers: { ...headers, ...pageCache, ...sitemapCache } });
    } catch (error) {
      console.warn(JSON.stringify({ event: "index_failure", path: path.slice(0, 80), message: (error as Error).message.slice(0, 120) }));
      return new Response("Unavailable", { status: 503, headers: { ...open, "Retry-After": "60", "Cache-Control": "no-store" } });
    }
  }
  // A separate object holds only public HTML. The edge never forwards an
  // incoming /portion request. All /build requests require the builder identity.
  async #lists(req: Request, path: string): Promise<Response> {
    const upload = req.method === "PUT" ? await req.arrayBuffer() : null;
    const next = req.method === "POST" ? await req.json() as Release : null;
    const active = this.#head<Release>("active");
    const serve = /^\/portion\/(\d{1,3})$/.exec(path);
    if (serve) {
      const ttl = active && secondsLeft(active.at);
      if (!active || !ttl) return json(null, 404);
      const file = this.#sql.exec<{ data: ArrayBuffer }>("SELECT data FROM parts WHERE name='html' AND version=? AND part=?",
        active.version, Number(serve[1])).toArray()[0];
      return file ? new Response(file.data, { headers: {
        "X-EzJobs-Version": active.version, "X-EzJobs-Snapshot": String(active.at),
        "Content-Type": "application/octet-stream", "Cache-Control": "public, max-age=" + Math.min(4 * HOUR, ttl),
      } }) : json(null, 404);
    }
    if (path === "/build/lists/status" && req.method === "GET") return json(active);
    const pending = this.#head<Release>("pending");
    const part = /^\/build\/lists\/([0-9a-f]{16})\/(\d{1,3})$/.exec(path);
    if (part && upload) {
      const n = Number(part[2]), file = upload;
      if (!pending || pending.version !== part[1] || n >= listParts || !secondsLeft(pending.at)) return json(null, 409);
      const count = directory(new Uint8Array(file), n).size;
      this.#sql.exec("INSERT OR REPLACE INTO html_files VALUES(?,?,?,?)", n, file.byteLength, count, pending.version);
      this.#sql.exec("INSERT OR REPLACE INTO parts VALUES('html',?,?,?)", pending.version, n, file);
      return json({ count });
    }
    if (!next) return json(null, 405);
    if (!/^[a-f0-9]{16}$/.test(next.version) || !secondsLeft(next.at) || !Number.isSafeInteger(next.pages) ||
        next.pages < 1 || next.bytes < 1 || next.bytes > maxBytes || !Number.isSafeInteger(next.bytes)) return json(null, 400);
    if (next.version === active?.version) return json(active);
    if (active && (active.at >= next.at || next.pages < active.pages * 0.75)) return json(null, 409);
    if (path === "/build/lists/start") {
      this.#sql.exec("CREATE TABLE IF NOT EXISTS html_files(part INTEGER PRIMARY KEY, bytes INTEGER, pages INTEGER, version TEXT)");
      this.#sql.exec("DELETE FROM html_files");
      this.#sql.exec("DELETE FROM parts WHERE name='html' AND version<>?", active?.version ?? "");
      this.#sql.exec("INSERT OR REPLACE INTO heads VALUES('pending',?)", JSON.stringify(next));
      return json(next);
    }
    if (path !== "/build/lists/commit" || !pending || pending.version !== next.version) return json(null, 409);
    const stored = this.#sql.exec<{ n: number; bytes: number; pages: number }>(
      "SELECT count(*) n, sum(bytes) bytes, sum(pages) pages FROM html_files WHERE version=?", pending.version).one();
    if (stored.n !== listParts || stored.bytes !== pending.bytes || stored.pages !== pending.pages) return json(null, 409);
    this.#sql.exec("INSERT OR REPLACE INTO heads VALUES('active',?)", JSON.stringify(pending));
    this.#sql.exec("DELETE FROM heads WHERE name='pending'");
    this.#sql.exec("DELETE FROM parts WHERE name='html' AND version<>?", pending.version);
    return json(pending);
  }
  async #write(req: Request, path: string): Promise<Response> {
    const part = PART.exec(path);
    if (part) {
      const [, name, version, n] = part;
      if (req.method === "GET") { const row = this.#sql.exec<{ data: ArrayBuffer }>("SELECT data FROM parts WHERE name=? AND version=? AND part=?", name, version, Number(n)).toArray()[0]; return row ? new Response(row.data) : json({ error: "Missing" }, 404); }
      if (req.method !== "PUT") return json({ error: "Invalid method" }, 405);
      const data = await req.arrayBuffer();
      if (!data.byteLength || data.byteLength > 1_900_000) return json({ error: "Invalid part" }, 400);
      this.#sql.exec("INSERT OR REPLACE INTO parts VALUES(?,?,?,?)", name, version, Number(n), data);
      return json({ ok: true });
    }
    const named = /^\/(private\/[a-z0-9-]{1,60})$/.exec(path)?.[1];
    if (named && req.method === "GET") { const head = this.#head(named); return head ? json(head) : json({ error: "Missing" }, 404); }
    if (named && req.method === "PUT") {
      const { parts, version } = (await req.json()) as { parts: number; version: string };
      const have = this.#sql.exec<{ n: number }>("SELECT count(*) n FROM parts WHERE name=? AND version=?", named, version).one().n;
      if (have !== parts) return json({ error: "Incomplete" }, 409);
      this.#sql.exec("INSERT OR REPLACE INTO heads VALUES(?,?)", named, JSON.stringify({ parts, version }));
      // Only this name's older copies go. The new one is complete by now.
      this.#sql.exec("DELETE FROM parts WHERE name=? AND version<>?", named, version);
      return json({ ok: true });
    }
    if (path === "/build/packs" && req.method === "PUT") {
      const data = await req.arrayBuffer(), view = new DataView(data);
      let packs = 0;
      for (let at = 0; at < data.byteLength; ) { const bucket = view.getUint32(at, true), size = view.getUint32(at + 4, true); this.#sql.exec("INSERT OR REPLACE INTO packs VALUES(?,?)", bucket, data.slice(at + 8, at + 8 + size)); at += 8 + size; packs++; }
      return json({ packs });
    }
    if (path === "/build/commit" && req.method === "POST") {
      const next = (await req.json()) as { version: string; parts: number; roles: number };
      const have = this.#sql.exec<{ n: number }>("SELECT count(*) n FROM parts WHERE name='build/index' AND version=?", next.version).one().n;
      if (have !== next.parts) return json({ error: "Incomplete" }, 409);
      // Two whole indexes may not fit in memory together. Requests wait a moment while the old one is let go and
      // the new one opened. The switch is saved first: an object that runs out of room on the way starts again with
      // only the new file, and the builder's next try finds it open. A file that does not load is put back.
      const now = this.#head<{ version: string; before?: string }>("build"), before = now?.version === next.version ? now.before : now?.version;
      const turn = (head: object) => this.#sql.exec("INSERT OR REPLACE INTO heads VALUES('build',?)", JSON.stringify(head));
      // Until the first notice is planned, only the job pages already live count as announced. Lists and salary pages are named once.
      const known = this.#head("announce") ? [] : await this.index().then((old) => (old ? publicAddresses(old).filter((path) => path.startsWith("/job/")) : []), () => []);
      const ix = await this.ctx.blockConcurrencyWhile(async () => {
        this.#index = undefined;
        turn({ ...next, before });
        await this.ctx.storage.sync();
        const opened = await this.#load(next.version).catch(() => null);
        if (!opened || opened.head.roles !== next.roles) { if (before) turn({ version: before }); return null; }
        this.#index = Promise.resolve(opened);
        return opened;
      });
      if (!ix) return json({ error: "Unreadable index" }, 422);
      this.#sql.exec("DELETE FROM parts WHERE name='build/index' AND version<>? AND version<>?", next.version, before ?? "");
      try { this.#report(ix); } catch (error) { console.warn(JSON.stringify({ event: "report_failure", message: (error as Error).message.slice(0, 120) })); }
      // Telling search engines never decides whether an index counts as published.
      await this.#plan(ix, known).catch((error) => console.warn(JSON.stringify({ event: "announce_failure", message: (error as Error).message.slice(0, 120) })));
      return json({ ok: true, roles: ix.head.roles, pages: ix.pages.size });
    }
    return json({ error: "Not found" }, 404);
  }
}
