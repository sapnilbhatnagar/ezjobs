import { describe, expect, it } from "vitest";
import {
  currentPosting,
  directoryLeads,
  latestEvidence,
  overlappingBoards,
  screen,
  type Market,
} from "../scripts/backend/bulkFeeds.ts";
import type { SourcedJob } from "./atsAdapters.ts";

const now = Date.parse("2026-12-19T12:00:00Z");
const london: Market = {
  office_id: "london",
  city_id: "london",
  name: "London",
  country: "United Kingdom",
  country_code: "GB",
};
function job(n: number, fields: Partial<SourcedJob> = {}): SourcedJob {
  return {
    externalId: "ashby:" + n,
    title: "Engineer " + n,
    location: "London",
    postedAt: new Date(now).toISOString(),
    url: "https://jobs.ashbyhq.com/sample/" + n,
    jdText: null,
    salaryText: null,
    salaryMin: null,
    salaryMax: null,
    workplace: null,
    remote: null,
    ...fields,
  };
}

describe("board discovery and evidence", () => {
  it("accepts provider tokens only, normalises regions and ignores supplied URLs", () => {
    const row = (provider: string, slug: string, region = "US") =>
      [
        provider,
        slug,
        '"Name, Inc."',
        "https://untrusted.example",
        "https://untrusted.example",
        8,
        "observed",
        region,
      ].join(",");
    expect(
      directoryLeads(
        [
          row("ashby", "a.b"),
          row("ashby", "A.B"),
          row("lever", "sample", "EU"),
          row("other", "bad"),
          row("ashby", "Clera"),
          row("greenhouse", "cfoinsights"),
          row("greenhouse", "unitedmedia"),
          row("lever", "../bad"),
          row("lever", "eu/bad"),
          row("greenhouse", "a.b"),
          row("ashby", "nhs-jobs"),
          row("ashby", "fake/demo"),
        ].join("\r\n"),
      ),
    ).toEqual([
      { provider: "ashby", slug: "a.b", volume: 8 },
      { provider: "lever", slug: "eu/sample", volume: 8 },
    ]);
  });
  it("uses the inclusive 21-day cut-off with no future dates", () => {
    const cutoff = now - 21 * 86400000;
    expect(currentPosting(new Date(cutoff).toISOString(), now)).toBe(true);
    for (const value of [
      null,
      "bad",
      new Date(cutoff - 1).toISOString(),
      new Date(now + 1).toISOString(),
    ])
      expect(currentPosting(value, now)).toBe(false);
  });
  it("counts one unseen posting once and rejects stale, uncertain or unrelated records", () => {
    const result = screen(
      [
        job(1),
        job(2, { postedAt: null }),
        job(3, { postedPrecision: "unknown" }),
        job(4, { location: "London, Ontario" }),
        job(5, { url: "http://example.org" }),
        job(6, { title: " " }),
        job(7, { externalId: "ashby:undefined" }),
        job(8),
      ],
      [london],
      new Set(["ashby:1"]),
      now,
    );
    expect(result.fresh.map((j) => [j.id, j.places])).toEqual([
      ["ashby:8", ["london"]],
    ]);
  });
  it("flags repeated IDs, URLs and title plus place for review", () => {
    const result = screen(
      [
        job(1),
        job(2, { externalId: "ashby:1" }),
        job(3, { url: job(1).url }),
        job(4, { title: " ENGINEER  1 " }),
      ],
      [london],
      new Set(),
      now,
    );
    expect(result.conflicts).toBe(3);
  });
  it("does not reuse a successful scan after a subsequent failure", () => {
    const row = {
      board: "ashby:test",
      checked: 100,
      raw: 0,
      conflicts: 0,
      fresh: [],
    };
    const log = [{ board: row.board, checked: 101, failed: true }, row]
      .map((v) => JSON.stringify(v))
      .join("\n");
    expect(latestEvidence(log).get(row.board)?.failed).toBe(true);
  });
  it("holds cross-posted inventory even with new source IDs while allowing incidental overlap", () => {
    const row = (name: string, total: number) => ({
      board: name,
      raw: total,
      checked: now,
      ...screen(
        Array.from({ length: total }, (_, i) =>
          job(i, { externalId: name + ":" + i }),
        ),
        [london],
        new Set(),
        now,
      ),
    });
    const held = overlappingBoards([row("a", 8), row("b", 5), row("c", 3)]);
    expect([...held.keys()].sort()).toEqual(["a", "b"]);
  });
});
