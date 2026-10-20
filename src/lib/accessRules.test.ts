import { describe, expect, it } from "vitest";
import { PRICING, isOpenRole, perDay, redactPage, savingVsMonthly } from "./accessRules";
import { tourRoute } from "./useExplored";

describe("free access", () => {
  it("opens about one role in ten, stably", () => {
    const ids = Array.from({ length: 5000 }, (_, i) => `greenhouse-company-${i * 7919}`);
    const share = ids.filter(isOpenRole).length / ids.length;
    expect(share).toBeGreaterThan(0.08);
    expect(share).toBeLessThan(0.12);
    expect(ids.filter(isOpenRole)).toEqual(ids.filter(isOpenRole));
  });
  it("removes links and text from locked roles only", () => {
    const open = Array.from({ length: 100 }, (_, i) => `r-${i}`).find(isOpenRole)!;
    const locked = Array.from({ length: 100 }, (_, i) => `r-${i}`).find((id) => !isOpenRole(id))!;
    const page = JSON.parse(
      redactPage(JSON.stringify({ items: [{ id: open, source_url: "a", excerpt: "x" }, { job: { id: locked, source_url: "b", excerpt: "y" } }] })),
    );
    expect(page.items[0].source_url).toBe("a");
    expect(page.items[1].job).toMatchObject({ source_url: "", excerpt: "", locked: true });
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
