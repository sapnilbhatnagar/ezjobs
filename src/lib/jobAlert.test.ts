import { beforeEach, expect, it, vi } from "vitest";
import { ROLE_TYPES } from "./queryIntent";
import { indexQuery } from "./jobIndex";
import { heldSearch, holdAlert, takeAlert } from "./jobAlert";
beforeEach(() => {
  const kept = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
  vi.stubGlobal("location", { search: "?city=london" });
});

it("brings a new account back to the same search, once", () => {
  expect(heldSearch()).toBeNull();
  holdAlert("city=london&tech_only=true");
  expect(heldSearch()).toBe("/?city=london");
  expect(takeAlert("city=world")).toBe(false);
  expect(takeAlert("city=london&tech_only=true")).toBe(true);
  expect(takeAlert("city=london&tech_only=true")).toBe(false);
});
it("forgets a search after a day and never leaves the site", () => {
  localStorage.setItem("ezjobs.pending-alert", JSON.stringify({ ask: "a", search: "?city=london", at: Date.now() - 86400_001 }));
  expect(heldSearch()).toBeNull();
  localStorage.setItem("ezjobs.pending-alert", JSON.stringify({ ask: "a", search: "/evil.example", at: Date.now() }));
  expect(heldSearch()).toBeNull();
});
it("fits every role type in what the database accepts", () => {
  for (const type of ROLE_TYPES) expect(indexQuery({ city: "country:GB", query: "x".repeat(160), roles: type.titles, team: "Data & analytics", workplace: "On-site", company: "y".repeat(80), min_salary: 100000, senior_only: true, sponsor_only: true, tech_only: true }).length, type.label).toBeLessThanOrEqual(1000);
});
