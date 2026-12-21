import { regionalBoard } from "../scripts/backend/bulkFeeds.ts";
import { expect, it } from "vitest";
import { key, planScan, rankBoard } from "../scripts/backend/discoveryQueue.ts";

it("only accepts known provider tokens and keeps existing and held boards out", () => {
  const p = planScan(
    "",
    'ashby,"A, Inc",RealCo,2026-01-01',
    {
      ashby: [
        "realco",
        "internal",
        "clera",
        "https://other.test",
        "NHSjobs",
        "already",
      ],
      workable: ["careers"],
      recruitee: ["team", "../bad"],
      unknown: ["no"],
    },
    [{ slug: "Already" }],
    [],
  );
  expect(p.todo.map((x) => x.slug)).toEqual(["RealCo", "careers", "team"]);
  expect(p.available).toBe(3);
});
it("preserves older scans and rotates with a separate limit per provider", () => {
  const rows = {
    lever: Array.from({ length: 150 }, (_, i) => "jobs" + i),
    greenhouse: ["another"],
    ashby: ["next"],
  };
  const p = planScan("", "", rows, [], ["lever:jobs0", key("ashby:next")]);
  expect(p.todo.length).toBe(101);
  expect(p.todo.find((b) => b.provider === "lever")?.slug).toBe("jobs1");
  expect(p.todo.some((b) => b.slug === "another")).toBe(true);
  expect(
    planScan("", "", { lever: ["one"] }, [], [key("lever:one")]).todo.length,
  ).toBe(1);
});
it("only accepts Teamtailor tenants and deduplicates provider roots across directories", () => {
  const scan = planScan(
    "",
    "",
    { breezy: ["studio"], teamtailor: ["team", "example.com", "https://bad"] },
    [],
    [],
    {
      breezy: ["Studio"],
      teamtailor: ["other", "127.0.0.1", "internal", "user@bad"],
    },
  );
  expect(scan.available).toBe(3);
  expect(scan.todo.map((x) => x.slug)).toEqual(["Studio", "other", "team"]);
});

it("restricts new regional intake to reviewed providers and tenant IDs", () => {
  expect(regionalBoard("workable", "allwynuk")).toBe(true);
  expect(regionalBoard("teamtailor", "uk-board")).toBe(true);
  expect(regionalBoard("teamtailor", "careers.example.org")).toBe(false);
  expect(regionalBoard("workable", "other/board")).toBe(false);
  expect(regionalBoard("workable", "nhsjobs")).toBe(false);
  expect(regionalBoard("lever", "eu/board")).toBe(true);
  expect(regionalBoard("ashby", "company.uk")).toBe(true);
  expect(regionalBoard("unknown", "uk-board")).toBe(false);
});

it("considers large Greenhouse boards without bypassing review exclusions", () => {
  const csv = [
    "greenhouse,large,2000,observed,US",
    "greenhouse,known,1500,observed,US",
    "greenhouse,testboard,1200,observed,US",
    "lever,other,2000,observed,US",
  ].join("\n");
  expect(planScan(csv, "", {}, [{ slug: "known" }], []).todo).toEqual([
    { provider: "greenhouse", slug: "large" },
  ]);
});

it("retains small UK leads without promoting town hints, NHS jobs or repeated ads", () => {
  const local = { title: "Commercial Manager", countries: ["GB"], url: "a" };
  const foreign = { title: "Data Scientist", countries: ["US"], url: "b" };
  expect(rankBoard("sample", [foreign, { ...local, countries: [] }])).toBeNull();
  expect(rankBoard("sample", [{ ...local, title: "NHS Administrator" }])).toBeNull();
  expect(rankBoard("sample", [foreign, local, local, { ...local, url: "c" }]))
    .toMatchObject({ count: 2, uk: 1, sample: local.title });
});
