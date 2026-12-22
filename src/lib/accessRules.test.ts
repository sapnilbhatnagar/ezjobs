import { describe, expect, it } from "vitest";
import { PRICING, fnv1a, isOpenCompany, isOpenRole, perDay, redactPage, savingVsMonthly } from "./accessRules";
import { tourRoute } from "./useExplored";

describe("free access", () => {
  const companies = Array.from({ length: 4000 }, (_, i) => `greenhouse-company-${i * 7919}`);
  const free = (id: string) => isOpenRole(id + "-role-1", id);
  it("opens every listed role at half of the employers and keeps what was free before", () => {
    const share = companies.filter(free).length / companies.length;
    expect(share).toBeGreaterThan(0.45);
    expect(share).toBeLessThan(0.55);
    const roles = companies.flatMap((c) => [1, 2, 3].map((n) => [`${c}-role-${n}`, c]));
    const before = roles.filter(([id, c]) => fnv1a(`company:${c}`) % 4 === 0 && fnv1a(`role:${id}`) % 2 === 0);
    expect(before.length).toBeGreaterThan(1000);
    expect(before.every(([id, c]) => isOpenRole(id, c))).toBe(true);
    expect(isOpenRole("lk-4-role", companies.find(free)!)).toBe(false);
  });
  it("keeps the first share for the wider index, which search engines do not list", () => {
    const open = companies.filter(isOpenCompany);
    expect(open.length / companies.length).toBeGreaterThan(0.22);
    expect(open.length / companies.length).toBeLessThan(0.28);
    const roles = Array.from({ length: 2000 }, (_, i) => `${open[0]}-x${i.toString(16).padStart(12, "0")}`);
    const share = roles.filter((r) => isOpenRole(r, open[0])).length / roles.length;
    expect(share).toBeGreaterThan(0.45);
    expect(share).toBeLessThan(0.55);
    expect(isOpenRole(roles[0], companies.find((c) => !isOpenCompany(c))!)).toBe(false);
    expect(companies.filter(isOpenCompany)).toEqual(open);
  });
  it("shows names and titles but protects descriptions and apply links", () => {
    const shut = companies.find((c) => !free(c))!;
    const open = companies.find(isOpenCompany)!;
    const openRole = `${open}-r1`;
    const lockedRole = Array.from({ length: 50 }, (_, i) => `${open}-x${i.toString(16).padStart(12, "0")}`).find((r) => !isOpenRole(r, open))!;
    const page = JSON.parse(
      redactPage(
        JSON.stringify({
          items: [
            { job: { id: `${shut}-1`, title: "Staff Engineer", source_url: "a", company: { id: shut, name: "Secret Ltd", website: "https://secret.example", careers_url: "https://jobs.ashbyhq.com/secret" }, offices: [{ id: `london-${shut}`, lat: 51.5, lng: -0.1 }] }, office_id: `london-${shut}`, role_count: 3 },
            { id: openRole, title: "Designer", source_url: "b", company: { id: open, name: "Open Co" } },
            { id: lockedRole, title: "Analyst", source_url: "c", company: { id: open, name: "Open Co" } },
          ],
        }),
      ),
    );
    expect(page.items[0].job).toMatchObject({
      title: "Staff Engineer", source_url: "", locked: true,
      description: null, company: { name: "Secret Ltd", id: shut },
    });
    expect(page.items[0].office_id).toBe(page.items[0].job.offices[0].id);
    expect(page.items[1]).toMatchObject({ title: "Designer", source_url: "b" });
    expect(page.items[2]).toMatchObject({ title: "Analyst", source_url: "", locked: true });
  });
  it("shows board counts for every employer", () => {
    const shut = companies.find((c) => !isOpenCompany(c))!;
    const open = companies.find(isOpenCompany)!;
    const summary = (id: string) =>
      JSON.parse(redactPage(JSON.stringify({ items: [], total: 0, company_summary: { company_id: id, open: 3, places: [{ place: "New York", count: 2 }] } }))).company_summary;
    expect(summary(shut)).toMatchObject({ open: 3 });
    expect(summary(open)).toMatchObject({ open: 3 });
  });
  it("describes prices in friendly daily terms", () => {
    expect(PRICING.map(perDay)).toEqual([57, 40, 31]);
    expect(PRICING.map(savingVsMonthly)).toEqual([0, 0, 23]);
  });
});

describe("map tour route", () => {
  it("walks nearest first from the start", () => {
    const places = [{ id: "far", lat: 51.6, lng: 0 }, { id: "near", lat: 51.501, lng: 0 }, { id: "mid", lat: 51.55, lng: 0 }];
    expect(tourRoute(places, { lat: 51.5, lng: 0 }).map((p) => p.id)).toEqual(["near", "mid", "far"]);
  });
});
