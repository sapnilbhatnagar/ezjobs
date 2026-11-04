import { describe, expect, it } from "vitest";
import type { Company, Job } from "../data/companies";
import { companyInsights, hiringLabel, newestLabel } from "./companyInsights";
const job = (patch: Partial<Job>): Job => ({
  id: "j",
  title: "Role",
  team: "Engineering",
  workplace: "Hybrid",
  salary: 0,
  seniority: "Mid",
  days: 10,
  ...patch,
});
const company = (jobs: Job[], patch: Partial<Company> = {}): Company => ({
  id: "c",
  name: "Acme",
  mark: "A",
  color: "#000",
  city: "london",
  lat: 51.5,
  lng: -0.1,
  area: "Shoreditch",
  industry: "Fintech",
  stage: "Series B",
  size: "Not stated",
  description: "Acme is advertising roles in London. The plotted position is approximate.",
  website: "",
  jobs,
  ...patch,
});
describe("company insights", () => {
  it("summarises freshness, teams, workplaces and a single-currency salary range", () => {
    const i = companyInsights(
      company([
        job({ days: 2, team: "Engineering", live: true, salaryMin: 70000, salaryMax: 90000, currency: "GBP" }),
        job({ days: 9, team: "Engineering", workplace: "Remote", live: true, salaryMin: 120000, currency: "GBP" }),
        job({ days: 4, team: "Design", workplace: "Not stated" }),
      ]),
    );
    expect(i.hiring).toBe("new");
    expect(i.newestDays).toBe(2);
    expect(i.teams).toEqual(["Engineering", "Design"]);
    expect(i.workplaces).toEqual([
      { workplace: "Hybrid", count: 1 },
      { workplace: "Remote", count: 1 },
    ]);
    expect(i.salary).toBe("£70k to £120k");
    expect(i.facts).toEqual(["Series B"]);
    expect(i.description).toBeNull();
    expect(hiringLabel(i)).toBe("Hiring now · new role 2 days ago");
    expect(newestLabel(i)).toBe("Newest 2 days ago");
  });
  it("leaves out unknown dates, mixed currencies and placeholders rather than guessing", () => {
    const i = companyInsights(
      company(
        [
          job({ postedKnown: false, live: true, salaryMin: 50000, currency: "GBP" }),
          job({ postedKnown: false, live: true, salaryMin: 60000, currency: "USD" }),
        ],
        { description: "Builds payments infrastructure.", stage: "" },
      ),
    );
    expect(i.newestDays).toBeNull();
    expect(i.hiring).toBe("active");
    expect(i.salary).toBeNull();
    expect(i.facts).toEqual([]);
    expect(i.description).toBe("Builds payments infrastructure.");
    expect(hiringLabel(i)).toBe("Hiring");
    expect(newestLabel(i)).toBe("Hiring");
  });
});
