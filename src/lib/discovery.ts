import {
  companies,
  type CityId,
  type Company,
  type Team,
  type Workplace,
} from "../data/companies";
import { withinBounds, type Bounds } from "./geo/mercator";
import { isJobId } from "./shortlist";
import { postedAge } from "./freshness";
import { canMeasureDistance } from "./catalogueTypes";
import { DEFAULT_POSTED, type PostedWindow } from "../../shared/postingWindows";
export interface Filters {
  team: Team | "";
  workplace: Workplace | "";
  stage: string;
  salary: number;
  seniorOnly: boolean;
  /** Only employers confirmed on the Home Office register of licensed sponsors. */
  sponsorOnly: boolean;
  /** Every industry. A city opens on technology employers and technology work. */
  allIndustries: boolean;
  /** Rolling window in days, including the one-hour option. */
  posted: PostedWindow;
}
export const emptyFilters: Filters = {
  team: "",
  workplace: "",
  stage: "",
  salary: 0,
  seniorOnly: false,
  sponsorOnly: false,
  allIndustries: false,
  posted: DEFAULT_POSTED,
};
export function discover({
  city,
  query,
  filters,
  savedOnly,
  saved,
  bounds,
  catalogue = companies,
}: {
  city: CityId;
  query: string;
  filters: Filters;
  savedOnly: boolean;
  saved: string[];
  bounds: Bounds | null;
  catalogue?: Company[];
}): Company[] {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const now = Date.now();
  const inWindow = (job: Company["jobs"][number]) => {
    // A saved role stays accessible beyond the public browsing window.
    if (savedOnly && filters.posted === DEFAULT_POSTED) return true;
    if (filters.posted < 1 && !job.postedAt) return false;
    const age = postedAge(job, now);
    return age !== null && age < filters.posted * 86400000;
  };
  return catalogue
    // A saved role without a mapped city has no other city to be found under.
    .filter((c) => (c.city === city || (savedOnly && !c.city)) && (!bounds || withinBounds(c, bounds)))
    .map((c) => ({
      ...c,
      jobs: c.jobs.filter(
        (j) =>
          (!bounds || canMeasureDistance(c, j)) &&
          (!savedOnly || saved.includes(j.id)) &&
          (!filters.team || j.team === filters.team) &&
          (!filters.workplace || j.workplace === filters.workplace) &&
          (!filters.stage || c.stage === filters.stage) &&
          j.salary >= filters.salary &&
          (!filters.seniorOnly || j.seniority === "Senior") &&
          (!filters.sponsorOnly || Boolean(c.sponsor)) &&
          inWindow(j) &&
          terms.every((t) =>
            `${c.name} ${c.industry} ${c.area} ${j.title} ${j.team}`
              .toLowerCase()
              .includes(t),
          ),
      ),
    }))
    .filter((c) => c.jobs.length > 0);
}
export function readSaved(): string[] {
  try {
    const stored = JSON.parse(localStorage.getItem("ezjobs.saved") || "[]");
    return Array.isArray(stored) ? stored.filter(isJobId) : [];
  } catch {
    return [];
  }
}

export type ResultSort = "recommended" | "newest" | "salary";
/** Mix employers in the default role view so one large hiring team cannot
 * occupy the entire first screen. Explicit sorting still applies to roles. */
export function listJobs(rows: Company[], sort: ResultSort = "recommended") {
  const depth = Math.max(0, ...rows.map((company) => company.jobs.length));
  const items = Array.from({ length: depth }, (_, index) =>
    rows.flatMap((company) =>
      company.jobs[index] ? [{ company, job: company.jobs[index] }] : [],
    ),
  ).flat();
  const age = (job: Company["jobs"][number]) => postedAge(job) ?? Number.MAX_SAFE_INTEGER;
  return items.sort((a, b) =>
    sort === "newest"
      ? age(a.job) - age(b.job)
      : sort === "salary"
        ? b.job.salary - a.job.salary
        : 0,
  );
}
