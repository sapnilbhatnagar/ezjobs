import { expect, it } from "vitest";
import { candidates, update } from "../scripts/backend/uk-discovery.ts";
import { worldCountries } from "./worldIndex.ts";
import type { BoardJobs, SourcedJob } from "./atsAdapters.ts";

const now = Date.parse("2026-12-20T00:00:00Z");
function role(location: string, id = location) {
  return {
    location,
    url: "https://example.org/" + encodeURIComponent(id),
    externalId: "ashby:" + id,
    title: "Data Pipeline Engineer",
    postedAt: new Date(now).toISOString(),
    jdText: "Full job description ".repeat(15),
  } as SourcedJob;
}
it("keeps UK review leads separate from namesakes and repeated links", () => {
  expect(worldCountries("Sydney, New South Wales, Australia")).toEqual(["AU"]);
  expect(worldCountries("New England, United States")).toEqual(["US"]);
  expect(worldCountries("New England; Wales")).toContain("GB");
  const jobs = [
    "London",
    "Cardiff",
    "Belfast",
    "Glasgow",
    "London",
    "London, Ontario",
    "New England",
    "UK remote",
  ].map((s) => role(s));
  expect(update(undefined, jobs, now).dates).toHaveLength(5);
});
it("ages conditional results and drops incomplete or missing snapshots", () => {
  const before = update(
    undefined,
    Object.assign([role("Bath")], { etag: "one" }),
    now,
  );
  const same: BoardJobs = Object.assign([], { notModified: true });
  expect(update(before, same, now + 1)).toMatchObject({
    dates: [now],
    etag: "one",
  });
  expect(update(before, same, now + 22 * 86400000).dates).toEqual([]);
  expect(update(undefined, same, now).failed).toBe(true);
  expect(
    update(before, Object.assign([role("York")], { complete: false }), now)
      .dates,
  ).toEqual([]);
  expect(update(before, null, now).etag).toBeUndefined();
});
it("prioritises UK leads, respects provider backoff and rejects supplied hosts", () => {
  const state = {
    boards: { "teamtailor:london": update(undefined, [], now) },
    paused: { lever: now + 1 },
  };
  expect(
    candidates(
      "teamtailor",
      [
        "company",
        "company",
        "london",
        "ukbank",
        "testboard",
        "nhsjobs",
        "example.org",
      ],
      state,
      now,
    ).map((b) => b.slug),
  ).toEqual(["ukbank", "company"]);
  expect(candidates("lever", ["ukbank"], state, now)).toEqual([]);
});
