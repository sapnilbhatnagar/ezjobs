import { beforeEach, describe, expect, it, vi } from "vitest";
import { companies } from "../data/companies";
import {
  createShortlistLink,
  mergeShortlist,
  priorityFor,
  readPriorities,
  readShortlistLink,
} from "./shortlist";
const [first, second] = companies[0].jobs.map((job) => job.id);
describe("prioritised shortlist and device handoff", () => {
  beforeEach(() => vi.stubGlobal("localStorage", { getItem: () => null }));
  it("keeps unranked saves interested and validates persisted priorities", () => {
    expect(priorityFor(first, {})).toBe("interested");
    vi.stubGlobal("localStorage", {
      getItem: () =>
        JSON.stringify({ [first]: "top", [second]: "unknown", invalid: "top" }),
    });
    expect(readPriorities()).toEqual({ [first]: "top" });
  });
  it("tolerates malformed or unavailable browser storage", () => {
    vi.stubGlobal("localStorage", { getItem: () => "[1,2]" });
    expect(readPriorities()).toEqual({});
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw Error("denied");
      },
    });
    expect(readPriorities()).toEqual({});
  });
  it("transfers a deduplicated snapshot in the fragment without query state", () => {
    const url = new URL(
      createShortlistLink(
        "https://ezjobs.example/?q=private#old",
        [first, first, second],
        { [first]: "top" },
      ),
    );
    expect(url.search).toBe("");
    expect(readShortlistLink(url.hash)).toEqual({
      saved: [first, second],
      priorities: { [first]: "top", [second]: "interested" },
    });
  });
  it("rejects unknown versions, catalogue IDs, priorities and malformed input", () => {
    for (const hash of [
      "#shortlist=2,unknown:top",
      "#shortlist=1,unknown:top",
      `#shortlist=1,${first}:urgent`,
      `#shortlist=1,${first}:top:extra`,
      "#shortlist=1",
      "#shortlist=" + "x".repeat(10001),
    ])
      expect(readShortlistLink(hash)).toBeNull();
    expect(() =>
      createShortlistLink("https://ezjobs.example", [], {}),
    ).toThrow();
  });
  it("can transfer the full current catalogue within the import size limit", () => {
    const ids = companies.flatMap((company) =>
      company.jobs.map((job) => job.id),
    );
    const link = new URL(
      createShortlistLink("https://ezjobs.example", ids, {}),
    );
    expect(readShortlistLink(link.hash)?.saved).toHaveLength(ids.length);
  });
  it("merges incoming priorities without deleting existing saved roles", () => {
    expect(
      mergeShortlist(
        { saved: [first], priorities: { [first]: "later" } },
        {
          saved: [first, second],
          priorities: { [first]: "top", [second]: "interested" },
        },
      ),
    ).toEqual({
      saved: [first, second],
      priorities: { [first]: "top", [second]: "interested" },
    });
  });
});
