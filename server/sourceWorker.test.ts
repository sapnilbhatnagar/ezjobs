import { describe, it, expect } from "vitest";
import { matchesLocation, normaliseSource, type Source } from "./sourceWorker";
import type { SourcedJob } from "./atsAdapters";
const source: Source = {
  id: "ashby:example",
  provider: "ashby",
  slug: "example",
  company_id: "example-com",
  company_name: "Example",
  website: "https://example.com",
  lease: "test",
  locations: [
    {
      office_id: "london-example-com",
      city_id: "london",
      name: "London",
      country: "United Kingdom",
      country_code: "GB",
    },
  ],
};
const role = (patch: Partial<SourcedJob> = {}): SourcedJob => ({
  externalId: "ashby:123",
  title: "Senior Engineer",
  location: "Amsterdam; London",
  workplace: "Hybrid",
  remote: false,
  salaryText: null,
  salaryMin: null,
  salaryMax: null,
  url: "https://jobs.ashbyhq.com/example/123",
  jdText: "Build reliable things",
  postedAt: "2026-10-18T00:00:00Z",
  ...patch,
});
describe("shared employer collection", () => {
  it("distinguishes New London and foreign cities while retaining UK districts and on-site roles", () => {
    for (const location of [
      "New London, CT",
      "London, Ontario, Canada",
      "London, ON",
      "London, Ohio",
      "East London, South Africa",
    ])
      expect(matchesLocation(location, source.locations[0])).toBe(false);
    for (const location of [
      "East London",
      "North East London, gb",
      "London on-site",
      "London, UK; New London, CT",
    ])
      expect(matchesLocation(location, source.locations[0])).toBe(true);
  });
  it("keeps secondary London locations and rejects London Ontario", () => {
    expect(matchesLocation("Amsterdam; London", source.locations[0])).toBe(
      true,
    );
    expect(
      matchesLocation("London, Ontario, Canada", source.locations[0]),
    ).toBe(false);
    expect(matchesLocation("Remote UK", source.locations[0])).toBe(false);
  });
  it("normalises stable identities without creating a new row on each refresh", () => {
    const first = normaliseSource(source, [role()], "2026-10-18T12:00:00Z")[0],
      next = normaliseSource(source, [role()], "2026-10-19T12:00:00Z")[0];
    expect(first.id).toBe(next.id);
    expect(first.workplace).toBe("Hybrid");
    expect(first.office_ids).toEqual(["london-example-com"]);
    expect(first.search_text).not.toContain(first.description);
  });
  it("preserves unknown posting dates and unknown workplace instead of claiming freshness", () => {
    const row = normaliseSource(source, [
      role({ postedAt: null, workplace: null, remote: null }),
    ])[0];
    expect(row.posted_precision).toBe("unknown");
    expect(row.workplace).toBe("Not stated");
  });
  it("accepts custom HTTPS career links from the official feed and rejects unsafe schemes", () => {
    expect(
      normaliseSource(source, [
        role({ url: "https://careers.example.com/role/123" }),
      ])[0].source_url,
    ).toBe("https://careers.example.com/role/123");
    expect(() =>
      normaliseSource(source, [role({ url: "javascript:alert(1)" })]),
    ).toThrow();
    expect(() =>
      normaliseSource(source, [role({ url: "https://localhost/role" })]),
    ).toThrow();
  });
  it("does not interpret unknown salary intervals as annual pay", () => {
    expect(
      normaliseSource(source, [
        role({ salaryMin: 60000, salaryMax: 90000, salaryCurrency: "GBP" }),
      ])[0].salary_min,
    ).toBeNull();
    expect(
      normaliseSource(source, [
        role({
          salaryMin: 60000,
          salaryMax: 90000,
          salaryCurrency: "GBP",
          salaryInterval: "per-year",
        }),
      ])[0].salary_min,
    ).toBe(60000);
  });
  it("rejects duplicate/invalid identities rather than treating a partial board as complete", () => {
    expect(() => normaliseSource(source, [role(), role()])).toThrow(
      "duplicate_role_identity",
    );
    expect(() => normaliseSource(source, [role({ externalId: "" })])).toThrow(
      "incomplete_role_identity",
    );
  });
});
