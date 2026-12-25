import { describe, expect, it } from "vitest";
import { discover, listJobs, emptyFilters, salaryFloor } from "./discovery";
import { companies, cities } from "../data/companies";
import { LAST_HOUR } from "../../shared/postingWindows";
const search = (overrides: Partial<Parameters<typeof discover>[0]> = {}) =>
  discover({
    city: "london",
    query: "",
    filters: emptyFilters,
    savedOnly: false,
    saved: [],
    bounds: null,
    ...overrides,
  });
describe("map discovery contract", () => {
  it("matches the salary units shown in Bangalore on live searches and saved roles", () => {
    expect(salaryFloor("bangalore", 20)).toBe(2_000_000);
    expect(salaryFloor("london", 20)).toBe(20_000);
    const company = companies[0];
    const jobs = [1999, 2000].map(salary => ({ ...company.jobs[0], live: true, id: String(salary), salary }));
    const found = search({
      city: "bangalore",
      savedOnly: true,
      saved: jobs.map(job => job.id),
      filters: { ...emptyFilters, salary: 20 },
      catalogue: [{ ...company, city: "bangalore", jobs }],
    });
    expect(found[0].jobs).toEqual([jobs[1]]);
  });
  it("uses posting timestamps for the last hour and preserves older saves on reset", () => {
    const company = companies[0];
    const job = company.jobs[0];
    const posted = (minutes: number) => new Date(Date.now() - minutes * 60000).toISOString();
    const jobs = [
      { ...job, id: "new", days: 0, postedAt: posted(30) },
      { ...job, id: "earlier", days: 0, postedAt: posted(90) },
      { ...job, id: "undated", days: 0, postedKnown: false },
      { ...job, id: "older", days: 33 },
      { ...job, id: "closed", days: 80, status: "closed" as const },
    ];
    const catalogue = [{ ...company, jobs }];
    const saved = jobs.map((j) => j.id);
    const matches = (posted: typeof emptyFilters.posted) =>
      search({ catalogue, savedOnly: true, saved, filters: { ...emptyFilters, posted } })
        .flatMap((c) => c.jobs.map((j) => j.id));
    expect(matches(LAST_HOUR)).toEqual(["new"]);
    expect(matches(30)).toEqual(["new", "earlier"]);
    expect(matches(emptyFilters.posted)).toEqual(saved);
  });
  it("isolates each city and never duplicates a company or role identifier", () => {
    expect(new Set(companies.map((c) => c.id)).size).toBe(companies.length);
    const jobIds = companies.flatMap((c) => c.jobs.map((j) => j.id));
    expect(new Set(jobIds).size).toBe(jobIds.length);
    for (const city of cities) {
      const found = search({ city: city.id });
      expect(found.length).toBeGreaterThan(0);
      expect(found.every((c) => c.city === city.id)).toBe(true);
    }
  });
  it("matches role and company terms together without leaking unrelated roles", () => {
    const found = search({ query: "  MONZO   backend " });
    expect(found).toHaveLength(1);
    expect(found[0].name).toBe("Monzo");
    expect(found[0].jobs.map((j) => j.title)).toEqual([
      "Backend Engineer III",
    ]);
  });
  it("applies workplace, role category, salary and posting filters to the same role", () => {
    const found = search({
      filters: {
        ...emptyFilters,
        workplace: "Remote",
        team: "Product",
        salary: 90,
        posted: 7,
      },
    });
    expect(found.length).toBeGreaterThan(0);
    expect(
      found
        .flatMap((c) => c.jobs)
        .every(
          (j) =>
            j.workplace === "Remote" &&
            j.team === "Product" &&
            j.salary >= 90 &&
            j.days <= 7,
        ),
    ).toBe(true);
  });
  it("returns only individually saved jobs, and keeps saved state outside the catalogue", () => {
    const job = companies[0].jobs[0];
    const originalCount = companies[0].jobs.length;
    const found = search({ savedOnly: true, saved: [job.id] });
    expect(found).toHaveLength(1);
    expect(found[0].jobs).toEqual([job]);
    expect(companies[0].jobs).toHaveLength(originalCount);
    expect(search({ savedOnly: true })).toEqual([]);
  });
  it("excludes companies outside the searched map area even if other filters match", () => {
    const found = search({
      bounds: { north: 51.522, south: 51.521, west: -0.084, east: -0.083 },
    });
    expect(found.map((c) => c.name)).toEqual(["Monzo"]);
  });
  it("never borrows an office or a city pin to qualify a save for an area search", () => {
    const office = companies[0];
    const local = office.jobs[0];
    const national = { ...local, id: "national", locationScope: "country" as const };
    const approximate = { ...local, id: "approximate" };
    const found = search({
      bounds: { north: 90, south: -90, west: -180, east: 180 },
      savedOnly: true,
      saved: [local.id, national.id, approximate.id],
      catalogue: [
        { ...office, jobs: [national, local] },
        { ...office, id: "city", locationPrecision: "city", jobs: [approximate] },
      ],
    });
    expect(found.flatMap((company) => company.jobs)).toEqual([local]);
  });
  it("returns an honest empty state for incompatible filters", () => {
    expect(search({ query: "unicorn-submarine-expert" })).toEqual([]);
    expect(
      search({ filters: { ...emptyFilters, stage: "Bootstrapped" } }),
    ).toEqual([]);
  });
});

describe("individual role results", () => {
  it("keeps mixed order through uneven employer lists and equal salaries", () => {
    const rows = [4, 0, 2, 1].map((count, i) => ({
      ...companies[i],
      jobs: Array.from({ length: count }, (_, j) => ({ ...companies[0].jobs[0], id: i + "." + j, salary: 10 })),
    }));
    for (const sort of ["recommended", "salary"] as const) {
      expect(listJobs(rows, sort).map(row => row.job.id)).toEqual(["0.0", "2.0", "3.0", "0.1", "2.1", "0.2", "0.3"]);
    }
  });
  it("lets candidates see different employers before repeating one", () => {
    const found = search();
    const jobs = listJobs(found);
    expect(jobs.slice(0, found.length).map((item) => item.company.id)).toEqual(
      found.map((company) => company.id),
    );
    expect(jobs).toHaveLength(
      found.reduce((total, company) => total + company.jobs.length, 0),
    );
  });
  it("sorts pay and recency on individual roles rather than company totals", () => {
    const pay = listJobs(search(), "salary").map((item) => item.job.salary);
    expect(pay).toEqual([...pay].sort((a, b) => b - a));
    const days = listJobs(search(), "newest").map((item) => item.job.days);
    expect(days).toEqual([...days].sort((a, b) => a - b));
  });
});
