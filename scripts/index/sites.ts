// Finds an employer's own website, so its real icon can stand beside its roles. Two public sources: the links on its
// careers page, and the official website that Wikidata (CC0) records under exactly that name. An address is kept only
// when it agrees with the employer's name. The wrong icon is worse than initials.
import { setTimeout as delay } from "node:timers/promises";
import { permits } from "./sweep.ts";

export type Siteless = { id: string; name: string; board: string; link: string; lands: string[] };
/** What was found for each employer, and when. An empty site means nothing was found then. */
export type Sites = Record<string, { site: string; at: number }>;
/** Sites a person confirmed, one on each line: "employer = example.com". */
export const reviewedSites = (text: string): Sites => Object.fromEntries(text.split(/\r?\n/).map((l) => l.replace(/#.*$/, "").trim()).filter(Boolean).map((l) => { const [id, site] = l.split(/\s*=\s*/); return [id, { site, at: 0 }]; }));
const DAY = 86400000, UA = "EzJobs/1.0 (employer catalogue)";

/** The part of a host that one organisation registers: careers.example.co.uk gives example.co.uk. */
export function registered(host: string) {
  const parts = host.toLowerCase().split(".");
  return parts.slice(-(parts.length > 2 && parts.at(-1)!.length === 2 && /^(?:com?|org|net|gov|ac|edu|gob|gouv|govt|nhs|sch|ltd|plc|or|ne|go)$/.test(parts.at(-2)!) ? 3 : 2)).join(".");
}
const FORM = /^(?:inc|llc|llp|lp|ltd|limited|plc|gmbh|mbh|ag|kg|kgaa|se|sa|sas|sarl|spa|srl|nv|bv|ab|as|asa|oy|oyj|aps|pty|pte|co|corp|corporation|company|companies|group|groupe|gruppe|holdings?|the|and|of|de|international|global|worldwide|usa|us|uk|emea|europe|careers|jobs)$/;
const TAIL = /^(?:co|corp|company|group|gruppe|inc|llc|ltd|plc|global|international|intl|usa|us|uk|eu|hq|online|web|careers|jobs|tech|technologies|digital|health|hospital|clinic|care|energy|bank|foods?|law|legal|labs?|ai|app|software|systems|solutions|services|consulting|partners|studios?|media|homes|hotels|gov|ny|nyc)$/;
const REGION = /(?:,?\s+(?:US|USA|UK|Global|Group|Inc\.?|LLC|Ltd\.?|Limited|PLC|Corp\.?|Corporation|Company|International|United States|Netherlands|Germany|France|Ireland|Europe))+$/i;
const wordsOf = (name: string) => name.replace(/&/g, " and ").normalize("NFKD").replace(/[\u0300-\u036f'’.]/g, "").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

/** How well an address fits a name. 3: it is the name. 2: it is the name shortened, or with a common ending. 1: it adds
 *  words of its own, which only the employer's own page can vouch for. 0: it says something else. */
export function agrees(site: string, name: string): 0 | 1 | 2 | 3 {
  const label = registered(site).split(".")[0].replaceAll("-", ""), words = wordsOf(name), core = words.filter((w) => !FORM.test(w));
  const whole = words.join(""), short = (core.length ? core : words).join(""), bare = words.filter((w) => w !== "and").join("");
  if ([whole, short, bare].includes(label)) return 3;
  // A brand's own ending, as in global.canon.
  if (short.length >= 5 && site.toLowerCase().endsWith("." + short)) return 3;
  // The name is an address itself, as in "Order.co".
  if (name.trim().toLowerCase().replace(/\s+/g, "") === registered(site)) return 3;
  if (short.length >= 3 && label.startsWith(short) && TAIL.test(label.slice(short.length))) return 2;
  // The first words of the name, whole: "suffolk" for Suffolk County Council, never "cotton" for Cottonwood.
  if (label.length >= 3 && [words, core].some((w) => w.some((_, i) => w.slice(0, i + 1).join("") === label))) return 2;
  const initials = [words, core, words.filter((w) => w !== "and")].map((w) => w.map((x) => x[0]).join("")).filter((i) => i.length >= 3);
  if (initials.some((i) => label === i || (label.startsWith(i) && TAIL.test(label.slice(i.length))))) return 2;
  return short.length >= 5 && label.startsWith(short) ? 1 : 0;
}

// Every careers page links to these. None of them is the employer.
const SHARED = /(?:^|\.)(?:pinpointhq|teamtailor|teamtailor-cdn|smartrecruiters|smrtr|google|googletagmanager|googleapis|gstatic|cloudfront|cloudinary|cloudflare|amazonaws|linkedin|facebook|twitter|x|instagram|youtube|youtu|tiktok|vimeo|w3|schema|apple|onetrust|cookiebot|glassdoor|indeed|kununu|xing|spotify|whatsapp|threads|wistia|bsky|typekit|example)\.[a-z.]{2,6}$/;
/** The linked site that fits the name best, then the one linked most often. */
export function linkedSite(html: string, name: string) {
  const seen = new Map<string, number>();
  for (const [, host] of html.matchAll(/https?:(?:\\?\/){2}([a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,})/gi)) if (!SHARED.test(host.toLowerCase())) { const site = registered(host); seen.set(site, (seen.get(site) ?? 0) + 1); }
  return [...seen].map(([site, n]) => ({ site, n, fit: agrees(site, name) })).filter((s) => s.fit).sort((a, b) => b.fit - a.fit || b.n - a.n)[0]?.site ?? "";
}

/** The page of each hiring system that links to the employer's own site. */
const homes: Record<string, (slug: string, link: string) => string> = {
  smartrecruiters: (slug) => "https://careers.smartrecruiters.com/" + encodeURIComponent(slug),
  pinpoint: (_, link) => new URL(link).origin + "/en",
  teamtailor: (_, link) => new URL(link).origin + "/",
};
const read = async (url: string) => { const res = await fetch(url, { signal: AbortSignal.timeout(15000), headers: { "User-Agent": UA, Accept: "text/html" } }); return { status: res.status, text: res.ok ? await res.text() : "" }; };

type Found = { name: { value: string }; site: { value: string }; land?: { value: string }; staff?: { value: string } };
const LANGUAGE: Record<string, string> = { DE: "de", AT: "de", CH: "de", FR: "fr", BE: "fr", NL: "nl", ES: "es", MX: "es", IT: "it", PT: "pt", BR: "pt", SE: "sv", DK: "da", NO: "nb", FI: "fi", PL: "pl" };
/** The names under which Wikidata may record one organisation: "CBRE" is "CBRE Group" there, "ASSA ABLOY" is "Assa Abloy". */
export function labelsOf(name: string) {
  const cased = (n: string) => (n === n.toUpperCase() && /[A-Z]{3}/.test(n) ? n.toLowerCase().replace(/(^|[\s/&-])([a-z])/g, (_, a, b) => a + b.toUpperCase()) : n);
  const short = name.replace(/\s*\([^)]*\)\s*$/, "").replace(REGION, "").trim(), bases = [...new Set([name, cased(name), ...(short.length > 3 ? [short, cased(short)] : [])])].filter((n) => n.length > 1);
  return { bases, more: bases.flatMap((n) => ["The " + n, "The " + n + " Corporation", ...["Group", "Inc.", "Corporation", "Company", "Industries", "Holdings", "International", "plc"].map((end) => n + " " + end)]) };
}
// Two-letter endings that companies everywhere use.
const OPEN = /\.(?:ai|co|io|me|tv|eu|gg|sh|so|to|fm|ly|vc|cc|is|it|app)$/;
/** Wikidata's answer for one employer. The organisation hires in the same country, is large, or is alone in owning the exact address. */
export function recordedSite(rows: Found[], e: Pick<Siteless, "name" | "lands">) {
  const options = new Map<string, { site: string; fit: number; staff: number; here: boolean }>(), namesakes = new Set<string>();
  for (const row of rows) {
    let host: string;
    try { host = new URL(row.site.value).hostname.toLowerCase().replace(/^www\./, ""); } catch { continue; }
    const staff = Number(row.staff?.value) || 0, letters = wordsOf(e.name).filter((w) => !FORM.test(w)), pair = staff >= 10000 && letters.length > 1 && registered(host).startsWith(letters.map((w) => w[0]).join("") + ".");
    // Two initials say little, unless the organisation is very large: ti.com for Texas Instruments.
    const said = agrees(host, e.name), land = /\.([a-z]{2})$/.exec(host)?.[1].toUpperCase().replace("UK", "GB");
    if (row.land && e.lands.includes(row.land.value) && (!row.name.value || row.name.value === e.name)) namesakes.add(registered(host));
    if (land && !OPEN.test(host) && !e.lands.includes(land)) continue;
    const fit = said >= 2 ? said : pair ? 2 : 0, site = host.endsWith(".com") || !agrees(host, e.name) || agrees(registered(host), e.name) ? registered(host) : host;
    if (!fit) continue;
    const old = options.get(site), here = !!row.land && e.lands.includes(row.land.value);
    options.set(site, { site, fit, staff: Math.max(staff, old?.staff ?? 0), here: here || !!old?.here });
  }
  const all = [...options.values()], exact = all.filter((o) => o.fit === 3), core = wordsOf(e.name).filter((w) => !FORM.test(w)).join("");
  // Many organisations share a short set of initials.
  if (core.length <= 4 && (all.length > 1 || all.some((o) => o.fit < 3 && o.staff < 1000))) return "";
  // Several colleges, hospitals and councils in one country can share a name.
  const best = all.filter((o) => (o.fit === 3 || namesakes.size < 2 || o.staff >= 10000) && (o.here || o.staff >= 1000 || (exact.length === 1 && o.fit === 3 && o.site.endsWith(".com"))))
    .sort((a, b) => b.fit - a.fit || b.staff - a.staff || Number(b.site.endsWith(".com")) - Number(a.site.endsWith(".com")))[0];
  return best && !all.some((o) => o.fit > best.fit) ? best.site : "";
}
async function recorded(batch: Siteless[]) {
  const wanted = new Set<string>();
  for (const e of batch) { const { bases, more } = labelsOf(e.name); for (const n of [...bases, ...more]) wanted.add(JSON.stringify(n) + "@en"); for (const l of new Set(e.lands.map((c) => LANGUAGE[c]).filter(Boolean))) for (const n of bases) wanted.add(JSON.stringify(n) + "@" + l); }
  // An organisation has staff, a head office, an industry, a legal form or an owner. A town, a film or a surname has none.
  const query = `SELECT DISTINCT ?name ?site ?land ?staff WHERE { VALUES ?name { ${[...wanted].join(" ")} } ?item rdfs:label|skos:altLabel ?name; wdt:P856 ?site. FILTER EXISTS { ?item wdt:P1128|wdt:P159|wdt:P452|wdt:P1454|wdt:P749|wdt:P127|wdt:P169 [] } OPTIONAL { ?item wdt:P17/wdt:P297 ?land } OPTIONAL { ?item wdt:P1128 ?staff } }`;
  const res = await fetch("https://query.wikidata.org/sparql", { method: "POST", signal: AbortSignal.timeout(60000), headers: { "User-Agent": UA, Accept: "application/sparql-results+json", "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ query }) });
  if (!res.ok) throw Error("Wikidata " + res.status);
  const by = new Map<string, Found[]>();
  for (const row of ((await res.json()) as { results: { bindings: Found[] } }).results.bindings) { const at = by.get(row.name.value); if (at) at.push(row); else by.set(row.name.value, [row]); }
  return new Map(batch.map((e) => { const { bases, more } = labelsOf(e.name); return [e.id, [...bases, ...more].flatMap((n) => by.get(n) ?? [])]; }));
}

/** Looks up employers not seen before, and the ones without an answer again after 45 days. */
export async function findSites(list: Siteless[], known: Sites, seconds: number, now = Date.now()) {
  const deadline = Date.now() + seconds * 1000, todo = list.filter((e) => !known[e.id] || (!known[e.id].site && now - known[e.id].at > 45 * DAY)), sites: Sites = { ...known }, missed: Siteless[] = [];
  const lanes = new Map<string, Siteless[]>();
  for (const e of todo) { const lane = e.board.split(":")[0], at = lanes.get(lane); if (at) at.push(e); else lanes.set(lane, [e]); }
  const robots = new Map<string, Promise<string>>();
  await Promise.all([...lanes].map(async ([lane, employers]) => {
    const home = homes[lane];
    if (!home) { missed.push(...employers); return; }
    let slot = Date.now(), refusals = 0;
    // Four requests a second to one hiring system. Three refusals in a row end its turn.
    const turn = async () => { slot = Math.max(slot + 250, Date.now()); await delay(slot - Date.now()); };
    await Promise.all(Array.from({ length: 4 }, async () => {
      for (let e = employers.pop(); e; e = employers.pop()) {
        if (Date.now() > deadline || refusals > 2) return;
        try {
          const page = new URL(home(e.board.slice(lane.length + 1), e.link));
          if (!robots.has(page.origin)) { await turn(); robots.set(page.origin, read(page.origin + "/robots.txt").then((r) => r.text)); }
          if (!permits(await robots.get(page.origin)!, page.pathname)) { missed.push(e); continue; }
          await turn();
          const { status, text } = await read(page.href);
          if (status === 403 || status === 429) { refusals++; continue; }
          refusals = 0;
          const site = linkedSite(text, e.name);
          if (site) sites[e.id] = { site, at: now }; else missed.push(e);
        } catch { missed.push(e); }
      }
    }));
  }));
  for (let i = 0; i < missed.length && Date.now() < deadline; i += 60) {
    const batch = missed.slice(i, i + 60);
    try { const by = await recorded(batch); for (const e of batch) sites[e.id] = { site: recordedSite(by.get(e.id) ?? [], e), at: now }; } catch { /* Asked again next time. */ }
    await delay(1000);
  }
  return sites;
}
