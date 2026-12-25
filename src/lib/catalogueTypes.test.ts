import { describe, it, expect } from "vitest";
import { companies, salaryLabel, type Job } from "../data/companies";
import { canMeasureDistance } from "./catalogueTypes";
const job = (extra: Partial<Job>): Job => ({
  id: "live-job",
  title: "Engineer",
  team: "Engineering",
  workplace: "Not stated",
  salary: 0,
  seniority: "Not stated",
  days: 0,
  live: true,
  ...extra,
});
it("shows office distances only for eligible locations and roles", () => {
  const local = job({ locationScope: "city" });
  const broad = job({ locationScope: "regional" });
  const office = { ...companies[0], locationPrecision: "exact", jobs: [broad, local] };
  expect(canMeasureDistance(office)).toBe(true);
  expect(canMeasureDistance(office, broad)).toBe(false);
  expect(canMeasureDistance({ ...office, jobs: [broad] })).toBe(false);
  expect(canMeasureDistance({ ...office, locationPrecision: "city" })).toBe(false);
});
describe("employer compensation labels", () => {
  it("keeps one-sided and exact ranges without inventing an upper bound", () => {
    expect(
      salaryLabel(job({ salaryMin: 80000, currency: "GBP" }), "future-city"),
    ).toBe("From £80k");
    expect(
      salaryLabel(job({ salaryMax: 100000, currency: "GBP" }), "future-city"),
    ).toBe("Up to £100k");
    expect(
      salaryLabel(
        job({ salaryMin: 80000, salaryMax: 100000, currency: "GBP" }),
        "london",
      ),
    ).toBe("£80k–100k");
    expect(
      salaryLabel(
        job({ salaryMin: 80000, salaryMax: 80000, currency: "GBP" }),
        "london",
      ),
    ).toBe("£80k");
  });
  it("does not infer salary or currency from a city", () => {
    expect(salaryLabel(job({}), "future-city")).toBe("Not listed");
    expect(
      salaryLabel(job({ salaryMin: 80000, currency: "EUR" }), "london"),
    ).toBe("From €80k");
  });
});
