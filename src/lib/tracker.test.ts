import { afterEach, describe, expect, it, vi } from "vitest";
import { companies } from "../data/companies";
import {
  ensureApplications,
  moveApplication,
  updateApplication,
  needsAttention,
  readApplications,
  applyTrackerOrder,
  moveInOrder,
  readTrackerOrder,
} from "./tracker";
const id = companies[0].jobs[0].id;
const at = "2026-10-17T12:00:00Z";
const initial = () => ensureApplications([], [id, id], { [id]: "top" }, at);
afterEach(() => vi.unstubAllGlobals());
describe("application lifecycle", () => {
  it("promotes a top pick once and preserves its application after unsaving or changing priority", () => {
    const records = initial();
    expect(records).toHaveLength(1);
    expect(ensureApplications(records, [id], { [id]: "top" })).toBe(records);
    expect(ensureApplications(records, [], {})).toBe(records);
    expect(ensureApplications(records, [id], { [id]: "later" })).toBe(records);
    expect(ensureApplications([], [id, "unknown"], {})).toEqual([]);
  });
  it("records explicit submission and keeps the original submission date through later stages", () => {
    const record = initial()[0];
    expect(record.appliedAt).toBeNull();
    expect(moveApplication(record, "Prioritised")).toBe(record);
    const applied = moveApplication(record, "Applied", at);
    expect(applied.appliedAt).toBe(at);
    const interview = moveApplication(
      applied,
      "Interview",
      "2026-10-20T12:00:00Z",
    );
    expect(interview.appliedAt).toBe(at);
    expect(interview.events[0].text).toBe("Moved to Interview");
    expect(moveApplication(interview, "Preparing").appliedAt).toBeNull();
  });
  it("saves bounded notes without duplicate events for unchanged drafts", () => {
    const record = updateApplication(
      initial()[0],
      {
        nextStep: "Adapt my CV",
        notes: "a".repeat(6000),
        followUp: "2026-10-20",
      },
      at,
    );
    expect(record.notes).toHaveLength(5000);
    expect(updateApplication(record, { nextStep: "Adapt my CV" })).toBe(record);
    expect(needsAttention(record, "2026-10-17")).toBe(true);
    const preparing = moveApplication(record, "Preparing");
    expect(needsAttention(preparing, "2026-10-19")).toBe(false);
    expect(needsAttention(preparing, "2026-10-20")).toBe(true);
    expect(
      needsAttention(moveApplication(preparing, "Closed"), "2026-10-21"),
    ).toBe(false);
  });
  it("recovers known applications and rejects malformed, duplicate or unknown storage records", () => {
    const record = initial()[0];
    vi.stubGlobal("localStorage", {
      getItem: () =>
        JSON.stringify([
          record,
          record,
          { ...record, jobId: "unknown" },
          { ...record, stage: "Invalid" },
        ]),
    });
    expect(readApplications()).toEqual([record]);
    vi.stubGlobal("localStorage", { getItem: () => "broken json" });
    expect(readApplications()).toEqual([]);
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw Error("storage denied");
      },
    });
    expect(readApplications()).toEqual([]);
  });
});

describe("tracker order", () => {
  const same = (x: string) => x;
  it("keeps unplaced roles first and placed roles in the saved order", () => {
    expect(applyTrackerOrder(["a", "b", "c", "d"], same, ["c", "a"])).toEqual([
      "b",
      "d",
      "c",
      "a",
    ]);
  });
  it("moves a role before or after another without losing any", () => {
    expect(moveInOrder(["a", "b", "c", "d"], "d", "b", "before")).toEqual([
      "a",
      "d",
      "b",
      "c",
    ]);
    expect(moveInOrder(["a", "b", "c", "d"], "a", "c", "after")).toEqual([
      "b",
      "c",
      "a",
      "d",
    ]);
    expect(moveInOrder(["a", "b"], "a", "a", "after")).toEqual(["a", "b"]);
    expect(moveInOrder(["a", "b"], "x", "a", "after")).toEqual(["a", "b"]);
  });
  it("reads only a bounded list of unique role IDs", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => JSON.stringify(["a", "a", 3, "b", "x".repeat(201)]),
    });
    expect(readTrackerOrder()).toEqual(["a", "b"]);
    vi.stubGlobal("localStorage", { getItem: () => "{bad" });
    expect(readTrackerOrder()).toEqual([]);
  });
});
