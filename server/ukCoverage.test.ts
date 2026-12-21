import { readFileSync } from "node:fs";
import { it, expect } from "vitest";
import {
  normaliseSource,
  ukLabel,
  ukConflict,
  ukTechTitle,
  type Source,
} from "./sourceWorker.ts";
import type { SourcedJob } from "./atsAdapters.ts";

const board: Source = {
  id: "greenhouse:example",
  provider: "greenhouse",
  slug: "example",
  company_name: "Example",
  company_id: "example",
  website: "",
  lease: "",
  locations: [],
  reviewed_regions: { Cardiff: "GB" },
};
const now = "2026-12-21T00:00:00Z";
const job: SourcedJob = {
  externalId: "greenhouse:42",
  title: "Data Pipeline Engineer",
  location: "Swansea, Wales, United Kingdom",
  remote: false,
  workplace: null,
  salaryText: null,
  salaryMin: null,
  salaryMax: null,
  url: "https://job-boards.eu.greenhouse.io/example/jobs/42",
  postedAt: "2026-12-20",
  jdText: "Cloud services role description. ".repeat(10),
};
const list = (patch: Partial<SourcedJob> = {}, source: Source = board) =>
  normaliseSource(source, [{ ...job, ...patch }], now);
it("admits new explicit UK technical labels from known boards without a map pin", () => {
  for (const location of [
    "Swansea, Wales, United Kingdom",
    "Reading, UK",
    "Belfast, Northern Ireland, United Kingdom",
    "Remote, United Kingdom",
    "United Kingdom",
  ]) {
    expect(list({ location })[0]).toMatchObject({
      office_ids: [],
      location_label: location,
      location_scope: "regional",
      listing_country: "GB",
      published_at: "2026-12-20T00:00:00.000Z",
    });
  }
  expect(
    list(
      {},
      {
        ...board,
        reviewed_regions: {},
        locations: [
          {
            city_id: "london",
            name: "London",
            office_id: "test",
            country: "United Kingdom",
            country_code: "GB",
          },
        ],
      },
    ),
  ).toHaveLength(1);
});
it("holds ambiguous cases and preserves existing approvals", () => {
  for (const location of [
    "Swansea",
    "London, Ontario",
    "Remote",
    "Outside UK",
    "Outside, UK",
    "New York, UK",
    "New South Wales, Australia",
    "UK; USA",
    "Remote - EMEA",
    "Newcastle, GB / US",
  ])
    expect(list({ location }), location).toEqual([]);
  for (const title of [
    "NHS Software Engineer",
    "Security Guard",
    "Talent Pool - Software Engineer",
    "Marketing Director",
    "Software Engineer - Talent Pipeline",
  ])
    expect(list({ title }), title).toEqual([]);
  for (const patch of [
    { postedAt: "2026-11-29" },
    { postedPrecision: "unknown" as const },
    { jdText: "short" },
    { url: "https://job-boards.greenhouse.io/another/jobs/42" },
    { url: "https://example.org/job/42" },
  ])
    expect(list(patch)).toEqual([]);
  expect(list({}, { ...board, reviewed_regions: {} })).toEqual([]);
  expect(list({}, { ...board, company_name: "NHS Trust" })).toEqual([]);
  expect(
    list({ location: "Cardiff", title: "Marketing Director" }),
  ).toHaveLength(1);
  expect(
    list(
      {},
      { ...board, reviewed_regions: { Cardiff: "GB", [job.location!]: "IE" } },
    )[0].listing_country,
  ).toBe("IE");
});
it("keeps admission patterns aligned with the database", () => {
  const sql = readFileSync(
    new URL(
      "../supabase/migrations/202612210119_uk_technical_coverage.sql",
      import.meta.url,
    ),
    "utf8",
  );
  for (const [name, pattern] of Object.entries({
    label: ukLabel,
    conflict: ukConflict,
    tech: ukTechTitle,
  }))
    expect(sql.split("$" + name + "$")[1]).toBe(
      pattern.source.replaceAll("\\b", "\\y"),
    );
});
