import { guidePaths } from "../shared/analytics.ts";
import { pilotPaths } from "../shared/searchPilot.ts";

const host = "www.ezjobs.company";
const origin = "https://" + host;
const key = "481407189f7e4325845d303a1b2652a0";
export const batchLimit = 10000;
const pages = new Set(["/", "/map", "/about", "/auto-apply", "/pricing", "/guides", "/jobs", ...guidePaths, ...pilotPaths]);

export async function notifyIndexNow(urlList: string[]) {
  if (!urlList.length || urlList.length > batchLimit || urlList.some(url =>
    !url.startsWith(origin + "/") || !(pages.has(url.slice(origin.length)) ||
      /^https:\/\/www\.ezjobs\.company\/jobs?(?:\/[a-z0-9-]+)*$/.test(url))
  )) throw Error("Invalid URL batch");
  const response = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST", redirect: "error",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host, key, urlList }),
    signal: AbortSignal.timeout(5500),
  });
  if (![200, 202].includes(response.status)) throw Error("IndexNow HTTP " + response.status);
  return response.status;
}

async function readPublic(path: string) {
  const response = await fetch(origin + path, { redirect: "error", signal: AbortSignal.timeout(5000) });
  if (response.status !== 200 || blocksSearchPreview(response.headers.get("x-robots-tag")))
    throw Error("Public resource unavailable");
  return response.text();
}

export async function verifyKey() {
  if ((await readPublic("/" + key + ".txt")).trim() !== key) throw Error("Ownership file unavailable");
}

// max-snippet:0 also removes the text preview from Google Search.
export function blocksSearchPreview(value: string | null) {
  return /\b(?:none|noindex|nosnippet|max-snippet\s*:\s*0)\b/i.test(value ?? "");
}

// Only directives for crawlers affect discovery. Descriptions can use words like "none".
export function blockedForSearch(html: string) {
  for (const [tag] of html.matchAll(/<meta\s[^>]*>/gi)) {
    if (!/\sname\s*=\s*["']?(?:robots|googlebot|bingbot|oai-searchbot|chatgpt-user|claude-searchbot|perplexitybot)(?=["'\s/>])/i.test(tag)) continue;
    const content = /\scontent\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(tag);
    if (content && blocksSearchPreview(content[1] ?? content[2] ?? content[3])) return true;
  }
  return false;
}

// A single deliberate admin action. Never fetch user-supplied URLs or forward credentials.
export async function notifyPage(path: unknown) {
  if (typeof path !== "string" || !pages.has(path)) return null;
  const [html] = await Promise.all([readPublic(path), verifyKey()]);
  if (!html.includes(`rel="canonical" href="${origin + path}"`) ||
      blockedForSearch(html) || !/<h1[ >]/.test(html))
    throw Error("Review public page");
  return notifyIndexNow([origin + path]);
}

export function directoryChanges(old: string[], urls: string[]) {
  const previous = new Set(old), current = new Set(urls);
  if (previous.size !== old.length || current.size !== urls.length ||
      [...old, ...urls].some(url => typeof url !== "string" || !/^https:\/\/www\.ezjobs\.company\/jobs?(?:\/[a-z0-9-]+)*$/.test(url)) ||
      !current.has(origin + "/jobs") || !urls.some(url => url.startsWith(origin + "/job/")))
    throw Error("Invalid directory snapshot");
  const added = urls.filter(url => !previous.has(url));
  const removed = old.filter(url => !current.has(url));
  if (removed.length > previous.size * 0.2) throw Error("More than 20% removed. Inspect sitemap health before submission.");
  return { added, removed, current, previous };
}
