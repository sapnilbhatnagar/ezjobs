import { describe, expect, it } from "vitest";
import { build, type Feed } from "../../scripts/index/build.ts";
import type { Light } from "../../server/jobLight.ts";
import { decode } from "../../shared/jobIndex/codec.ts";
import { JobIndex } from "../../shared/jobIndex/engine.ts";
import { largestLists, publicAddresses, techPages } from "./announce.ts";
import { sitemap } from "./render.ts";
import { lastWeek, monday, REPORT, reportPaths, reports, span, type Week, weekOf } from "./reports.ts";

const at = (day: string) => Date.parse(day) / 1000, now = Date.parse("2026-12-23T09:00:00Z");
const places: [string, string][] = [["Berlin", "DE"], ["London", "GB"], ["New York, NY", "US"], ["Paris", "FR"]];
const feeds = new Map<string, Feed>(places.map(([town, country], c) => [`greenhouse:firm${c}`, {
  names: [`${town.split(",")[0]} Works`],
  // One advert every three hours, so the days before and after the week are covered too. Each tenth has no date of its own.
  lights: Array.from({ length: 120 - c * 10 }, (_, n): Light => ({ id: `${c}-${n}`, title: `${["Data Analyst", "Backend Engineer", "Product Manager"][n % 3]} ${n}`, label: town, country, url: `https://firm${c}.example.com/${n}`, posted: n % 10 ? now / 1000 - n * 3 * 3600 : undefined, work: n % 4 ? 0 : 1 }) as Light),
}]));
const ix = new JobIndex(await decode(build({ feeds, catalogue: [], cities: [], registered: new Set(), now }).file));

describe("the weekly hiring report", () => {
  it("runs from Monday to Sunday and stays open to late adverts for three days", () => {
    for (const day of ["2026-12-14T00:00:00Z", "2026-12-17T12:00:00Z", "2026-12-20T23:59:59Z"]) expect(monday(at(day)), day).toBe(at("2026-12-14T00:00:00Z"));
    expect(lastWeek(at("2026-12-23T23:59:59Z"))).toMatchObject({ name: "2026-12-14", open: true });
    expect(lastWeek(at("2026-12-24T00:00:00Z"))).toMatchObject({ name: "2026-12-14", open: false });
    expect(lastWeek(at("2026-12-28T00:00:00Z"))).toMatchObject({ name: "2026-12-21", open: true });
    expect(["2026-12-14", "2026-11-30", "2026-12-28"].map((from) => span({ from } as Week))).toEqual(["14 to 20 December 2026", "30 November to 6 December 2026", "28 December 2026 to 3 January 2027"]);
  });
  const w = weekOf(ix, at("2026-12-14T00:00:00Z"));
  it("counts only adverts the employer dated inside the week", () => {
    let expected = 0;
    for (const [, feed] of feeds) expected += feed.lights.filter((l) => l.posted !== undefined && l.posted >= at("2026-12-14T00:00:00Z") && l.posted < at("2026-12-21T00:00:00Z")).length;
    expect(w.jobs).toBe(expected);
    expect(w.jobs).toBeGreaterThan(150);
    expect(w).toMatchObject({ from: "2026-12-14", employers: 4, countries: 4 });
    expect(w.lands.reduce((s, l) => s + l[2], 0)).toBe(w.jobs);
    expect(w.work.reduce((s, n) => s + n, 0)).toBe(w.jobs);
    expect(w.lands.every((l, i) => !i || w.lands[i - 1][2] >= l[2])).toBe(true);
  });
  it("writes each week at an address of its own and answers its questions in words the page shows", () => {
    const html = reports(ix, [w], `${REPORT}/2026-12-14`)!, text = html.slice(html.indexOf("<body>"));
    expect(html).toContain(`Hiring report, 14 to 20 December 2026: ${w.jobs} new jobs`);
    const asked = JSON.parse(/<script type="application\/ld\+json">(.*?)<\/script>/s.exec(html)![1]).find((s: { "@type": string }) => s["@type"] === "FAQPage").mainEntity;
    expect(asked.length).toBeGreaterThan(2);
    for (const q of asked) { expect(text).toContain(`<h2>${q.name}</h2>`); expect(text).toContain(q.acceptedAnswer.text.replaceAll("&", "&amp;")); }
    expect(text).toContain("Late adverts can still join until 23 December 2026");
    expect(reports(ix, [w], REPORT)).toContain(`href="${REPORT}/2026-12-14"`);
    for (const path of [`${REPORT}/2026-12-07`, `${REPORT}/2026-12-14/csv`, `${REPORT}/latest`]) expect(reports(ix, [w], path), path).toBeNull();
    expect(reports(ix, [], REPORT)).toBeNull();
  });
  it("tells search engines about every week", () => {
    expect(reportPaths([])).toEqual([]);
    expect(sitemap(ix, 0, reportPaths([w]))).toContain(`<loc>https://www.ezjobs.company${REPORT}/2026-12-14</loc>`);
    expect(publicAddresses(ix, reportPaths([w]))).toEqual(expect.arrayContaining([REPORT, `${REPORT}/2026-12-14`]));
    expect(sitemap(ix, 0)).not.toContain(REPORT);
  });
  it("names technology pages before the others, and leaves none out", () => {
    const tech = techPages(ix), all = publicAddresses(ix), first = all.findIndex((path) => !tech(path));
    expect([tech("/jobs/role/backend-engineer"), tech("/jobs/germany/berlin/role/data-analyst"), tech("/jobs/germany/berlin"), tech("/jobs/salaries/sales-manager")]).toEqual([true, true, false, false]);
    expect(first).toBeGreaterThan(0);
    expect(all.slice(first).some(tech)).toBe(false);
    expect(new Set(all).size).toBe(all.length);
    for (const path of [...ix.pages.keys(), ...ix.salaries.keys()]) expect(all).toContain(path);
    const daily = largestLists(ix);
    expect(tech(daily[0])).toBe(true);
    expect([...daily].sort()).toEqual([...ix.pages.keys()].filter((path) => !path.startsWith("/jobs/company/")).sort());
  });
});
