import type { Company, Workplace } from "../data/companies";
import { ago, postedAge } from "./freshness";

/** What a company card can say beyond its name, from the roles already loaded for it
 * (19 October 2026, after nextdoor.company's richer company list). Nothing here is
 * invented: a fact that is missing or only a placeholder is left out. */
export interface CompanyInsights {
  /** "new": a role posted in the last 3 days; "week": in the last 7; otherwise "active". */
  hiring: "new" | "week" | "active";
  /** Days since the newest dated role, or null when no role carries a known date. */
  newestDays: number | null;
  /** The newest exact posting time, when the employer publishes one. */
  newestAt: string | null;
  facts: string[];
  teams: string[];
  workplaces: { workplace: Workplace; count: number }[];
  salary: string | null;
  /** The company's own description, or null when it is only the catalogue's placeholder. */
  description: string | null;
}
const placeholder = /\bis advertising roles in\b|plotted position is approximate/i;
const unstated = /^(not stated|unknown|n\/a|)$/i;
const symbol = (currency?: string | null) =>
  currency === "GBP" ? "£" : currency === "USD" ? "$" : currency === "EUR" ? "€" : currency ? `${currency} ` : "";
const compact = (value: number) =>
  new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0, notation: "compact" }).format(value);

export function companyInsights(c: Company): CompanyInsights {
  const dated = c.jobs.filter((j) => j.postedKnown !== false && Number.isFinite(j.days));
  const newestDays = dated.length ? Math.min(...dated.map((j) => j.days)) : null;
  const newestAt =
    c.jobs
      .filter((j) => j.postedAt)
      .sort((a, b) => (postedAge(a) ?? 0) - (postedAge(b) ?? 0))[0]?.postedAt ?? null;
  const hiring = newestDays !== null && newestDays <= 3 ? "new" : newestDays !== null && newestDays <= 7 ? "week" : "active";
  const tally = <K extends string>(keys: K[]) => {
    const counts = new Map<K, number>();
    for (const key of keys) counts.set(key, (counts.get(key) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  };
  const teams = tally(c.jobs.map((j) => j.team).filter((t) => t && !unstated.test(t)))
    .slice(0, 3)
    .map(([team]) => team);
  const workplaces = tally(c.jobs.map((j) => j.workplace).filter((w) => w !== "Not stated"))
    .slice(0, 3)
    .map(([workplace, count]) => ({ workplace, count }));
  // A range only from live roles that publish pay in one currency.
  const paid = c.jobs.filter((j) => j.live && (j.salaryMin != null || j.salaryMax != null));
  const currencies = new Set(paid.map((j) => j.currency ?? ""));
  let salary: string | null = null;
  if (paid.length && currencies.size === 1) {
    const values = paid.flatMap((j) => [j.salaryMin, j.salaryMax]).filter((v): v is number => v != null && v > 0);
    if (values.length) {
      const low = Math.min(...values),
        high = Math.max(...values),
        s = symbol(paid[0].currency);
      salary = low === high ? `${s}${compact(low)}` : `${s}${compact(low)} to ${s}${compact(high)}`;
    }
  }
  return {
    hiring,
    newestDays,
    newestAt,
    facts: [c.stage, c.size].filter((f): f is string => !!f && !unstated.test(f.trim())),
    teams,
    workplaces,
    salary,
    description: c.description && !placeholder.test(c.description) ? c.description : null,
  };
}
/** The short freshness line on a company card (Daylight, 4 November 2026): "Newest 4 hours ago". */
export function newestLabel(i: CompanyInsights) {
  if (i.newestAt) return `Newest ${ago(i.newestAt)}`;
  if (i.newestDays === null) return "Hiring";
  if (i.newestDays === 0) return "Newest today";
  if (i.newestDays === 1) return "Newest yesterday";
  return `Newest ${i.newestDays} days ago`;
}
export function hiringLabel(i: CompanyInsights) {
  if (i.newestAt) return `Hiring now · new role ${ago(i.newestAt)}`;
  if (i.newestDays === null) return "Hiring";
  if (i.newestDays === 0) return "Hiring now · new role today";
  if (i.newestDays === 1) return "Hiring now · new role yesterday";
  return i.hiring === "active"
    ? `Hiring · newest role ${i.newestDays} days ago`
    : `Hiring now · new role ${i.newestDays} days ago`;
}
