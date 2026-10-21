import { describe, expect, it } from "vitest";
import { PRICING, isOpenCompany, isOpenRole, lockNumber, perDay, redactPage, savingVsMonthly } from "./accessRules";
import { tourRoute } from "./useExplored";

describe("free access", () => {
  const companies = Array.from({ length: 4000 }, (_, i) => `greenhouse-company-${i * 7919}`);
  it("opens about one company in four and half of their roles, stably", () => {
    const open = companies.filter(isOpenCompany);
    expect(open.length / companies.length).toBeGreaterThan(0.22);
    expect(open.length / companies.length).toBeLessThan(0.28);
    const roles = Array.from({ length: 2000 }, (_, i) => `${open[0]}-role-${i}`);
    const share = roles.filter((r) => isOpenRole(r, open[0])).length / roles.length;
    expect(share).toBeGreaterThan(0.45);
    expect(share).toBeLessThan(0.55);
    expect(isOpenRole(roles[0], companies.find((c) => !isOpenCompany(c))!)).toBe(false);
    expect(companies.filter(isOpenCompany)).toEqual(open);
  });
  it("masks a locked company completely and a locked role partly", () => {
    const shut = companies.find((c) => !isOpenCompany(c))!;
    const open = companies.find(isOpenCompany)!;
    const openRole = Array.from({ length: 50 }, (_, i) => `${open}-r${i}`).find((r) => isOpenRole(r, open))!;
    const lockedRole = Array.from({ length: 50 }, (_, i) => `${open}-r${i}`).find((r) => !isOpenRole(r, open))!;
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
    const masked = page.items[0].job;
    expect(JSON.stringify(page.items[0])).not.toContain("Secret");
    expect(JSON.stringify(page.items[0])).not.toContain(shut);
    expect(JSON.stringify(page.items[0])).not.toContain("jobs.ashbyhq.com");
    expect(masked).toMatchObject({ title: "Locked role", source_url: "", locked: true, company: { name: `Company #${lockNumber(shut)}`, website: "" } });
    expect(masked.offices[0]).toMatchObject({ lat: 51.5, lng: -0.1 });
    expect(page.items[0].office_id).toBe(masked.offices[0].id);
    expect(isOpenCompany(masked.company.id)).toBe(false);
    expect(lockNumber(masked.company.id)).toBe(lockNumber(shut));
    expect(page.items[1]).toMatchObject({ title: "Designer", source_url: "b" });
    expect(page.items[2]).toMatchObject({ title: "Analyst", source_url: "", locked: true });
  });
  it("keeps a locked company's board summary private and an open one's visible", () => {
    const shut = companies.find((c) => !isOpenCompany(c))!;
    const open = companies.find(isOpenCompany)!;
    const summary = (id: string) =>
      JSON.parse(redactPage(JSON.stringify({ items: [], total: 0, company_summary: { company_id: id, open: 3, places: [{ place: "New York", count: 2 }] } }))).company_summary;
    expect(summary(shut)).toBeNull();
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
