import { describe, expect, it } from "vitest";
import { boardNames } from "../scripts/index/build.ts";
import { directory, due, pack, permits, unpack, type Board } from "../scripts/index/sweep.ts";
import { upload } from "../scripts/index/upload.ts";
import { approvedBoards, leftOut } from "../scripts/index/publish.ts";
import { LIGHT_READING } from "./jobLight.ts";
import { feedPlace, readers, relativeDay, siteDate, siteRows, wideSlug, type Reader } from "./wideReaders.ts";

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
    expect(siteDate("3 août 2026")).toBe(Date.UTC(2026, 7, 3));
    expect(siteDate("29 Feb 2024")).toBe(Date.UTC(2024, 1, 29));
    for (const vague of ["12/03/2026", "03/12/2026", "", "yesterday", "Feb 29, 2026", "31 Apr 2026", "00.04.2026", "2026-13-01"]) expect(siteDate(vague), vague).toBeNaN();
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
    expect(wideSlug("homerun", "https://jobs.internal/")).toBeNull();
    expect(wideSlug("homerun", "https://:p@jobs.example/")).toBeNull();
  });
  it("knows the newer systems by their addresses", () => {
    const at = (lane: Parameters<typeof wideSlug>[0], link: string) => wideSlug(lane, link);
    expect(at("breezy", "https://acme.breezy.hr/")).toBe("acme");
    expect(at("jazzhr", "https://acme.applytojob.com/apply")).toBe("acme");
    expect(at("eightfold", "https://acme.eightfold.ai/careers")).toBe("acme");
    expect(at("softgarden", "https://acme.career.softgarden.de/")).toBe("acme");
    expect(at("jobvite", "https://jobs.jobvite.com/acme-careers/jobs")).toBe("acme-careers");
    expect(at("gem", "https://jobs.gem.com/acme")).toBe("acme");
    expect(at("homerun", "https://jobs.acme.example/")).toBe("jobs.acme.example");
    expect(at("paylocity", "https://recruiting.paylocity.com/recruiting/jobs/All/18F42FE0-93D1-4d2c-8af4-7a6f6a5ed3a1/Acme")).toBe("18f42fe0-93d1-4d2c-8af4-7a6f6a5ed3a1");
    expect(at("adp", "https://workforcenow.adp.com/mascsr/default/mdf/recruitment/recruitment.html?cid=323017e4-7f2e-49e2-bca0-e798b69a8e90&ccId=19000101_000001")).toBe("323017e4-7f2e-49e2-bca0-e798b69a8e90/19000101_000001");
    expect(directory("phenom", "url,name,company_code,locale,country\nhttps://jobs.acme.example,Acme,ACME,en_gb,gb\nhttps://x.example,Bad,B,english,gb")).toEqual(new Map([["jobs.acme.example/gb/en_gb", "Acme"]]));
    for (const [lane, link] of [["paylocity", "https://recruiting.paylocity.com/"], ["adp", "https://workforcenow.adp.com/x?cid=1"], ["gem", "https://evil.example/acme"], ["breezy", "https://a.b.breezy.hr/"], ["homerun", "https://10.0.0.1/"]] as const) expect(at(lane, link), link).toBeNull();
  });
  it("reads quoted names and keeps the first of two entries for one site", () => {
    expect([...directory("bamboohr", 'name,slug,url\n"Acme, Inc.",acme,https://acme.bamboohr.com/careers\nAgain,acme,https://acme.bamboohr.com/careers\nBad,x,ftp://x')]).toEqual([["acme", "Acme, Inc."]]);
  });
  it("keeps boards that were read and left out apart from approved ones", () => {
    const list = "lever:Acme  # Acme\n-lever:Agency  # Agency";
    expect([...approvedBoards(list).keys()]).toEqual(["lever:acme"]);
    expect([...leftOut(list)]).toEqual(["lever:agency"]);
  });
  it("reads approved boards, their confirmed names, and ignores notes", () => expect([...approvedBoards("# read by name\nlever:Acme  # Acme\n\nrippling:beta\noracle:x.oraclecloud.com/CX_1 = M&S\n")]).toEqual([["lever:acme", undefined], ["rippling:beta", undefined], ["oracle:x.oraclecloud.com/cx_1", "M&S"]]));
});

describe("readers", () => {
  it("reads Oracle newest first and stops at the first page that is too old", async () => {
    const list = (from: string, n: number) => ({ items: [{ TotalJobsCount: 900, requisitionList: Array.from({ length: n }, (_, i) => ({ Id: from + i, Title: "Data Analyst", PostedDate: from, PrimaryLocation: "Leeds, United Kingdom", PrimaryLocationCountry: "GB", secondaryLocations: [{ Name: "London, United Kingdom" }], WorkplaceTypeCode: "ORA_HYBRID" })) }] });
    const { r, asked } = reader({ "offset=0": list("2026-12-20", 200), "offset=200": list("2026-05-01", 200), "/sites/CX_1": '<meta property="og:site_name" content="Acme &amp; Co">' });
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
    // Codes before the country are regions, and "Atlanta, GA" is not in Gabon.
    expect(["Stuttgart, BW, DE, 70173", "Atlanta, GA, US, 30301", "Singapore, SG", "Berlin", "Dallas, TX, 75201"].map((l) => feedPlace(l).country)).toEqual(["DE", "US", "SG", undefined, "US"]);
    expect(["Atlanta, GA, 30301", "Toronto, ON, CA, M5V 1A1"].map((l) => feedPlace(l, true).country)).toEqual(["US", "CA"]);
    const item = (n: number, place: string) => `<item><g:id>${n}</g:id><description>Text</description><g:location><![CDATA[${place}]]></g:location></item>`;
    const town = (n: number, label: string) => row(n, "Dec 20, 2026").replace("Berlin, DE +2 more&hellip;", label);
    const american = (await readers.successfactors("careers.acme.example", reader({ "startrow=0": town(1, "Atlanta") + town(2, "Dallas, TX"), "sitemal.xml": item(1, "Atlanta, GA, 30301") + item(2, "Dallas, TX, 75201") }).r))!;
    expect(american.jobs.map((j) => [j.location, j.country])).toEqual([["Atlanta, GA", "US"], ["Dallas, TX", "US"]]);
  });
  it("opens each new advert once and never an unsuitable or known one", async () => {
    const items = [["a", "Data Analyst"], ["b", "Line Cook"], ["c", "Product Manager"], ["d", "Tax Manager"]].map(([id, name]) => ({ id, name, url: "https://ats.rippling.com/acme/jobs/" + id, locations: [{ name: "London", countryCode: "GB", workplaceType: "REMOTE" }] }));
    const { r, asked } = reader({ "?page=0": { items, totalPages: 1 }, "/jobs/a": { name: "Data Analyst", createdOn: "2026-12-19", companyName: "Acme", description: { role: "<p>Text</p>" }, payRangeDetails: [{ frequency: "YEAR", rangeStart: 50000, rangeEnd: 60000, currency: "GBP" }] } }, { c: "kept", d: "skip" });
    const out = (await readers.rippling("acme", r))!;
    expect(asked.filter((u) => /\/jobs\/\w$/.test(u))).toHaveLength(1);
    expect(out).toMatchObject({ employer: "Acme", kept: ["c"], skipped: ["b", "d"] });
    expect(out.jobs[0]).toMatchObject({ workplace: "Remote", salaryMin: 50000, salaryCurrency: "GBP" });
  });
  /** An advert page with the data employers publish for search engines. */
  const advert = (more: object) => `<html><script type="application/ld+json">{bad json</script><script type="application/ld+json">${JSON.stringify({ "@type": "JobPosting", title: "Data Analyst", description: "<p>Build reports.</p>", datePosted: "2026-12-01", hiringOrganization: { name: "Acme &amp; Co", sameAs: "https://www.acme.example/about" }, ...more })}</script></html>`;
  it("reads JazzHR's list and each new advert's own data", async () => {
    const row = (id: string, title: string, place: string) => `<li class="list-group-item"><h3><a href="https://acme.applytojob.com/apply/${id}/${title.replaceAll(" ", "-")}">${title}</a></h3><ul><li><i class="fa fa-map-marker"></i> ${place}</li></ul></li>`;
    const pay = { currency: "USD", value: { unitText: "YEAR", minValue: 50000, maxValue: 80000 } }, address = (addressLocality: string, addressRegion: string) => ({ "@type": "Place", address: { addressLocality, addressRegion } });
    const { r, asked } = reader({ "/apply/aaa": advert({ jobLocation: address("Boston", "MA"), baseSalary: pay }), "/apply/bbb": advert({ jobLocation: address("", ""), jobLocationType: "TELECOMMUTE", applicantLocationRequirements: { "@type": "Country", name: "IN" } }), ".com/apply": row("aaa", "Data Analyst", "Boston, MA") + row("bbb", "Product Manager", "") + row("ccc", "Line Cook", "Boston, MA") });
    const out = (await readers.jazzhr("acme", r))!;
    expect(out).toMatchObject({ employer: "Acme & Co", site: "www.acme.example", skipped: ["ccc"] });
    expect(asked).toHaveLength(3);
    expect(out.jobs[0]).toMatchObject({ externalId: "jazzhr:aaa", location: "Boston, MA", salaryMin: 50000, salaryMax: 80000, postedPrecision: "day", jdText: "Build reports." });
    // "Remote" with the country people must live in. The office is not where the work is.
    expect(out.jobs[1]).toMatchObject({ title: "Product Manager", location: "India", country: "IN", remote: true });
  });
  it("keeps the older of a list's refresh date and the advert's own", async () => {
    const id = "18f42fe0-93d1-4d2c-8af4-7a6f6a5ed3a1", job = (JobId: number, PublishedDate: string, more = {}) => ({ JobId, JobTitle: "Data Analyst", PublishedDate, IsRemote: false, IsInternal: false, JobLocation: { City: "Boston", State: "MA", Country: "USA" }, ...more });
    const list = { Jobs: [job(1, "2026-12-21T10:00:00-06:00"), job(2, "2026-12-05T10:00:00-06:00"), job(3, "2025-01-01T10:00:00-06:00"), job(4, "2026-12-20T10:00:00-06:00", { IsInternal: true })] };
    const { r, asked } = reader({ ["All/" + id]: `<script>window.pageData = ${JSON.stringify(list)};</script>`, "Details/1": advert({ datePosted: "2026-11-20" }), "Details/2": advert({ datePosted: "2026-12-10" }) });
    const out = (await readers.paylocity(id, r))!;
    expect(asked).toHaveLength(3);
    expect(out).toMatchObject({ employer: "Acme & Co", total: 4 });
    expect(out.jobs.map((j) => [j.externalId, j.postedAt!.slice(0, 10), j.country, j.location])).toEqual([["paylocity:1", "2026-11-20", "US", "Boston, MA"], ["paylocity:2", "2026-12-05", "US", "Boston, MA"]]);
  });
  it("reads a Phenom site to its last page and marks its opening lines as only a part", async () => {
    const job = (n: number, postedDate: string, more = {}) => ({ jobSeqNo: "ACME" + n, title: "Data Analyst", postedDate, cityStateCountry: "Leeds, England, United Kingdom", descriptionTeaser: "Build reports", ...more }), bodies: any[] = [];
    const pages = [[job(1, "2026-12-20T00:00:00.000+0000"), job(2, "2025-06-01T00:00:00.000+0000")], [job(3, "2026-12-01T00:00:00.000+0000", { multi_location: ["Leeds, United Kingdom", "Paris, France"], workplaceType: "Hybrid" })]];
    const r: Reader = { now, known: () => undefined, get: async (_, init) => { bodies.push(init!.json); return { text: "", json: () => ({ refineSearch: { totalHits: 102, data: { jobs: pages[bodies.length - 1] } } }) }; } };
    const out = (await readers.phenom("jobs.acme.example/gb/en_gb", r))!;
    expect(bodies.map((b) => [b.from, b.country, b.lang])).toEqual([[0, "gb", "en_gb"], [100, "gb", "en_gb"]]);
    expect(out.jobs.map((j) => [j.externalId, j.url, j.location, j.workplace, j.partial])).toEqual([["phenom:ACME1", "https://jobs.acme.example/gb/en/job/ACME1", "Leeds, England, United Kingdom", null, true], ["phenom:ACME3", "https://jobs.acme.example/gb/en/job/ACME3", "Leeds, United Kingdom; Paris, France", "Hybrid", true]]);
  });
  it("reads softgarden's whole feed from the employer's own address", async () => {
    let followed: unknown;
    const item = (value: number, datePosted: string, name = "Acme GmbH") => ({ item: { "@type": "JobPosting", title: "Buchhalter (m/w/d)", datePosted, url: "https://karriere.acme.example/jobs/" + value, identifier: { value }, description: "<p>Text</p>", hiringOrganization: { name }, jobLocation: { address: { addressLocality: "Waldeck", addressRegion: "Hessen", addressCountry: "DE" } } } });
    const r: Reader = { now, known: () => undefined, get: async (_, init) => { followed = init?.follow; return { text: "", json: () => ({ dataFeedElement: [item(1, "2026-12-01T15:07:26.176+01:00", "Acme Nord"), item(2, "2026-12-02T15:07:26.176+01:00"), item(3, "2025-12-02T15:07:26.176+01:00")] }) }; } };
    const out = (await readers.softgarden("acme", r))!;
    expect(followed).toBe(true);
    expect(out).toMatchObject({ employer: "Acme GmbH", total: 3 });
    expect(out.jobs[0]).toMatchObject({ externalId: "softgarden:1", location: "Waldeck, Hessen, DE", country: "DE", postedPrecision: "exact" });
    expect(out.jobs).toHaveLength(2);
  });
  it("reads ADP, Breezy, Gem, Eightfold, Jobvite and Homerun", async () => {
    const requisition = { itemID: "9_1", requisitionTitle: "Data Analyst", postDate: "2026-12-18T10:00:00-05:00", requisitionLocations: [{ nameCode: { shortName: " Holland, OH, US" }, address: { cityName: "Holland", countrySubdivisionLevel1: { codeValue: "OH" } } }], customFieldGroup: { stringFields: [{ nameCode: { codeValue: "ExternalJobID" }, stringValue: "594" }, { nameCode: { codeValue: "SalaryRange" }, stringValue: "80000.00 to 150000.00 (USD) Annually" }] } };
    const adp = (await readers.adp("323017e4-7f2e-49e2-bca0-e798b69a8e90/19000101_000001", reader({ "/9_1?": { requisitionDescription: "<p>Text</p>" }, "$skip=0": { jobRequisitions: [requisition], meta: { totalNumber: 1 } } }).r))!;
    expect(adp.jobs[0]).toMatchObject({ externalId: "adp:594", location: "Holland, OH", country: "US", salaryMin: 80000, salaryMax: 150000, salaryCurrency: "USD", jdText: "Text" });
    const breezy = (await readers.breezy("acme", reader({ "/json": [{ id: "b1", name: "Data Analyst", url: "https://acme.breezy.hr/p/b1", published_date: "2026-12-20T10:00:00.000Z", company: { name: "Acme" }, location: { city: "Laramie", state: { name: "Wyoming" }, country: { id: "US", name: "United States" }, is_remote: true } }], "/p/b1": advert({ datePosted: "2026-12-11" }) }).r))!;
    expect(breezy).toMatchObject({ employer: "Acme" });
    expect(breezy.jobs[0]).toMatchObject({ location: "Laramie, Wyoming, United States", country: "US", remote: true, postedAt: "2026-12-11T00:00:00.000Z" });
    const gem = (await readers.gem("acme", reader({ job_posts: [{ id: "g1", title: "Data Analyst", first_published_at: "2026-12-10T10:00:00Z", location: { name: "Prague, Czechia" }, location_type: "hybrid", absolute_url: "https://jobs.gem.com/acme/g1", content: "<p>Text</p>" }, { id: "g2", title: "Old", first_published_at: "2025-12-10T10:00:00Z" }] }).r))!;
    expect(gem.jobs).toHaveLength(1);
    expect(gem.jobs[0]).toMatchObject({ externalId: "gem:g1", workplace: "Hybrid", location: "Prague, Czechia" });
    const eight = (await readers.eightfold("acme", reader({ "start=0": { count: 1, positions: [{ id: 7, name: "Data Analyst", locations: ["San Jose, CA, USA"], t_create: now / 1000 - 9 * 86400, t_update: now / 1000 - 86400, work_location_option: "remote" }] }, "jobs/7": { job_description: "<p>Text</p>" } }).r))!;
    expect(eight.jobs[0]).toMatchObject({ externalId: "eightfold:7", workplace: "Remote", postedAt: new Date(now - 9 * 86400000).toISOString() });
    const jobvite = (await readers.jobvite("acme", reader({ "/acme/jobs": '<td class="jv-job-list-name"><a href="/acme/job/oBd?x=1">Data Analyst</a></td>', "/job/oBd": advert({ jobLocation: { address: { addressLocality: "Chicago", addressRegion: "Illinois", addressCountry: "United States" } }, hiringOrganization: "Acme" }) }).r))!;
    expect(jobvite).toMatchObject({ employer: "Acme" });
    expect(jobvite.jobs[0]).toMatchObject({ externalId: "jobvite:oBd", url: "https://jobs.jobvite.com/acme/job/oBd", location: "Chicago, Illinois, United States" });
    const homerun = (await readers.homerun("jobs.acme.example", reader({ "example/data": advert({ jobLocation: { address: { addressLocality: "Amsterdam", addressCountry: "NL" } } }), "acme.example/": `<job-list v-bind="${JSON.stringify({ content: { vacancies: [{ id: 5, title: "Data Analyst", url: "https://jobs.acme.example/data/nl" }, { id: 6, title: "Data Analyst", url: "https://elsewhere.example/x" }], departments: [] } }).replaceAll('"', "&quot;")}">` }).r))!;
    expect(homerun.jobs.map((j) => [j.externalId, j.location])).toEqual([["homerun:5", "Amsterdam, NL"]]);
  });
  it("returns nothing for a missing site, which is not the same as an empty one", async () => {
    for (const lane of ["phenom", "paylocity", "adp", "jazzhr", "softgarden", "breezy", "eightfold", "jobvite", "gem", "homerun"] as const) expect(await readers[lane]("x/y/en_gb", reader({}).r), lane).toBeNull();
    for (const lane of ["oracle", "rippling", "bamboohr", "pinpoint", "successfactors"] as const) expect(await readers[lane]("x/y", reader({}).r), lane).toBeNull();
    expect(await readers.bamboohr("acme", reader({ "careers/list": { result: [] } }).r)).toMatchObject({ jobs: [] });
  });
  it("takes the employer's name from a BambooHR site that has something new", async () => {
    const pages = { "careers/list": { result: [{ id: 7, jobOpeningName: "Data Analyst", location: { city: "Leeds" }, atsLocation: { country: "United Kingdom", city: "Leeds" } }] }, "careers/7/detail": { result: { jobOpening: { jobOpeningName: "Data Analyst", description: "<p>Work with data.</p>", datePosted: "2026-12-20", location: { city: "Leeds", addressCountry: "United Kingdom" } } } }, "careers/company-info": { result: { name: "Acme &amp; Sons " } } };
    expect(await readers.bamboohr("acmeltd", reader(pages).r)).toMatchObject({ employer: "Acme & Sons", jobs: [{ externalId: "bamboohr:7" }] });
    expect([boardNames("bamboohr", { listed: "acmeltd", name: "Acme & Sons" })[0], boardNames("bamboohr", { listed: "Acme", name: "Acme & Sons" })[0]]).toEqual(["Acme & Sons", "Acme"]);
  });
});

describe("keeping state", () => {
  it("returns to hiring sites daily, quiet ones weekly and broken ones ever more rarely", () => {
    const b = (more: Partial<Board>) => (due({ at: 0, ok: true, fails: 0, lights: [], ...more }) / hour);
    expect(b({ v: LIGHT_READING, lights: [{} as never] })).toBe(20);
    expect(b({ v: LIGHT_READING })).toBe(168);
    expect(due({ at: 0, ok: true, fails: 0, lights: [], v: LIGHT_READING }, LIGHT_READING + 0.01)).toBe(0);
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
