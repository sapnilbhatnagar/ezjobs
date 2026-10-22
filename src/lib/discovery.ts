import {
  companies,
  type CityId,
  type Company,
  type Team,
  type Workplace,
} from "../data/companies";
import { withinBounds, type Bounds } from "./geo/mercator";
import { postedAge } from "./freshness";
export interface Filters {
  team: Team | "";
  workplace: Workplace | "";
  stage: string;
  salary: number;
  seniorOnly: boolean;
  /** Only employers confirmed on the Home Office register of licensed sponsors. */
  sponsorOnly: boolean;
  /** Posted within this many days; 0 means anywhere in the 21 day window. */
  posted: PostedWindow;
}
export type PostedWindow = 0 | 1 | 3 | 7 | 14;
export const POSTED_WINDOWS: { days: PostedWindow; label: string }[] = [
  { days: 0, label: "Any time" },
  { days: 1, label: "24 hours" },
  { days: 3, label: "3 days" },
  { days: 7, label: "7 days" },
  { days: 14, label: "14 days" },
];
export const emptyFilters: Filters = {
  team: "",
  workplace: "",
  stage: "",
  salary: 0,
  seniorOnly: false,
  sponsorOnly: false,
  posted: 0,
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
  return catalogue
    .filter((c) => c.city === city && (!bounds || withinBounds(c, bounds)))
    .map((c) => ({
      ...c,
      jobs: c.jobs.filter(
        (j) =>
          (!savedOnly || saved.includes(j.id)) &&
          (!filters.team || j.team === filters.team) &&
          (!filters.workplace || j.workplace === filters.workplace) &&
          (!filters.stage || c.stage === filters.stage) &&
          j.salary >= filters.salary &&
          (!filters.seniorOnly || j.seniority === "Senior") &&
          (!filters.sponsorOnly || Boolean(c.sponsor)) &&
          (!filters.posted || j.days < filters.posted) &&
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
    const valid = new Set(companies.flatMap((c) => c.jobs.map((j) => j.id)));
    return Array.isArray(stored)
      ? stored.filter(
          (id): id is string =>
            typeof id === "string" &&
            (valid.has(id) ||
              /^(greenhouse|ashby|lever|workable|smartrecruiters|workday|recruitee|breezy|teamtailor|bamboohr)-[a-z0-9_-]{1,160}$/.test(
                id,
              )),
        )
      : [];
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
