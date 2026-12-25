import { guidePaths } from "../../shared/analytics.ts";
import { site } from "../../shared/marketing.ts";

// This also runs in GitHub's daily check without an npm install.
export function guideDates(xml: string, today = new Date().toISOString().slice(0, 10)) {
  if (!xml.trimEnd().endsWith("</urlset>")) throw Error("Incomplete main sitemap");
  const dates = new Map<string, string>();
  for (const [, entry] of xml.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
    const url = entry.match(/<loc>([^<]+)<\/loc>/)?.[1];
    if (!url?.startsWith(site + "/")) throw Error("Unexpected main sitemap address");
    const path = url.slice(site.length);
    if (dates.has(path)) throw Error("Duplicate sitemap page " + path);
    dates.set(path, entry.match(/<lastmod>([^<]+)<\/lastmod>/)?.[1] ?? "");
  }
  for (const path of ["/guides", ...guidePaths]) {
    const date = dates.get(path);
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date > today || !Number.isFinite(Date.parse(date)) ||
        new Date(date).toISOString().slice(0, 10) !== date) throw Error("Missing guide or invalid sitemap date " + path);
  }
  return dates;
}

export function checkGuideLinks(document: string, source: "/" | "/guides" | "/llms.txt") {
  for (const path of guidePaths) {
    if (!document.includes(source === "/llms.txt" ? "(" + site + path + ")" : 'href="' + path + '"'))
      throw Error(source + " missing link to " + path);
  }
}

export function checkGuideArticle(html: string, path: string, modified: string) {
  const data = html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)?.[1];
  let article;
  try {
    article = JSON.parse(data ?? "")["@graph"].find((node: Record<string, unknown>) => node["@type"] === "Article");
  } catch { throw Error(path + " missing article data"); }
  if (article?.mainEntityOfPage !== site + path || article.dateModified !== modified ||
      !html.includes('<time datetime="' + modified + '">') || !article.headline || !article.abstract ||
      !/<article\b/.test(html) || !/<h2\b/.test(html)) throw Error(path + " inconsistent guide text, source or date");
}
