// Local operator check. The only optional write is one refresh of the already
// registered, validated main sitemap when Bing still lists fewer addresses.
import { readFile } from "node:fs/promises";
import { site } from "../../shared/marketing.ts";
import { guideDates } from "./guideDiscovery.ts";

const key = process.env.BING_WEBMASTER_KEY;
if (!key) throw Error("Set BING_WEBMASTER_KEY locally");
const feedUrl = site + "/sitemap.xml", siteUrl = site + "/";
const options = () => ({ redirect: "error", signal: AbortSignal.timeout(12000) });

async function bing(method) {
  const url = new URL("https://ssl.bing.com/webmaster/api.svc/json/" + method);
  url.searchParams.set("apikey", key);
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
    if (body && "d" in body && !("ErrorCode" in body)) return body.d;
  } catch { /* Only the method is safe to log. */ }
  throw Error("No valid response from Bing for " + method);
}
function date(value) {
  const ms = /\/Date\((\d+)/.exec(value)?.[1];
  return ms ? new Date(Number(ms)).toISOString().slice(0, 10) : null;
}

const response = await fetch(feedUrl, options());
if (!response.ok) throw Error("Main sitemap HTTP " + response.status);
const xml = await response.text(), live = guideDates(xml);
const feeds = await bing("GetFeeds"), main = feeds.find(item => item.Url === feedUrl);
const crawls = await bing("GetCrawlStats"), issues = await bing("GetCrawlIssues");
const last = crawls.filter(row => date(row.Date)).sort((a, b) => date(a.Date).localeCompare(date(b.Date))).at(-1);
console.log({
  staticUrls: live.size,
  feeds: feeds.filter(f => f.Url === feedUrl || f.Url === site + "/jobs-sitemap.xml").map(f => ({
    url: f.Url, status: f.Status, submitted: date(f.Submitted), fetched: date(f.LastCrawled), entries: f.UrlCount,
  })),
  latest: last && { day: date(last.Date), indexed: last.InIndex, crawled: last.CrawledPages, crawlErrors: last.CrawlErrors,
    robots: last.BlockedByRobotsTxt, http4xx: last.Code4xx, http5xx: last.Code5xx },
  urlIssues: issues.length,
});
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
