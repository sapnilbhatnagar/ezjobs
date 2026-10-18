import { describe, it, expect } from "vitest";
import { normaliseFeed } from "./ingestion";
const job = (overrides: Record<string, unknown> = {}) => ({
  id: 123,
  title: "Senior Engineer",
  content:
    "&lt;h2&gt;Hello&lt;/h2&gt;&lt;p&gt;Build safe tools &amp;amp; services.&lt;/p&gt;",
  absolute_url: "https://job-boards.greenhouse.io/monzo/jobs/123",
  location: { name: "London" },
  first_published: "2026-10-18T00:00:00Z",
  departments: [{ name: "Technology" }],
  ...overrides,
});
describe("London source ingestion", () => {
  it("keeps exact source identity and strips encoded HTML without inventing salary or workplace", () => {
    const result = normaliseFeed("monzo", { jobs: [job()] });
    expect(result.jobs[0]).toMatchObject({
      id: "greenhouse-monzo-123",
      source_url: "https://job-boards.greenhouse.io/monzo/jobs/123",
      team: "Engineering",
      workplace: "Not stated",
      seniority: "Senior",
    });
    expect(result.jobs[0].description).toContain(
      "Build safe tools & services.",
    );
    expect(result.jobs[0].description).not.toContain("<");
    expect(result.jobs[0]).not.toHaveProperty("salary_min");
  });
  it("accepts London locations and preserves explicitly remote/hybrid facts", () => {
    expect(
      normaliseFeed("monzo", {
        jobs: [job({ location: { name: "New York" } })],
      }).jobs,
    ).toHaveLength(0);
    expect(
      normaliseFeed("monzo", {
        jobs: [job({ location: { name: "London / Remote" } })],
      }).jobs[0].workplace,
    ).toBe("Remote");
  });
  it("rejects partial feeds, duplicates and unrelated application URLs", () => {
    expect(() =>
      normaliseFeed("monzo", { jobs: [job()], meta: { total: 2 } }),
    ).toThrow("incomplete_feed");
    expect(() => normaliseFeed("monzo", { jobs: [job(), job()] })).toThrow(
      "duplicate_source_id",
    );
    expect(() =>
      normaliseFeed("monzo", {
        jobs: [job({ absolute_url: "https://evil.invalid/123" })],
      }),
    ).toThrow("invalid_source");
  });
  it("removes prohibited symbols from displayed source text", () => {
    const row = normaliseFeed("monzo", {
      jobs: [
        job({
          title: "Engineer — London →",
          content: "<p>Build ✓ things — together</p>",
        }),
      ],
    }).jobs[0];
    expect(row.title).not.toMatch(/[—→✓]/);
    expect(row.description).not.toMatch(/[—→✓]/);
  });
});
