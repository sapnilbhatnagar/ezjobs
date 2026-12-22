import { describe, expect, it } from "vitest";
import { directory, due, pack, permits, unpack, type Board } from "../scripts/index/sweep.ts";
import { upload } from "../scripts/index/upload.ts";
import { approvedBoards } from "../scripts/index/publish.ts";
import { LIGHT_READING } from "./jobLight.ts";
import { readers, relativeDay, siteDate, siteRows, wideSlug, type Reader } from "./wideReaders.ts";

const now = Date.parse("2026-12-22T09:00:00Z"), hour = 3600000;
/** Answers from a fixed set of pages and remembers what was asked for. */
const reader = (pages: Record<string, unknown>, known: Record<string, "skip" | "kept"> = {}) => {
  const asked: string[] = [];
  const r: Reader = { now, known: (id) => known[id], get: async (url) => {
    asked.push(url);
    const hit = Object.entries(pages).find(([part]) => url.includes(part))?.[1];
    return hit === undefined ? null : { text: typeof hit === "string" ? hit : JSON.stringify(hit), json: () => (typeof hit === "string" ? JSON.parse(hit) : hit) };
  } };
  return { r, asked };
};

describe("robots.txt", () => {
  it.each([
    ["User-agent: *\nDisallow: /", "/careers/list", false],
    ["User-agent: *\nDisallow: /admin", "/careers/list", true],
    ["User-agent: *\nDisallow: /\nAllow: /careers", "/careers/list", true],
    ["User-agent: Googlebot\nDisallow: /", "/careers/list", true],
    ["User-agent: EzJobs\nDisallow: /careers\n\nUser-agent: *\nAllow: /", "/careers/list", false],
    ["User-agent: a\nUser-agent: *\nDisallow: /search/*?q=", "/search/?q=", false],
    ["User-agent: *\nDisallow: /*.json$", "/postings.json", false],
    ["User-agent: *\nDisallow: /*.json$", "/postings.json?x=1", true],
    ["User-agent: *\nDisallow:", "/anything", true],
    ["", "/anything", true],
  ])("%j for %s is %s", (rules, path, expected) => expect(permits(rules, path)).toBe(expected));
});

describe("dates", () => {
  it("reads only unmistakable dates", () => {
    expect(["Dec 3, 2026", "3 Dec 2026", "3. Dezember 2026", "03.12.2026", "2026-12-03", "3 déc. 2026"].map((d) => new Date(siteDate(d)).toISOString().slice(0, 10))).toEqual(Array(6).fill("2026-12-03"));
    for (const vague of ["12/03/2026", "03/12/2026", "", "yesterday"]) expect(siteDate(vague), vague).toBeNaN();
  });
  it("treats an open-ended age as unknown", () => {
    expect(relativeDay("Posted Today", now)).toBe("2026-12-22T00:00:00.000Z");
    expect(relativeDay("Posted 5 Days Ago", now)).toBe("2026-12-17T00:00:00.000Z");
    expect(relativeDay("Posted 30+ Days Ago", now)).toBeNull();
  });
});

describe("directory entries", () => {
  it("accepts only each system's own addresses", () => {
    expect(wideSlug("oracle", "https://acme.fa.em2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_2/jobs")).toBe("acme.fa.em2.oraclecloud.com/CX_2");
    expect(wideSlug("bamboohr", "https://acme.bamboohr.com/careers")).toBe("acme");
    expect(wideSlug("workday", "https://acme.wd3.myworkdayjobs.com/en-GB/Careers")).toBe("acme/Careers/wd3");
    for (const link of ["http://acme.bamboohr.com", "https://acme.bamboohr.com:8443/", "https://a.b.bamboohr.com/", "https://bamboohr.com.evil.example/", "https://user@acme.bamboohr.com/", "nonsense"]) expect(wideSlug("bamboohr", link), link).toBeNull();
    expect(wideSlug("successfactors", "https://career5.successfactors.eu/career")).toBeNull();
  });
  it("reads quoted names and keeps the first of two entries for one site", () => {
    expect([...directory("bamboohr", 'name,slug,url\n"Acme, Inc.",acme,https://acme.bamboohr.com/careers\nAgain,acme,https://acme.bamboohr.com/careers\nBad,x,ftp://x')]).toEqual([["acme", "Acme, Inc."]]);
  });
  it("reads approved boards, their confirmed names, and ignores notes", () => expect([...approvedBoards("# read by name\nlever:Acme  # Acme\n\nrippling:beta\noracle:x.oraclecloud.com/CX_1 = M&S\n")]).toEqual([["lever:acme", undefined], ["rippling:beta", undefined], ["oracle:x.oraclecloud.com/cx_1", "M&S"]]));
});

describe("readers", () => {
  it("reads Oracle newest first and stops at the first page that is too old", async () => {
    const list = (from: string, n: number) => ({ items: [{ TotalJobsCount: 900, requisitionList: Array.from({ length: n }, (_, i) => ({ Id: from + i, Title: "Data Analyst", PostedDate: from, PrimaryLocation: "Leeds, United Kingdom", PrimaryLocationCountry: "GB", secondaryLocations: [{ Name: "London, United Kingdom" }], WorkplaceTypeCode: "ORA_HYBRID" })) }] });
    const { r, asked } = reader({ "offset=0": list("2026-12-20", 200), "offset=200": list("2026-10-01", 200), "/sites/CX_1": '<meta property="og:site_name" content="Acme &amp; Co">' });
    const out = (await readers.oracle("acme.fa.em2.oraclecloud.com/CX_1", r))!;
    expect(asked.filter((u) => u.includes("offset="))).toHaveLength(2);
    expect(out).toMatchObject({ employer: "Acme & Co", total: 900 });
    expect(out.jobs[0]).toMatchObject({ location: "Leeds, United Kingdom; London, United Kingdom", workplace: "Hybrid", postedAt: "2026-12-20T00:00:00Z", postedPrecision: "day", country: "GB" });
  });
  it("reads a SuccessFactors list, joins its feed by advert and leaves out old adverts", async () => {
    const row = (id: number, date: string) => `<tr class="data-row"><td><a href="/job/Berlin-Data-Analyst/${id}/">Data &amp; BI Analyst</a><span class="jobLocation">Berlin, DE +2 more&hellip;</span><span class="jobDate">${date}</span></td></tr>`;
    expect(siteRows(row(7, "Dec 20, 2026"))).toEqual([{ path: "/job/Berlin-Data-Analyst/7/", title: "Data & BI Analyst", label: "Berlin, DE", date: Date.UTC(2026, 11, 20) }]);
    // A tile states "Location" as a heading, then the town.
    const field = (name: string, heading: string, value: string) => `<div id="job-9-desktop-section-${name}" class="section-field ${name}"><span id="job-9-desktop-section-${name}-label" class="section-label"> ${heading} </span> <div id="job-9-desktop-section-${name}-value">${value} </div></div>`;
    expect(siteRows(`<ul><li class="job-tile job-id-9"><a class="jobTitle-link" href="/job/San-Francisco-Analyst/9/">Analyst</a>${field("location", "Location", "San Francisco, US")}${field("date", "Date", "Dec 21, 2026")}</li></ul>`)).toEqual([{ path: "/job/San-Francisco-Analyst/9/", title: "Analyst", label: "San Francisco, US", date: Date.UTC(2026, 11, 21) }]);
    const { r } = reader({ "startrow=0": "<html>" + row(7, "Dec 20, 2026") + row(8, "Jan 5, 2026"), "sitemal.xml": "<item><g:id>7</g:id><description><![CDATA[<p>Build reports.</p>]]></description><g:location>Berlin, DE, 10115</g:location><g:employer>Acme SE</g:employer></item>" });
    const out = (await readers.successfactors("careers.acme.example", r))!;
    expect(out.employer).toBe("Acme SE");
    expect(out.jobs).toHaveLength(1);
    expect(out.jobs[0]).toMatchObject({ externalId: "successfactors:7", country: "DE", url: "https://careers.acme.example/job/Berlin-Data-Analyst/7/" });
    expect(out.jobs[0].jdText).toContain("Build reports.");
  });
  it("opens each new advert once and never an unsuitable or known one", async () => {
    const items = [["a", "Data Analyst"], ["b", "Line Cook"], ["c", "Product Manager"], ["d", "Tax Manager"]].map(([id, name]) => ({ id, name, url: "https://ats.rippling.com/acme/jobs/" + id, locations: [{ name: "London", countryCode: "GB", workplaceType: "REMOTE" }] }));
    const { r, asked } = reader({ "?page=0": { items, totalPages: 1 }, "/jobs/a": { name: "Data Analyst", createdOn: "2026-12-19", companyName: "Acme", description: { role: "<p>Text</p>" }, payRangeDetails: [{ frequency: "YEAR", rangeStart: 50000, rangeEnd: 60000, currency: "GBP" }] } }, { c: "kept", d: "skip" });
    const out = (await readers.rippling("acme", r))!;
    expect(asked.filter((u) => /\/jobs\/\w$/.test(u))).toHaveLength(1);
    expect(out).toMatchObject({ employer: "Acme", kept: ["c"], skipped: ["b", "d"] });
    expect(out.jobs[0]).toMatchObject({ workplace: "Remote", salaryMin: 50000, salaryCurrency: "GBP" });
  });
  it("returns nothing for a missing site, which is not the same as an empty one", async () => {
    for (const lane of ["oracle", "rippling", "bamboohr", "pinpoint", "successfactors"] as const) expect(await readers[lane]("x/y", reader({}).r), lane).toBeNull();
    expect(await readers.bamboohr("acme", reader({ "careers/list": { result: [] } }).r)).toMatchObject({ jobs: [] });
  });
});

describe("keeping state", () => {
  it("returns to hiring sites daily, quiet ones weekly and broken ones ever more rarely", () => {
    const b = (more: Partial<Board>) => (due({ at: 0, ok: true, fails: 0, lights: [], ...more }) / hour);
    expect(b({ v: LIGHT_READING, lights: [{} as never] })).toBe(20);
    expect(b({ v: LIGHT_READING })).toBe(168);
    // Read under older rules, any site may now have roles that qualify, so it is due at once.
    expect(b({})).toBe(0);
    expect(b({ lights: [{} as never] })).toBe(0);
    expect([0, 1, 9].map((fails) => b({ ok: false, fails }))).toEqual([72, 144, 720]);
    const state = new Map([["acme", { at: 1, ok: true, fails: 0, lights: [] }]]);
    expect(unpack(pack(state))).toEqual(state);
  });
  it("sends only changed packs, then the index, then the switch", async () => {
    const calls: string[] = [], send = async (path: string) => { calls.push(path); return null; };
    const result = { head: { version: "v123", roles: 2 } as never, file: new Uint8Array(100), packs: new Map([[1, new Uint8Array([1])], [2, new Uint8Array([2])]]) };
    const first = await upload(result, {}, send);
    expect(calls).toEqual(["/build/packs", "/build/index/v123/0", "/build/commit"]);
    calls.length = 0;
    expect((await upload(result, first.hashes, send)).packs).toBe(0);
    expect(calls).toEqual(["/build/index/v123/0", "/build/commit"]);
  });
});
