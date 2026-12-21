import { inGreaterLondon } from "./sourceWorker.ts";
import { serviceRpc } from "./serviceRpc.ts";

// The Home Office register of licensed sponsors (Workers and Temporary Workers), published daily
// on GOV.UK under the Open Government Licence (22 October 2026). EzJobs loads it weekly, matches
// its employers to the register by name, and uses the register's London organisations to look
// for job boards worth adding. A licence says an employer may sponsor; it never says a role will.
const PUBLICATION = "https://www.gov.uk/api/content/government/publications/register-of-licensed-sponsors-workers";
const ASSET = /^https:\/\/assets\.publishing\.service\.gov\.uk\/media\/[A-Za-z0-9]+\/[^?#]+\.csv$/;

export interface RegisterRow {
  name: string;
  norm: string;
  key: string;
  trading: string | null;
  town: string;
  county: string;
  london: boolean;
  rating: string;
  routes: string[];
}

// Words that name the legal form or the corporate wrapper rather than the business. Only removed
// from the end (and "uk" anywhere), so "Bank of London" keeps its name.
const TRAILING = new Set([
  "limited", "ltd", "plc", "llp", "llc", "lp", "inc", "incorporated", "corp", "corporation", "co", "company",
  "gb", "group", "holdings", "holding", "nv", "bv", "sa", "ag", "gmbh", "sarl", "branch", "london", "ireland",
  "europe", "emea", "international",
]);
const KEEP_BEFORE = new Set(["of", "and", "for", "the"]);

/** A comparable form of an organisation name: lower case, words only, legal wrapper removed. */
export function sponsorNorm(name: string): string {
  let words = name
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .replace(/&/g, " and ")
    .replace(/\+/g, " plus ")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    // Dotted legal forms ("N.V.", "S.A.") become one word so they are recognised.
    .replace(/\b([nb]) v\b/g, "$1v")
    .replace(/\b(s) a\b/g, "$1a")
    .replace(/\ba g\b/g, "ag")
    .trim()
    .split(" ")
    .filter((w) => w && w !== "uk");
  if (words[0] === "the" && words.length > 1) words = words.slice(1);
  while (words.length > 1 && TRAILING.has(words[words.length - 1]) && !KEEP_BEFORE.has(words[words.length - 2]))
    words = words.slice(0, -1);
  return words.join(" ");
}
export const sponsorKey = (name: string) => sponsorNorm(name).replace(/ /g, "");

/** "Roofoods Ltd t/a Deliveroo": the legal name and the name it trades as. */
export function splitTrading(name: string): { legal: string; trading: string | null } {
  const m = /^(.*?)\s+(?:t\/a|trading as|t\.a\.)\s+(.+)$/i.exec(name.trim());
  return m ? { legal: m[1], trading: m[2] } : { legal: name.trim(), trading: null };
}

const RATING = (type: string) =>
  /\(B rating\)/i.test(type) ? "B" : /Premium/i.test(type) ? "A (Premium)" : /Provisional/i.test(type) ? "Provisional" : "A";

/** RFC 4180 rows (quoted fields, doubled quotes, commas and newlines inside quotes). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [],
    field = "",
    quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') (field += '"'), i++;
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") row.push(field), (field = "");
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      if (row.some((f) => f.trim())) rows.push(row);
      (row = []), (field = "");
    } else field += c;
  }
  row.push(field);
  if (row.some((f) => f.trim())) rows.push(row);
  return rows;
}

/** One row per organisation and town, with every route it is licensed for. */
export function registerRows(csv: string): RegisterRow[] {
  const [head, ...body] = parseCsv(csv.replace(/^﻿/, ""));
  const col = (name: string) => head.findIndex((h) => h.trim().toLowerCase() === name);
  const [n, t, c, r, ro] = ["organisation name", "town/city", "county", "type & rating", "route"].map(col);
  if ([n, t, r, ro].some((i) => i < 0)) throw Error("register_columns_changed");
  const merged = new Map<string, RegisterRow>();
  for (const cells of body) {
    const name = (cells[n] ?? "").trim().replace(/\s+/g, " ");
    if (!name) continue;
    const town = (cells[t] ?? "").trim().replace(/\s+/g, " ");
    const county = (c >= 0 ? cells[c] ?? "" : "").trim().replace(/\s+/g, " ");
    const id = `${name.toLowerCase()}|${town.toLowerCase()}`;
    const route = (cells[ro] ?? "").trim();
    const existing = merged.get(id);
    if (existing) {
      if (route && !existing.routes.includes(route)) existing.routes.push(route);
      continue;
    }
    const { legal, trading } = splitTrading(name);
    merged.set(id, {
      name,
      norm: sponsorNorm(legal),
      key: sponsorKey(legal),
      trading: trading ? sponsorNorm(trading) : null,
      town,
      county,
      london: /\blondon\b/i.test(`${town} ${county}`) || inGreaterLondon(`${town}, ${county}, UK`),
      rating: RATING(cells[r] ?? ""),
      routes: route ? [route] : [],
    });
  }
  return [...merged.values()];
}

/** Business words a legal name often adds to a brand: "Monzo Bank", "Wayve Technologies". */
export const BRAND_WORDS = new Set([
  "bank", "technologies", "technology", "tech", "labs", "software", "systems", "digital", "services", "payments",
  "financial", "finance", "health", "healthcare", "studio", "studios", "ai", "energy", "insurance", "solutions",
  "platform", "platforms", "network", "networks", "data", "analytics", "capital", "ventures", "media", "games",
  "robotics", "security", "cloud", "app", "apps", "global", "operations", "trading", "markets", "research",
  "engineering", "consulting", "partners", "money", "pay", "bio", "therapeutics", "education", "learning", "travel",
  "foods", "food", "mobility", "europe", "worldwide", "com", "io",
]);

export interface Candidate {
  id: number;
  name: string;
  norm: string;
  key: string;
  trading: string | null;
  town: string;
  county: string;
  london: boolean;
  rating: string;
  routes: string[];
}
export interface SponsorMatch {
  company_id: string;
  register_id: number;
  register_name: string;
  town: string;
  rating: string;
  routes: string[];
  match: "exact" | "trading" | "brand";
}

/** Whether a register row sits in one of the company's cities. */
function inCity(row: Candidate, cities: string[]) {
  return cities.some((city) =>
    city === "london" ? row.london : new RegExp(`\\b${city.replace(/-/g, " ")}\\b`, "i").test(`${row.town} ${row.county}`),
  );
}

/** The register organisation that is this employer, only when the name and the city agree.
 *  Same name elsewhere, or a brand with extra words outside the city, stays unmatched for an
 *  administrator to confirm. */
export function matchCompany(
  company: { id: string; name: string; cities: string[] },
  candidates: Candidate[],
): SponsorMatch | null {
  const norm = sponsorNorm(company.name),
    key = sponsorKey(company.name);
  if (!norm || norm.length < 2) return null;
  const local = candidates.filter((r) => inCity(r, company.cities));
  const pick = (rows: Candidate[], match: SponsorMatch["match"]) => {
    if (!rows.length) return null;
    // The entry licensed for the most routes, Skilled Worker first, is the main employer.
    const best = [...rows].sort(
      (a, b) =>
        Number(b.routes.includes("Skilled Worker")) - Number(a.routes.includes("Skilled Worker")) ||
        b.routes.length - a.routes.length ||
        a.name.localeCompare(b.name),
    )[0];
    return {
      company_id: company.id,
      register_id: best.id,
      register_name: best.name,
      town: best.town,
      rating: best.rating,
      routes: best.routes,
      match,
    };
  };
  return (
    pick(local.filter((r) => r.norm === norm || r.key === key), "exact") ??
    pick(local.filter((r) => r.trading === norm), "trading") ??
    pick(
      local.filter((r) => {
        if (!r.norm.startsWith(`${norm} `)) return false;
        const extra = r.norm.slice(norm.length + 1).split(" ");
        return extra.length <= 2 && extra.every((w) => BRAND_WORDS.has(w));
      }),
      "brand",
    )
  );
}

/** Looks up register candidates for many companies at once and returns the confident matches. */
export async function matchCompanies(companies: { id: string; name: string; cities: string[] }[]) {
  const keys = [...new Set(companies.map((c) => sponsorNorm(c.name)).filter((k) => k.length >= 2))];
  const matches: SponsorMatch[] = [];
  for (let i = 0; i < keys.length; i += 200) {
    const batch = new Set(keys.slice(i, i + 200));
    const rows = await serviceRpc<Candidate[]>("ezjobs_sponsor_candidates", { p_keys: [...batch] }, 20000);
    for (const company of companies) {
      const norm = sponsorNorm(company.name);
      if (!batch.has(norm)) continue;
      const key = norm.replace(/ /g, "");
      const near = rows.filter((r) => r.norm === norm || r.key === key || r.trading === norm || r.norm.startsWith(`${norm} `));
      const match = matchCompany(company, near);
      if (match) matches.push(match);
    }
  }
  return matches;
}

/** The current register file from GOV.UK's content API. */
export async function currentFile() {
  const response = await fetch(PUBLICATION, { signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw Error("register_page_unreadable");
  const page = (await response.json()) as {
    public_updated_at?: string;
    details?: { attachments?: { url?: string; content_type?: string; title?: string }[] };
  };
  const file = page.details?.attachments?.find((a) => a.url && ASSET.test(a.url) && /worker/i.test(a.title ?? a.url));
  if (!file?.url) throw Error("register_file_missing");
  return { url: file.url, published: page.public_updated_at ?? null };
}

/** Loads the whole register into a new generation, swaps it in, then re-matches employers. */
export async function refreshRegister(options: { force?: boolean } = {}) {
  const started = Date.now();
  const { url, published } = await currentFile();
  const meta = await serviceRpc<{ source_url: string | null }>("ezjobs_sponsor_meta", {});
  if (!options.force && meta?.source_url === url) {
    const matched = await rematchAll();
    return { unchanged: true, url, matched, ms: Date.now() - started };
  }
  const response = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (!response.ok) throw Error("register_file_unreadable");
  const length = Number(response.headers.get("content-length") ?? 0);
  if (length > 60_000_000) throw Error("register_file_too_large");
  const rows = registerRows(await response.text());
  if (rows.length < 50_000) throw Error("register_too_small");
  const generation = await serviceRpc<number>("ezjobs_sponsor_begin", {});
  for (let i = 0; i < rows.length; i += 4000)
    await serviceRpc("ezjobs_sponsor_load", { p_generation: generation, p_rows: rows.slice(i, i + 4000) }, 30000);
  const organisations = new Set(rows.map((r) => r.name.toLowerCase())).size;
  await serviceRpc("ezjobs_sponsor_finish", {
    p_generation: generation,
    p_meta: { source_url: url, published_at: published, organisations, rows: rows.length },
  });
  const matched = await rematchAll();
  return { unchanged: false, url, rows: rows.length, organisations, matched, ms: Date.now() - started };
}

/** Re-matches every employer; administrators' own decisions are kept. */
export async function rematchAll() {
  const companies = await serviceRpc<{ id: string; name: string; cities: string[] }[]>("ezjobs_sponsor_companies", {});
  const matches = await matchCompanies(companies);
  await serviceRpc("ezjobs_sponsor_set_matches", { p_rows: matches, p_ids: companies.map((c) => c.id) });
  return matches.length;
}
