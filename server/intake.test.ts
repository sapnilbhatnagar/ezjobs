import { describe, expect, it } from "vitest";
import type { BoardJobs } from "./atsAdapters.ts";
import { personioHost, personioJobs, validBoardSlug } from "./atsAdapters.ts";
import { companyId, distinctLeads, employerName, mirrored, readBoard, review, shortName, type BoardRead, type Lead } from "./intake.ts";
import { boardEvidence, placeCountry } from "./placeCountry.ts";

const now = Date.parse("2026-12-21T12:00:00Z");
const lead = (n: number, more: Partial<Lead> = {}): Lead => ({
  id: "ashby:" + n, title: "Account Executive " + n, url: "https://jobs.ashbyhq.com/acme/" + n, label: "London", country: "GB", posted: now - 86400000, body: "b" + n, tech: false, ...more,
});
const read = (more: Partial<BoardRead> = {}): BoardRead => ({ board: "ashby:acme", at: now, total: 3, tech: 0, employer: "Acme", leads: [lead(1), lead(2)], signals: 2, agency: false, ...more });
const known = () => ({ boards: new Set<string>(), names: new Set<string>(), ids: new Set<string>(), urls: new Set<string>() });
const held = (r: BoardRead, k = known()) => { const v = review(r, k, now); return "held" in v ? v.held : null; };

describe("placeCountry", () => {
  it.each([
    ["London", "GB"], ["Berlin, DE", "DE"], ["Remote - Germany", "DE"], ["Amsterdam; London", "GB"], ["Berlin, Hamburg, München", "DE"],
    ["Lisboa, Lisboa, Portugal", "PT"], ["Dublin", "IE"], ["Hybrid Paris", "FR"],
  ])("files %s under %s", (label, code) => expect(placeCountry(label)).toBe(code));
  it.each(["London, Ontario, Canada", "Dublin, OH", "Paris, TX", "EMEA", "Remote", "Worldwide", "Europe (excluding UK)", "New York", ""])(
    "leaves %s unresolved", (label) => expect(placeCountry(label)).toBeNull());
  it("accepts a shared city name only when the board settles the country", () => {
    expect(placeCountry("Manchester")).toBeNull();
    expect(placeCountry("Manchester", boardEvidence(["Leeds, United Kingdom"]))).toBe("GB");
    expect(placeCountry("Manchester", boardEvidence(["Leeds, United Kingdom", "Boston, United States"]))).toBeNull();
  });
});

describe("readBoard on a list without adverts", () => {
  const job = (n: number, more = {}) => ({ externalId: "smartrecruiters:" + n, title: "Account Manager " + n, location: "München, de", country: "DE", workplace: null, remote: null, salaryText: null, salaryMin: null, salaryMax: null, url: "https://jobs.smartrecruiters.com/acme/" + n, jdText: null, postedAt: "2026-12-20T09:00:00Z", ...more });
  const text = "We build software for hospitals across Europe. ".repeat(8);
  const board = (jobs: ReturnType<typeof job>[], sampled: boolean) => readBoard("smartrecruiters:acme", Object.assign(jobs, { sampled }) as BoardJobs, now);
  it("uses the country the feed states and keeps adverts outside the sample", () => {
    const r = board([job(1, { jdText: text }), job(2), job(3, { location: "Wilmington, us", country: "US" })], true);
    expect(r.leads.map((l) => [l.country, l.label])).toEqual([["DE", "München, de"], ["DE", "München, de"]]);
    expect(new Set(r.leads.map((l) => l.body)).size).toBe(2);
  });
  it("still needs an advert everywhere else, and judges agencies on the adverts read", () => {
    expect(board([job(1), job(2)], false).leads).toHaveLength(0);
    const client = "Our client is a growing bank looking for people. ".repeat(6);
    expect(board([job(1, { jdText: client }), job(2, { jdText: client + "Two" }), ...Array.from({ length: 20 }, (_, i) => job(i + 3))], true).agency).toBe(true);
  });
});

describe("review", () => {
  it("accepts a technology employer hiring only commercial staff", () => {
    const v = review(read(), known(), now);
    expect(v).toMatchObject({ company: "acme", name: "Acme", technology: true, countries: { GB: 2 } });
  });
  it("does not call a dealer with one IT vacancy a technology company", () => {
    const leads = Array.from({ length: 15 }, (_, i) => lead(i, { tech: i === 0 }));
    expect(review(read({ board: "teamtailor:motors", employer: "Motors", leads, signals: 2, tech: 0.05 }), known(), now)).toMatchObject({ technology: false });
  });
  it("adds other employers only when their list is mostly professional work", () => {
    const other = (titles: string[]) => review(read({ board: "teamtailor:other", employer: "Other", signals: 1, leads: titles.map((title, i) => lead(i, { title })) }), known(), now);
    expect(other(["Finance Manager", "Brand Strategist", "Policy Analyst", "Editor", "Shop Supervisor"])).toMatchObject({ technology: false, name: "Other" });
    expect(other(["Finance Manager", "Chef de Partie", "Nursery Nurse"])).toMatchObject({ held: "mainly frontline, care or shop work" });
  });
  it("holds everything it cannot vouch for, with a reason", () => {
    expect(held(read({ at: now - 40 * 3600000 }))).toBe("stale read");
    expect(held(read(), { ...known(), boards: new Set(["ashby:acme"]) })).toBe("already registered");
    expect(held(read(), { ...known(), names: new Set(["acme"]) })).toBe("employer already listed");
    expect(held(read(), { ...known(), urls: new Set(["https://jobs.ashbyhq.com/acme/1"]) })).toBe("role already listed");
    expect(held(read({ employer: undefined }))).toBe("employer name missing");
    expect(held(read({ employer: "Alex Staff Agency" }))).toBe("recruiter or client work");
    expect(held(read({ employer: "Third-Party Job Posts" }))).toBe("recruiter or client work");
    expect(held(read({ employer: "Oddwork" }))).toBe("recruiter or client work");
    expect(held(read({ agency: true }))).toBe("recruiter or client work");
    expect(held(read({ employer: "Leeds NHS Trust" }))).toBe("excluded employer");
    expect(held(read({ board: "ashby:acme-sandbox" }))).toBe("not a public employer board");
    expect(held(read({ leads: [lead(1, { title: "Verkäufer (m/w/d)" })] }))).toBe("frontline roles only");
    expect(held(read({ leads: [lead(1, { title: "SaaS Co-Founder / CTO" })] }))).toBe("founder programme");
    expect(held(read({ leads: Array.from({ length: 8 }, (_, i) => lead(i, { body: "same" })) }))).toBe("repeated advert text");
    expect(held(read({ leads: Array.from({ length: 12 }, (_, i) => lead(i, { title: "Client Manager" })) }))).toBe("repeated advert titles");
  });
  it("counts one requisition advertised in several towns once and keeps the best placed copy", () => {
    const rows = distinctLeads([lead(1, { country: "DE", title: "Engineer", body: "x" }), lead(2, { title: "Engineer", body: "x" }), lead(3)]);
    expect(rows.map((l) => l.id)).toEqual(["ashby:2", "ashby:3"]);
  });
  it("holds the smaller of two boards that carry the same adverts", () => {
    const copy = read({ board: "teamtailor:mirror", leads: [lead(1), lead(9)] });
    expect([...mirrored([read(), copy])]).toEqual([["teamtailor:mirror", "ashby:acme"]]);
  });
});

it("tidies employer names from page titles", () => {
  expect(employerName("Jobs at Acme")).toBe("Acme");
  expect(employerName("Acme Jobs")).toBe("Acme");
  expect(employerName("Careers")).toBeNull();
  expect(employerName("SpaceX_Global")).toBe("SpaceX");
  expect(employerName("HolidayCheck_Solutions_GmbH")).toBe("HolidayCheck Solutions GmbH");
  expect(employerName("Auvaria Technology GmbH (AT)")).toBe("Auvaria Technology GmbH");
  expect(employerName("Acme (AI)")).toBe("Acme (AI)");
  expect(employerName("Student Careers at KKR")).toBe("KKR");
  expect(employerName("GER - IONITY")).toBe("IONITY");
  expect(employerName("Schuberg Philis - NL")).toBe("Schuberg Philis");
  expect(employerName("SevenRooms, a DoorDash company - United Kingdom")).toBe("SevenRooms");
  expect(employerName("LILT (Production)")).toBe("LILT");
  expect(shortName("Müller Software GmbH")).toBe("Müller Software");
  expect(companyId("Müller & Søn")).toBe("muller-and-son");
});

it("reads only dated, described roles in target countries", () => {
  const job = (id: number, more = {}) => ({ externalId: "ashby:" + id, title: "Product Marketing Manager", location: "London", url: "https://jobs.ashbyhq.com/acme/" + id,
    jdText: "Our SaaS platform sells software to banks. ".repeat(8), postedAt: new Date(now - 86400000).toISOString(), ...more });
  const jobs = [job(1), job(2, { location: "New York" }), job(3, { postedAt: null }), job(4, { jdText: "Short" }), job(5, { postedAt: new Date(now - 90 * 86400000).toISOString() }), job(6, { title: "Barista" })] as unknown as BoardJobs;
  const r = readBoard("ashby:acme", jobs, now);
  expect(r.leads.map((l) => l.id)).toEqual(["ashby:1"]);
  expect(r).toMatchObject({ total: 6, signals: 3, agency: false });
});

describe("Personio", () => {
  const xml = `<workzag-jobs><position><id>42</id><office>Berlin</office><additionalOffices><office>Hamburg</office></additionalOffices><name>Sales &amp; Partnerships Lead</name>
    <jobDescriptions><jobDescription><name>Your role</name><value><![CDATA[<p>Sell software.</p>]]></value></jobDescription></jobDescriptions><employmentType>permanent</employmentType><createdAt>2026-12-18T09:00:00+00:00</createdAt></position></workzag-jobs>`;
  it("reads the public feed and links to the employer's own page", () => {
    const [job] = personioJobs(xml, "com/acme");
    expect(job).toMatchObject({ externalId: "personio:42", title: "Sales & Partnerships Lead", location: "Berlin; Hamburg", url: "https://acme.jobs.personio.com/job/42", postedAt: "2026-12-18T09:00:00.000Z" });
    expect(job.jdText).toBe("Your role\nSell software.");
  });
  it("never builds an address outside Personio", () => {
    expect(personioHost("acme")).toBe("acme.jobs.personio.de");
    for (const slug of ["evil.example/x", "com/", "com/a/b", "a b", "-a", "acme.de"]) expect(validBoardSlug("personio", slug), slug).toBe(false);
  });
});
