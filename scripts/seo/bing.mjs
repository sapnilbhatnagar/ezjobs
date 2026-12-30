// Local operator check. The only optional write is one refresh of the already
// registered, validated main sitemap when Bing still lists fewer addresses.
import { setTimeout as delay } from "node:timers/promises";
import { internationalPairs, internationalRevision, resultPages, resultRevision } from "../../shared/searchPilot.ts";
import { readFile } from "node:fs/promises";
import { site } from "../../shared/marketing.ts";
import { guideDates } from "./guideDiscovery.ts";
import { bingDate as date, bingDiagnostics, bingEdge, trialPage } from "./bingDiagnostics.ts";

const args = process.argv.slice(2);
if (args.length > 1 || (args.length && !["--edge", "--trial", "--international", "--refresh-static"].includes(args[0])))
  throw Error("Usage: node scripts/seo/bing.mjs [--edge | --trial | --international | --refresh-static]");
const token = args[0] === "--edge" ? process.env.CLOUDFLARE_ANALYTICS_TOKEN : undefined;
if (args[0] === "--edge" && !token) throw Error("Set CLOUDFLARE_ANALYTICS_TOKEN locally for --edge");

const key = process.env.BING_WEBMASTER_KEY;
if (!key) throw Error("Set BING_WEBMASTER_KEY locally");
const feedUrl = site + "/sitemap.xml", siteUrl = site + "/";
const options = () => ({ redirect: "error", signal: AbortSignal.timeout(12000) });

async function bing(method, page) {
  const url = new URL("https://ssl.bing.com/webmaster/api.svc/json/" + method);
  url.searchParams.set("apikey", key);
  if (method === "GetUrlInfo") url.searchParams.set("url", page);
  const init = options();
  if (method === "SubmitFeed") {
    init.method = "POST";
    init.headers = { "Content-Type": "application/json; charset=utf-8" };
    init.body = JSON.stringify({ siteUrl, feedUrl });
  } else url.searchParams.set("siteUrl", siteUrl);
  // Never expose a request URL or the raw Bing response in logs.
  try {
    const response = await fetch(url, init);
    if (!response.ok) return Promise.reject(Error(method + " HTTP " + response.status));
    const body = await response.json();
    if (body && "d" in body && !("ErrorCode" in body)) {
      if (method === "SubmitFeed" || method === "GetUrlSubmissionQuota") return body.d;
      if (method === "GetUrlInfo" && body.d?.Url === page) return body.d;
      if (Array.isArray(body.d) && body.d.every(row => row && typeof row === "object" && !Array.isArray(row)))
        return body.d;
    }
  } catch { /* Only the method is safe to log. */ }
  throw Error("No valid response from Bing for " + method);
}

async function staticSitemap() {
  try {
    const response = await fetch(feedUrl, options());
    if (response.ok) {
      const xml = await response.text();
      return { xml, live: guideDates(xml) };
    }
  } catch { /* The failed fetch or validation may contain an address. */ }
  throw Error("Could not read and validate the public sitemap");
}

const { xml, live } = await staticSitemap();
const [feeds, crawls, issues, quota, traffic, edge] = await Promise.all([
  bing("GetFeeds"), bing("GetCrawlStats"), bing("GetCrawlIssues"),
  bing("GetUrlSubmissionQuota").catch(() => null),
  bing("GetRankAndTrafficStats").catch(() => []),
  token ? bingEdge(token) : undefined,
]);
const main = feeds.find(item => item.Url === feedUrl);
async function trial(international) {
  const stats = await bing("GetPageStats");
  const guide = "/guides/visa-sponsorship-jobs-london";
  const targets = international
    ? internationalPairs.flatMap(([revised, comparison], i) => [
      { path: revised, revision: internationalRevision, pair: i + 1, group: "revised" },
      { path: comparison, revision: null, pair: i + 1, group: "comparison" },
    ])
    : [...resultPages, guide, "/jobs/united-kingdom/london/visa-sponsorship"].map(path => ({
      path, revision: path === guide ? live.get(guide) : resultPages.includes(path) ? resultRevision : null,
    }));
  const pages = [];
  for (const { path, revision, ...group } of targets) {
    // A burst of ten URL lookups previously caused Bing to refuse further reads.
    if (pages.length) await delay(7000);
    const info = await bing("GetUrlInfo", site + path);
    pages.push({ ...group, ...trialPage(path, revision, info, stats) });
  }
  return pages;
}
const trialPages = ["--trial", "--international"].includes(args[0]) ? await trial(args[0] === "--international") : undefined;
console.log(JSON.stringify({ staticUrls: live.size, trialPages, ...bingDiagnostics(feeds, crawls, issues, quota, key, traffic), edge }, null, 2));
if (process.argv.includes("--refresh-static")) {
  const today = new Date().toISOString().slice(0, 10);
  if (main?.Status !== "Success" || !Number.isInteger(main.UrlCount) || !date(main.Submitted) || !date(main.LastCrawled))
    throw Error("Inspect Bing's sitemap report before refreshing");
  if (main.UrlCount >= live.size || date(main.Submitted) >= today || date(main.LastCrawled) >= today ||
      date(main.Submitted) > date(main.LastCrawled)) {
    console.log("No refresh needed or already pending.");
  } else {
    if (xml !== await readFile(new URL("../../dist/sitemap.xml", import.meta.url), "utf8"))
      throw Error("Live sitemap differs from the build");
    if (await bing("SubmitFeed") !== null) throw Error("Unconfirmed sitemap refresh");
    console.log("Bing accepted the static sitemap refresh request. Check GetFeeds after recrawl.");
  }
}
