import { expect, it } from "vitest";
import { key, planScan } from "../scripts/backend/discoveryQueue.ts";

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
