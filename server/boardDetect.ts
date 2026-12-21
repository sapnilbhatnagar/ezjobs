import { lookup } from "node:dns/promises";
import type { Provider } from "./atsAdapters.ts";

// Finding an employer's job board from any careers link (22 October 2026). A board link names
// its provider and board directly; a company's own careers page usually embeds or links to it,
// so the page is read once and searched for the same patterns.
export interface Candidate {
  provider: Provider;
  slug: string;
}

const PATTERNS: [Provider, RegExp, (m: RegExpExecArray) => string][] = [
  ["greenhouse", /boards-api\.greenhouse\.io\/v1\/boards\/([A-Za-z0-9_-]+)/g, (m) => m[1]],
  ["greenhouse", /(?:job-)?boards(?:\.eu)?\.greenhouse\.io\/embed\/job_board(?:\/js)?\?for=([A-Za-z0-9_-]+)/g, (m) => m[1]],
  ["greenhouse", /(?:job-)?boards(?:\.eu)?\.greenhouse\.io\/(?!embed\b)([A-Za-z0-9_-]+)/g, (m) => m[1]],
  ["lever", /jobs\.eu\.lever\.co\/([A-Za-z0-9_-]+)/g, (m) => "eu/" + m[1]],
  ["lever", /jobs\.lever\.co\/([A-Za-z0-9_-]+)/g, (m) => m[1]],
  ["ashby", /api\.ashbyhq\.com\/posting-api\/job-board\/([A-Za-z0-9_.-]+)/g, (m) => m[1]],
  ["ashby", /jobs\.ashbyhq\.com\/([A-Za-z0-9_.-]+)/g, (m) => m[1]],
  ["workable", /apply\.workable\.com\/(?:api\/v\d\/widget\/accounts\/)?([A-Za-z0-9_-]+)/g, (m) => m[1]],
  ["smartrecruiters", /(?:careers|jobs)\.smartrecruiters\.com\/([A-Za-z0-9_-]+)/g, (m) => m[1]],
  ["smartrecruiters", /api\.smartrecruiters\.com\/v1\/companies\/([A-Za-z0-9_-]+)/g, (m) => m[1]],
  ["workday", /([a-z0-9-]+)\.(wd\d+)\.myworkdayjobs\.com\/(?:[a-z]{2}-[A-Z]{2}\/)?([A-Za-z0-9_-]+)/g, (m) => `${m[1]}/${m[3]}/${m[2]}`],
  ["recruitee", /\b([a-z0-9-]+)\.recruitee\.com/g, (m) => m[1]],
  ["breezy", /\b([a-z0-9-]+)\.breezy\.hr/g, (m) => m[1]],
  ["teamtailor", /\b([a-z0-9-]+)\.teamtailor\.com/g, (m) => m[1]],
  ["bamboohr", /\b([a-z0-9-]+)\.bamboohr\.com/g, (m) => m[1]],
  ["personio", /\b([a-z0-9-]+)\.jobs\.personio\.(de|com)/g, (m) => (m[2] === "com" ? "com/" : "") + m[1]],
];
// Path words that are part of a provider's site, never a board name.
const NOT_A_BOARD = /^(?:embed|api|v\d|jobs?|js|static|staticfe|assets|images?|www|apply|careers?|search|login|signin|privacy|en|en-us|en-gb|wday|cxs|app|help|support|status|marketplace|partners|resources|cdn|media)$/i;

/** Systems we recognise but cannot read yet, so the admin knows why nothing was found. */
const KNOWN_UNREADABLE: [string, RegExp][] = [
  ["SAP SuccessFactors", /successfactors|sapsf\.com|jobs\.sap\.com/i],
  ["Eightfold", /eightfold\.ai|eightfold/i],
  ["iCIMS", /icims\.com/i],
  ["Oracle Recruiting", /oraclecloud\.com\/hcmUI|taleo\.net/i],
  ["Phenom", /phenompeople|phenom\.com/i],
  ["Avature", /avature\.net/i],
];

export function candidatesFromText(text: string): Candidate[] {
  const found = new Map<string, Candidate>();
  for (const [provider, pattern, slug] of PATTERNS) {
    pattern.lastIndex = 0;
    for (let m = pattern.exec(text); m; m = pattern.exec(text)) {
      const value = slug(m);
      const first = provider === "lever" ? value.replace(/^eu\//, "") : value.split("/")[0];
      if (!value || NOT_A_BOARD.test(first) || (provider === "workday" && NOT_A_BOARD.test(value.split("/")[1] ?? "")))
        continue;
      const key = `${provider}:${value.toLowerCase()}`;
      if (!found.has(key)) found.set(key, { provider, slug: value });
      if (found.size >= 6) return [...found.values()];
    }
  }
  return [...found.values()];
}

/** A Teamtailor careers site on the employer's own domain names Teamtailor in its page, not in
 *  its address; the board is then that host itself. */
export function ownHostCandidates(text: string, url: URL): Candidate[] {
  return /teamtailor/i.test(text) && /<link[^>]+application\/rss\+xml|teamtailor-cdn|Teamtailor/.test(text)
    ? [{ provider: "teamtailor", slug: url.host.toLowerCase() }]
    : [];
}

export const unreadableSystems = (text: string) =>
  KNOWN_UNREADABLE.filter(([, pattern]) => pattern.test(text)).map(([name]) => name);

const PRIVATE = /^(?:10\.|127\.|0\.|169\.254\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.|100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|::1$|f[cd][0-9a-f]{2}:|fe80:|::ffff:(?:10|127|192\.168)\.)/i;

/** Only public https sites: no addresses, no internal names, no private networks behind DNS. */
export async function publicUrl(raw: string): Promise<URL> {
  const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  if (url.protocol === "http:") url.protocol = "https:";
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.port ||
    /^[\d.]+$|:|^\[/.test(url.hostname) ||
    !/\.[a-z]{2,}$/i.test(url.hostname) ||
    /\.(?:local|internal|localhost|lan|home)$/i.test(url.hostname)
  )
    throw Error("invalid_url");
  const addresses = await lookup(url.hostname, { all: true });
  if (!addresses.length || addresses.some((a) => PRIVATE.test(a.address))) throw Error("invalid_url");
  return url;
}

/** Reads a careers page (following at most three redirects, each checked) and returns its text. */
export async function readPage(raw: string): Promise<{ url: URL; text: string }> {
  let url = await publicUrl(raw);
  for (let hop = 0; hop < 4; hop++) {
    const response = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(10000),
      headers: { "User-Agent": "EzJobs/1.0 (employer catalogue)", Accept: "text/html,application/xhtml+xml" },
    });
    const next = response.headers.get("location");
    if (response.status >= 300 && response.status < 400 && next) {
      url = await publicUrl(new URL(next, url).href);
      continue;
    }
    if (!response.ok || !response.body) throw Error("page_unreadable");
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      chunks.push(value);
      if (size > 1_500_000) {
        await reader.cancel();
        break;
      }
    }
    return { url, text: Buffer.concat(chunks).toString("utf8") };
  }
  throw Error("page_unreadable");
}

/** A readable name for the employer from the page, if it says one. */
export function pageName(html: string) {
  const site = /<meta[^>]+property=["']og:site_name["'][^>]+content=["']([^"']{1,120})["']/i.exec(html)?.[1];
  const title = /<title[^>]*>([^<]{1,200})<\/title>/i.exec(html)?.[1];
  const name = (site ?? title ?? "").split(/\s[|\-–—:]\s|\s\|\s/)[0].trim();
  return name
    .replace(/^(?:careers?|jobs?|work)\s+(?:at|with)\s+/i, "")
    .replace(/\s*(?:careers?|jobs?)\s*$/i, "")
    .trim()
    .slice(0, 120);
}
