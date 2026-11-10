import {
  cities,
  companies,
  type CityId,
  type Team,
  type Workplace,
} from "../data/companies";
import { emptyFilters, type Filters, type ResultSort } from "./discovery";
export type ResultsMode = "companies" | "jobs";
export interface ExplorerState {
  city: CityId;
  query: string;
  filters: Filters;
  mode: ResultsMode;
  sort: ResultSort;
  savedOnly: boolean;
}
const ownedKeys = [
  "city",
  "q",
  "team",
  "work",
  "stage",
  "salary",
  "senior",
  "visa",
  "recent",
  "posted",
  "view",
  "saved",
  "sort",
];
const teams = new Set([
  "Engineering",
  "Design",
  "Product",
  "Marketing",
  "Operations",
]);
const workplaces = new Set(["Hybrid", "On-site", "Remote"]);
const stages = new Set(companies.map((c) => c.stage));
export function readExplorerState(search: string): ExplorerState {
  const params = new URLSearchParams(search);
  // Any city id is read here; the workspace falls back to the first live city if it is not one
  // (cities come from the catalogue, so a new city works without a release).
  const wanted = params.get("city") ?? "";
  const city = /^[a-z0-9-]{1,80}$/.test(wanted) ? wanted : (cities[0]?.id ?? "london");
  const salary = Number(params.get("salary") || 0);
  return {
    city,
    query: (params.get("q") || "").slice(0, 250),
    mode: params.get("view") === "jobs" ? "jobs" : "companies",
    savedOnly: params.get("saved") === "1",
    // Fresh roles lead discovery; a shortlist keeps its own priority order.
    sort:
      params.get("sort") === "salary"
        ? "salary"
        : params.get("sort") === "newest"
          ? "newest"
          : params.get("sort") === "recommended"
            ? "recommended"
            : params.get("saved") === "1"
              ? "recommended"
              : "newest",
    filters: {
      ...emptyFilters,
      team: teams.has(params.get("team") || "")
        ? (params.get("team") as Team)
        : "",
      workplace: workplaces.has(params.get("work") || "")
        ? (params.get("work") as Workplace)
        : "",
      stage: stages.has(params.get("stage") || "") ? params.get("stage")! : "",
      salary: Number.isFinite(salary)
        ? Math.min(city === "bangalore" ? 60 : 140, Math.max(0, salary))
        : 0,
      seniorOnly: params.get("senior") === "1",
      sponsorOnly: params.get("visa") === "1",
      // "recent=1" is the older seven day link.
      posted: (["1", "3", "7", "14"].includes(params.get("posted") ?? "")
        ? Number(params.get("posted"))
        : params.get("recent") === "1"
          ? 7
          : 0) as Filters["posted"],
    },
  };
}
export function writeExplorerState(state: ExplorerState, search = ""): string {
  const p = new URLSearchParams(search);
  ownedKeys.forEach((key) => p.delete(key));
  if (state.city !== "london") p.set("city", state.city);
  if (state.query) p.set("q", state.query);
  if (state.filters.team) p.set("team", state.filters.team);
  if (state.filters.workplace) p.set("work", state.filters.workplace);
  if (state.filters.stage) p.set("stage", state.filters.stage);
  if (state.filters.salary) p.set("salary", String(state.filters.salary));
  if (state.filters.seniorOnly) p.set("senior", "1");
  if (state.filters.sponsorOnly) p.set("visa", "1");
  if (state.filters.posted) p.set("posted", String(state.filters.posted));
  if (state.sort !== (state.savedOnly ? "recommended" : "newest"))
    p.set("sort", state.sort);
  if (state.mode === "jobs") p.set("view", "jobs");
  if (state.savedOnly) p.set("saved", "1");
  const result = p.toString();
  return result ? `?${result}` : "";
}
