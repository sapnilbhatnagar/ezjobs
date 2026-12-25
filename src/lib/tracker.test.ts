import { afterEach, describe, expect, it, vi } from "vitest";
import { companies } from "../data/companies";
import {
  ensureApplications,
  moveApplication,
  updateApplication,
  needsAttention,
  readApplications,
  removeFromTracker,
  applyTrackerOrder,
  moveInOrder,
  readTrackerOrder,
} from "./tracker";
const id = companies[0].jobs[0].id;
const at = "2026-10-17T12:00:00Z";
const initial = () => ensureApplications([], [id, id], { [id]: "top" }, at);
afterEach(() => vi.unstubAllGlobals());
describe("application lifecycle", () => {
  it.each(["top", "later", "interested"] as const)("keeps an unsaved %s role as Interested after confirmed removal", priority => {
    const next = removeFromTracker({
      saved: ["other"], priorities: { [id]: priority }, applications: initial(), trackerOrder: [id, "other"],
    }, id)!;
    expect(next).toEqual({ saved: ["other", id], priorities: { [id]: "interested" }, applications: [], trackerOrder: ["other"] });
    expect(ensureApplications(next.applications, next.saved, next.priorities)).toEqual([]);
    expect(removeFromTracker(next, id)).toBeNull();
  });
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

import { addDays, daysInStage, dueLabel, followUpCalendar, weeklyMomentum } from "./tracker";
describe("tracker insights", () => {
  const base = {
    jobId: "greenhouse-x-1",
    stage: "Applied" as const,
    createdAt: "2026-10-01T09:00:00Z",
    updatedAt: "2026-10-18T09:00:00Z",
    appliedAt: "2026-10-18T09:00:00Z",
    nextStep: "Chase recruiter",
    followUp: "2026-10-22",
    notes: "",
    events: [{ at: "2026-10-18T09:00:00Z", text: "Moved to Applied" }],
  };
  it("counts days in the current stage from the latest move", () => {
    expect(daysInStage(base, new Date("2026-10-20T10:00:00Z"))).toBe(2);
    expect(daysInStage({ ...base, events: [] }, new Date("2026-10-20T10:00:00Z"))).toBe(19);
  });
  it("describes follow-up dates in words", () => {
    expect(dueLabel("2026-10-18", "2026-10-20")).toEqual({ label: "Overdue by 2 days", tone: "overdue" });
    expect(dueLabel("2026-10-20", "2026-10-20")?.tone).toBe("today");
    expect(dueLabel("2026-10-21", "2026-10-20")?.label).toBe("Tomorrow");
    expect(dueLabel("2026-10-24", "2026-10-20")?.label).toBe("In 4 days");
    expect(dueLabel("", "2026-10-20")).toBeNull();
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
  it("summarises the week from application history", () => {
    const m = weeklyMomentum(
      [base, { ...base, jobId: "greenhouse-x-2", stage: "Interview", appliedAt: "2026-10-09T09:00:00Z", followUp: "2026-10-19" }],
      new Date("2026-10-20T10:00:00Z"),
    );
    expect(m).toMatchObject({ appliedThisWeek: 1, appliedLastWeek: 1, interviewing: 1, dueNow: 1, activeDays: 1 });
  });
  it("writes a valid calendar with one all-day event per follow-up", () => {
    const ics = followUpCalendar([{ title: "Designer, Growth; London", company: "Monzo", record: base }], new Date("2026-10-20T10:00:00Z"));
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("DTSTART;VALUE=DATE:20261022");
    expect(ics).toContain("DTEND;VALUE=DATE:20261023");
    expect(ics).toContain("SUMMARY:Follow up: Designer\\, Growth\\; London at Monzo");
    expect(ics.split("\r\n").every((line) => line.length <= 75)).toBe(true);
    expect(followUpCalendar([{ title: "x", company: "y", record: { ...base, followUp: "" } }])).toBe("");
  });
});
