import { describe, expect, it } from "vitest";
import { discover, listJobs, emptyFilters } from "./discovery";
import { companies, cities } from "../data/companies";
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
    const found = search({ query: "  MONZO   frontend " });
    expect(found).toHaveLength(1);
    expect(found[0].name).toBe("Monzo");
    expect(found[0].jobs.map((j) => j.title)).toEqual([
      "Senior Frontend Engineer",
    ]);
  });
  it("applies workplace, role category, salary and posting filters to the same role", () => {
    const found = search({
      filters: {
        ...emptyFilters,
        workplace: "Remote",
        team: "Product",
        salary: 90,
        postedWeek: true,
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
  it("returns an honest empty state for incompatible filters", () => {
    expect(search({ query: "unicorn-submarine-expert" })).toEqual([]);
    expect(
      search({ filters: { ...emptyFilters, stage: "Bootstrapped" } }),
    ).toEqual([]);
  });
});

describe("individual role results", () => {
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
