import { professionalRole } from "../shared/jobScope.ts";
import { createHash } from "node:crypto";
import { COUNTRIES, US_STATE } from "./countries.ts";
import { LISTED_DAYS } from "./sourceWorker.ts";
import type { Provider, SourcedJob } from "./atsAdapters.ts";
export interface WorldBoard {
  id: string;
  company: string;
  name: string;
  provider: Provider;
  slug: string;
}
export type WorldRole = {
  id: string;
  title: string;
  url: string;
  location: string;
  posted: number;
  team: string;
  countries: string[];
  remote: boolean;
  body: string;
};
export type WorldFeed = WorldBoard & {
  at: number;
  total: number;
  dated: number;
  roles: WorldRole[];
  etag?: string;
  empty?: boolean;
};
export const digest = (data: string | Buffer) =>
  createHash("sha256").update(data).digest("hex");
export function validDate(date: number, now: number) {
  return (
    Number.isFinite(date) && date <= now && date >= now - LISTED_DAYS * 86400000
  );
}
const teams: [string, RegExp][] = [
  [
    "Engineering",
    /engineer|software|developer|devops|infrastructure|security architect|programmer/i,
  ],
  [
    "Data",
    /data scientist|analytics|data analyst|machine learning|statistician/i,
  ],
  ["Product", /product (?:manager|management|lead|owner)|head of product/i],
  ["Design", /design|ux research|illustrator/i],
  ["Marketing", /marketing|public relations|communications|growth/i],
  ["Sales", /sales|account executive|business development|account manager/i],
  ["Support", /customer|support|success manager/i],
  ["People", /recruit|human resources|talent|people partner/i],
  ["Finance", /accountant|finance|financial|payroll|treasury/i],
  ["Operations", /operations|supply chain|procurement/i],
];
const countryPatterns = Object.entries(COUNTRIES);
// Exact country fields can cover countries outside the public city registry.
// Do not infer a country simply from a bare city, currency or time zone.
const labels = new Intl.DisplayNames("en", {
  type: "region",
  fallback: "none",
});
const fieldNames = new Map<string, string>();
for (const a of "ABCDEFGHIJKLMNOPQRSTUVWXYZ")
  for (const b of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") {
    const code = a + b,
      name = labels.of(code);
    if (
      name &&
      // "FX" is a retired code that also reads "France", which made every "Paris, France" ambiguous.
      !["GE", "EU", "UN", "ZZ", "XA", "XB", "QO", "EZ", "FX"].includes(code)
    )
      fieldNames.set(name.toLowerCase(), code);
  }
// Intl also labels the alias UK as United Kingdom. Keep the canonical code.
fieldNames.set("united kingdom", "GB");
fieldNames.set("czech republic", "CZ");
fieldNames.set("hong kong", "HK");
export function worldCountries(location: string) {
  const ukLocation = location.replace(/\bnew[ -]+(?:south[ -]+wales|england)\b/gi, "");
  const countries = countryPatterns
    .filter(
      ([code, c]) =>
        c.words.test(code === "GB" ? ukLocation : location) &&
        !(code === "IE" && /northern ireland/i.test(location)),
    )
    .map(([code]) => code);
  if (
    !countries.length &&
    US_STATE.test(location) &&
    !/,\s*(?:DE|IN|IL|CA)\b.*(?:Germany|India|Israel|Canada)/i.test(location) &&
    !/Berlin,\s*DE\b/i.test(location)
  )
    countries.push("US");

  const matches = new Set(countries);
  for (const part of location.split(/[,;|/]/)) {
    const field = part.trim();
    const code = fieldNames.get(field.toLowerCase());
    if (code) matches.add(code);
    const prefix = field.match(/^(CAN|NZ|AU|UK|US|GB|DE|FR|IN):\s/)?.[1];
    if (prefix)
      matches.add(prefix === "CAN" ? "CA" : prefix === "UK" ? "GB" : prefix);
  }
  return [...matches];
}
export function worldRole(j: SourcedJob, now: number): WorldRole | null {
  const posted = Date.parse(j.postedAt ?? ""),
    title = j.title.trim(),
    location = j.location?.trim();
  if (
    !validDate(posted, now) ||
    j.postedPrecision === "unknown" ||
    !title ||
    title.length > 300 ||
    !location ||
    location.length > 500 ||
    !professionalRole(title) ||
    !j.url ||
    !j.externalId ||
    /:(?:null|undefined)?$/.test(j.externalId)
  )
    return null;
  let url: URL;
  try {
    url = new URL(j.url);
  } catch {
    return null;
  }
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.port ||
    !/[a-z0-9-]+\.[a-z]{2,}$/i.test(url.hostname) ||
    /\.(local|localhost|internal)$/i.test(url.hostname)
  )
    return null;
  // Keep the employer's wording even if the location cannot safely be resolved.
  // A remote label never implies worldwide eligibility.
  // Greenhouse exposes a lazy HTML conversion. Skip expired and invalid rows first.
  const body = j.jdText?.trim();
  if (!body || body.length < 200) return null;
  const countries = worldCountries(location);
  return {
    id: j.externalId,
    title,
    location,
    posted,
    url: url.href,
    team: teams.find(([, re]) => re.test(title))?.[0] ?? "Other",
    countries,
    remote: j.remote === true || j.workplace === "Remote",
    body: digest(body.replace(/\s+/g, " ")).slice(0, 24),
  };
}
export function summarise(feeds: WorldFeed[], now: number) {
  const ids = new Set<string>(),
    urls = new Set<string>(),
    matches = new Set<string>();
  let repeats = 0,
    missing = 0,
    raw = 0,
    dated = 0,
    remote = 0,
    unresolved = 0;
  const companies = new Set<string>();
  const roles: { company: string; role: WorldRole }[] = [];
  for (const f of feeds) {
    if (f.at > now || now - f.at > 3 * 86400000) {
      missing++;
      continue;
    }
    raw += f.total;
    dated += f.dated;
    for (const j of f.roles) {
      if (!validDate(j.posted, now) || !professionalRole(j.title)) continue;
      const link = new URL(j.url);
      for (const key of [...link.searchParams.keys()])
        if (/^utm_|^gh_src$|^ref$/i.test(key)) link.searchParams.delete(key);
      const body = [f.company, j.title.toLowerCase(), j.body].join("|");
      if (ids.has(j.id) || urls.has(link.href) || matches.has(body)) {
        repeats++;
        continue;
      }
      ids.add(j.id);
      urls.add(link.href);
      matches.add(body);
      companies.add(f.company);
      if (j.remote) remote++;
      if (!j.countries.length) unresolved++;
      roles.push({ company: f.company, role: j });
    }
  }
  return {
    roles,
    stats: {
      checked: feeds.length,
      stale: missing,
      raw,
      dated,
      repeats,
      remote,
      unresolved,
      employers: companies.size,
      candidates: roles.length,
    },
  };
}
