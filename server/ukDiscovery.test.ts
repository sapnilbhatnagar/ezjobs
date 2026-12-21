import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it, vi } from "vitest";
import { employerLeads, priorities } from "../scripts/backend/uk-employers.ts";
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

it("shortlists registered names and trading names without authorising publication", () => {
  const csv = [
    "Organisation Name,Town/City,County,Type & Rating,Route",
    "Amet Software Ltd,Leeds,,Worker (A rating),Skilled Worker",
    "Kestrel Services t/a Lime Leaf,Cardiff,,Worker (A rating),Skilled Worker",
    "NHS Trust t/a Good Care,Belfast,,Worker (A rating),Skilled Worker",
    "Cloud Recruitment Ltd,London,,Worker (A rating),Skilled Worker",
    "Acorn Limited,Stirling,,Worker (A rating),Skilled Worker",
    "Bath Ltd,Bath,,Worker (A rating),Skilled Worker",
  ].join("\n");
  expect(
    employerLeads(
      csv,
      {
        greenhouse: [
          "limeleaf",
          "LimeLeaf",
          "goodcare",
          "acorn",
          "bath",
          "cloudrecruitment",
        ],
        lever: [
          "eu/amet-software",
          "invalid/amet-software",
          "amet-software-referrals",
        ],
        teamtailor: ["lime.leaf", "limeleaf", "limeleaf-testboard"],
        ashby: ["unrelated"],
      },
      ["Greenhouse:ACORN"],
    ),
  ).toEqual([
    { board: "lever:eu/amet-software", techHint: true },
    { board: "greenhouse:limeleaf", techHint: false },
    { board: "teamtailor:limeleaf", techHint: false },
  ]);
});

it("ranks unique UK technology leads and ages them on conditional reads", () => {
  const engineer = {
    ...role("Haywards Heath"),
    title: "Senior Software Engineer",
  };
  const previous = update(
    undefined,
    Object.assign(
      [
        engineer,
        engineer,
        {
          ...role("London"),
          title: "Account Executive - Cloud and Technology",
        },
        { ...role("Remote UK"), title: "NHS Software Developer" },
        role("New York"),
        role("New London"),
      ],
      { etag: "v1" },
    ),
    now,
  );
  expect(previous.dates).toHaveLength(2);
  expect(previous.techDates).toEqual([now]);
  const unchanged = Object.assign([], { notModified: true });
  expect(update(previous, unchanged, now + 1).techDates).toEqual([now]);
  expect(update(previous, unchanged, now + 22 * 86400000).techDates).toEqual(
    [],
  );
});

it("prioritises independent register leads without bypassing backoff or holds", () => {
  const hints = new Map([
    ["ashby:tech", true],
    ["ashby:sponsor", false],
    ["ashby:nhs", true],
  ]);
  const ranked = candidates(
    "ashby",
    ["other", "Tech", "london", "sponsor", "nhs"],
    { boards: {}, paused: {} },
    now,
    hints,
  );
  expect(ranked.map((x) => x.slug)).toEqual([
    "Tech",
    "london",
    "sponsor",
    "other",
  ]);
  expect(
    candidates(
      "ashby",
      ["Tech"],
      { boards: {}, paused: { ashby: now + 1 } },
      now,
      hints,
    ),
  ).toEqual([]);
});

it("keeps the previous priority list during a register outage and backs off", async () => {
  const dir = mkdtempSync(join(tmpdir(), "ezjobs-uk-"));
  const path = join(dir, "priorities");
  const fetchRegister = vi.fn().mockRejectedValue(new Error("offline"));
  vi.stubGlobal("fetch", fetchRegister);
  try {
    writeFileSync(
      path,
      JSON.stringify({
        due: now,
        leads: [{ board: "ashby:Sample", techHint: true }],
      }),
    );
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect((await priorities(path, {}, now)).get("ashby:sample")).toBe(true);
    expect((await priorities(path, {}, now + 3600000)).size).toBe(1);
    expect(fetchRegister).toHaveBeenCalledTimes(1);
  } finally {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    rmSync(dir, { recursive: true });
  }
});
