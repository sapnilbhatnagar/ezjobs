import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { build, type Feed } from "../../scripts/index/build.ts";
import type { Light } from "../../server/jobLight.ts";
import { decode, encode, familiesOf, TECH } from "../../shared/jobIndex/codec.ts";
import { JobIndex } from "../../shared/jobIndex/engine.ts";
import { parsePage } from "../../shared/jobIndex/pages.ts";
import { subjectsOf } from "../../shared/jobIndex/subjects.ts";
import { classify, families, roleName } from "../../shared/jobIndex/titles.ts";
import { fold } from "../../shared/jobIndex/words.ts";
import { resultRevision } from "../../shared/searchPilot.ts";
import { figures } from "./salaries.ts";
import { search } from "./assistant.ts";
import { front } from "./front.ts";
import { nearest, render, sitemap, snippet } from "./render.ts";
import { REPORT } from "./reports.ts";
import { statisticsPaths } from "./statistics.ts";

const now = Date.parse("2026-12-22T09:00:00Z"), feeds = new Map<string, Feed>();
let id = 0;
const light = (title: string, label: string, country: string, more: Partial<Light> = {}): Light => ({ id: String(++id), title, label, country, url: `https://jobs.example.com/${id}`, posted: now / 1000 - (id % 40) * 3600, work: "", flags: 0, ...more }) as Light;
for (let firm = 0; firm < 30; firm++) feeds.set(`lever:firm${firm}`, { names: [`Firm ${String.fromCharCode(65 + (firm % 26))}${firm}`], lights: [
  ...["Software Engineer", "Senior Software Engineer", "Product Manager", "Data Analyst"].flatMap((title, n) => ["New York, NY", "Austin, TX"].map((town, t) => light(`${title} ${firm}`, town, "US", { pay: [100000 + firm * 1000 + n * 5000 - t * 8000, 140000 + firm * 1000 + n * 5000 - t * 8000, "USD"] }))),
  ...["Programme Manager", "Accountant", "Solicitor", "Recruiter"].map((title, n) => light(`${title} ${firm}`, "London, UK", "GB", { pay: [55000 + firm * 500 + n * 3000, 65000 + firm * 500 + n * 3000, "GBP"] })),
  light(`Software Engineer ${firm}`, "Berlin, Germany", "DE", { pay: [65000, 85000, "EUR"] }),
  light(`Finance Intern ${firm} - Summer 2027`, "New York, NY", "US", { pay: [40000, 45000, "USD"] }),
  light(`Design Intern ${firm} - Summer 2027`, "New York, NY", "US"),
  light(`Marketing Intern ${firm}`, "London, UK", "GB"),
  light(`Legal Intern ${firm}`, "London, UK", "GB"),
  light(`Research Intern ${firm}`, "Austin, TX", "US"),
  light(`Payroll Officer ${firm} (Part-time)`, "Manchester, UK", "GB"),
  light(`Support Engineer ${firm}`, "United States", "US", { work: 1 }),
] });
// One employer that would drown out the rest if every advert counted.
feeds.set("lever:giant", { names: ["Giant"], lights: Array.from({ length: 220 }, (_, n) => n < 200 ? light(`Software Engineer, Team ${n}`, "New York, NY", "US", { pay: [300000, 400000, "USD"] }) : light(`Accountant, Team ${n}`, "Berlin, Germany", "DE")) });
feeds.set("lever:harbour", { names: ["Harbour"], lights: [light("Account Executive", "Melbourne", ""), light("Designer", "Austin, TX", "US"), light("Recruiter", "Melbourne, FL", ""), light("Brand Manager", "Vancouver", "")] });
const result = build({ feeds, catalogue: [], cities: [], registered: new Set(), now }), ix = new JobIndex(await decode(result.file));
const page = (path: string) => { const html = render(ix, path); expect(html, path).not.toBeNull(); return html!; };
const heading = (path: string) => /<h1>(.*?)<\/h1>/.exec(page(path))![1];
const data = (html: string) => JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)![1]) as Record<string, any>[];

it("connects first-page summaries to relevant guides without repeating them on paginated results", () => {
  for (const [path, guide] of [
    ["/jobs", "job-search-alerts"], ["/jobs/remote", "remote-job-checklist"], ["/jobs/united-states/remote", "remote-job-checklist"],
    ["/jobs/internships", "cv-keywords"], ["/jobs/role/data-analyst", "data-analyst-engineer-scientist"],
    ["/jobs/role/product-manager", "product-manager-vs-project-manager"],
  ]) expect(page(path), path).toContain('href="/guides/' + guide + '"');
  expect(page("/jobs/page/2")).not.toContain('href="/guides/job-search-alerts"');
});

describe("the homepage's links", () => {
  const all = front(ix), links = all.flatMap(([, list]) => list);
  it("are lists that exist, each once and under one group, largest first", () => {
    expect(all.map(([title]) => title)).toEqual(["Remote jobs by where you live", "Jobs by role", "Tech roles by country", "Tech roles by city", "Jobs by country", "Jobs by city", "Jobs by US state", "Internships and first jobs", "Jobs at tech companies"]);
    expect(new Set(links.map(([path]) => path)).size).toBe(links.length);
    for (const [path, label] of links) { expect(ix.pages.get(path)![0], path).toBeGreaterThanOrEqual(25); expect(render(ix, path), path).not.toBeNull(); expect(label).toMatch(/^[A-Z0-9]/); }
    for (const [, list] of all) { const sizes = list.map(([path]) => ix.pages.get(path)![0]); expect(sizes).toEqual([...sizes].sort((a, b) => b - a)); }
  });
  it("name employers in one group only", () => {
    expect(all.filter(([, list]) => list.some(([path]) => path.startsWith("/jobs/company/"))).map(([title]) => title)).toEqual(["Jobs at tech companies"]);
    expect(links.find(([path]) => path === "/jobs/company/giant")?.[1]).toMatch(/Giant/);
    expect(links).toContainEqual(["/jobs/united-states/new-york/role/software-engineer", "Software engineer jobs in New York"]);
  });
});
describe("an employer's page", () => {
  it("leads to its own lists and the roles it hires for, and leaves the worldwide lists to /jobs", () => {
    const own = page("/jobs/company/giant"), all = page("/jobs"), at = own.indexOf('id="by-role"'), roles = [...own.slice(at, own.indexOf("</section>", at)).matchAll(/href="\/jobs\/role\/([a-z-]+)"/g)].map((m) => m[1]);
    expect(own).toContain('id="employer"');
    expect(roles.sort()).toEqual(["accountant", "software-engineer"]);
    for (const id of ["by-city", "more"]) { expect(own, id).not.toContain(`id="${id}"`); expect(all, id).toContain(`id="${id}"`); }
    expect(own).toContain('href="/jobs/united-states/new-york"');
  });
});
describe("links to other roles", () => {
  const order = (path: string) => { const html = page(path), at = html.indexOf('id="by-role"'); return [...html.slice(at, html.indexOf("</section>", at)).matchAll(/href="[^"]*\/role\/([a-z-]+)"/g)].map((m) => m[1]); };
  it("lead with roles of the same kind, then technology, and leave none out", () => {
    const group = (slug: string) => families.find((f) => f.slug === slug)!.group, tech = ["Software and IT", "Data and AI", "Product and design"];
    const all = order("/jobs"), others = order("/jobs/role/accountant");
    expect(all[0]).toBe("software-engineer");
    expect(all.findIndex((slug) => !tech.includes(group(slug)))).toBe(all.filter((slug) => tech.includes(group(slug))).length);
    expect([group(others[0]), others.includes("software-engineer"), others.includes("accountant")]).toEqual(["Finance and legal", true, false]);
    expect(new Set(all)).toEqual(new Set([...ix.pages.keys()].filter((path) => /^\/jobs\/role\/[a-z-]+$/.test(path)).map((path) => path.slice(11))));
  });
});

describe("role groups", () => {
  it("never renumbers a group, because published files hold the numbers", () => {
    expect(createHash("sha256").update(families.slice(0, 124).map((f) => f.slug).join(",")).digest("hex").slice(0, 16)).toBe("f0acd54a73a31547");
    expect(new Set(families.map((f) => f.slug)).size).toBe(families.length);
  });
  it("keeps the two groups a title had and adds a later one third", () => {
    const named = (title: string) => (classify(title) ?? []).map((k) => families[k].slug);
    expect(named("Senior Software Engineer")).toEqual(["software-engineer"]);
    expect(named("Data Center Project Manager")).toEqual(["project-manager", "data-center"]);
    expect(named("Sales Development Representative").at(-1)).toBe("sales-development-representative");
    expect(named("Translational Medicine Lead")).not.toContain("translator");
  });
  it("spells a role as its country does", () => {
    const at = families.findIndex((f) => f.slug === "program-manager");
    expect([roleName(at, "GB"), roleName(at, "IE"), roleName(at, "US"), roleName(at)]).toEqual(["programme manager", "programme manager", "program manager", "program manager"]);
    expect(heading("/jobs/united-kingdom/role/program-manager")).toBe("30 programme manager jobs in the UK");
  });
  it("opens a file written before the third group and the salary list existed", async () => {
    const { head, columns } = await decode(result.file), { family3: _, ...rest } = columns, { salaries: __, ...older } = head;
    const file = encode({ ...older }, { ...columns, family3: new Uint8Array(0) }), opened = new JobIndex(await decode(file));
    expect(Object.keys(rest)).toHaveLength(Object.keys(columns).length - 1);
    expect(opened.salaries.size).toBe(0);
    expect(familiesOf(opened.c, 0).every((k) => k > 0)).toBe(true);
    expect(render(opened, "/jobs/salaries")).toBeNull();
  });
});

describe("places that share a name", () => {
  it("does not take Melbourne or Vancouver for an American town without a state", () => {
    const at = (title: string) => { const i = Array.from({ length: ix.head.roles }, (_, n) => n).find((n) => ix.title(n) === title && ix.companyOf(n)[1] === "Harbour"); return i === undefined ? [] : [...ix.placesOf(i)].map((p) => ix.head.countries[ix.head.places[p][0]][0]); };
    expect(at("Account Executive")).toEqual(["AU"]);
    expect(at("Recruiter")).toEqual(["US"]);
    expect(at("Brand Manager")).not.toContain("US");
  });
});

describe("lists of technology jobs", async () => {
  // Twelve employers outside technology, where only the title counts, and one technology company.
  const firms = Array.from({ length: 12 }, (_, n) => `Plain ${String.fromCharCode(65 + n)}`), jobs = ["Software Engineer", "Accountant", "Recruiter"];
  const mixed = new Map<string, Feed>(firms.map((name, n) => ["lever:plain" + n, { names: [name], lights: [
    ...jobs.flatMap((title) => [light(`${title} ${n}`, "New York, NY", "US"), light(`${title} ${n}`, "London, UK", "GB"), light(`${title} ${n}, Home`, "United States", "US", { work: 1 })]),
    light(`Software Engineer Intern ${n} - Summer 2027`, "New York, NY", "US"), light(`Finance Intern ${n} - Summer 2027`, "New York, NY", "US"), light(`Marketing Intern ${n}`, "New York, NY", "US"),
  ] }]));
  mixed.set("lever:chips", { names: ["Chips"], lights: [light("Office Coordinator", "New York, NY", "US")] });
  const ix = new JobIndex(await decode(build({ feeds: mixed, catalogue: [], cities: [], registered: new Set(), now, tech: new Map([...firms.map((name): [string, boolean] => [name.toLowerCase().replace(" ", "-"), false]), ["chips", true]]) }).file));
  it("separates each employer, count and job title in the structured answer", () => {
    const faq = data(render(ix, "/jobs/tech")!).find((d) => d["@type"] === "FAQPage");
    expect(faq?.mainEntity[0].acceptedAnswer.text).toContain("Company, Tech jobs, Hiring most for. Plain ");
  });
  const rows = (path: string) => ix.recent(parsePage(path, ix)!.filter), head = (path: string) => /<h1>(.*?)<\/h1>/.exec(render(ix, path)!)![1], links = (path: string) => [...render(ix, path)!.matchAll(/<a [^>]*href="([^"]+)"[^>]*>([^<]+)</g)].map((m) => m[2] + " " + m[1]);
  it("answers each question under its own address", () => {
    expect(["/jobs/tech", "/jobs/united-states/new-york/tech", "/jobs/united-kingdom/london/tech", "/jobs/united-states/remote/tech", "/jobs/internships/summer-2027/tech"].map(head)).toEqual(["49 tech jobs", "25 tech jobs in New York", "12 tech jobs in London", "12 remote tech jobs in the US", "12 summer 2027 tech internships"]);
    const title = (path: string) => parsePage(path, ix)!.title;
    expect(["/jobs/europe/tech", "/jobs/united-states/visa-sponsorship/tech", "/jobs/united-kingdom/licensed-sponsors/tech", "/jobs/united-states/graduate-jobs/tech", "/jobs/united-kingdom/graduate-jobs/2027/tech", "/jobs/remote/canada/tech", "/jobs/united-states/in/new-york/tech"].map(title)).toEqual([
      "tech jobs in Europe", "tech jobs with visa sponsorship in the US", "tech jobs at licensed visa sponsors in the UK", "entry level tech jobs in the US", "2027 graduate tech jobs in the UK", "remote tech jobs you can do from Canada", "tech jobs in New York State"]);
  });
  it("holds exactly the technology jobs of the list above it", () => {
    const lists = [...ix.pages.keys()].filter((at) => at.endsWith("/tech"));
    expect(lists.length).toBeGreaterThan(8);
    for (const path of lists) {
      const marked = rows(path.slice(0, -5)).filter((i) => ix.c.flags[i] & TECH);
      expect([rows(path), ix.pages.get(path)![0], parsePage(path, ix)!.parent], path).toEqual([marked, marked.length, path.slice(0, -5)]);
    }
  });
  it("is offered by the list above it and by the connector, and opens the view Job List starts with", () => {
    expect(links("/jobs/united-states/new-york")).toEqual(expect.arrayContaining(["Filter these jobs /?country=US&amp;q=New+York&amp;industry=all", "Tech jobs in New York (25) /jobs/united-states/new-york/tech"]));
    expect(links("/jobs/united-states")).toContain("Remote tech jobs in the US (12) /jobs/united-states/remote/tech");
    expect(links("/jobs/united-states/new-york/tech")).toEqual(expect.arrayContaining(["Filter these jobs /?country=US&amp;q=New+York", "Jobs in New York /jobs/united-states/new-york", "The UK (12) /jobs/united-kingdom/tech"]));
    const asked = (query: string) => search(ix, { query }).see_all_url.replace("https://www.ezjobs.company", "");
    expect(["tech jobs in New York", "remote tech jobs in the US", "summer 2027 tech internships"].map(asked)).toEqual(["/jobs/united-states/new-york/tech", "/jobs/united-states/remote/tech", "/jobs/internships/summer-2027/tech"]);
    expect(asked("recruiter at a startup in London")).not.toContain("/tech");
  });
  it("knows no list below it or below lists that have none", () => {
    for (const path of ["/jobs/tech/role/accountant", "/jobs/tech/tech", "/jobs/part-time/tech", "/jobs/company/chips/tech", "/jobs/internships/finance/tech", "/jobs/remote/engineering/tech"]) expect([parsePage(path, ix), nearest(ix, path)], path).toEqual([null, null]);
  });
});

describe("lists of startups", async () => {
  // Ten employers name a round or call themselves a startup, and ten say nothing.
  const says = ["We raised a $12M Series A led by a well known fund.", "Orbit is a fast-growing AI startup."], text = (firm: number, title: string) => (firm < 10 && title === "Software Engineer" ? says[firm % 2] : "We build bridges.");
  const some = new Map<string, Feed>(Array.from({ length: 20 }, (_, n) => ["lever:mixed" + n, { names: [`Mixed ${String.fromCharCode(65 + n)}`], lights: [
    ...["Software Engineer", "Accountant"].flatMap((title) => [["New York, NY", "US"], ["London, UK", "GB"]].map(([town, land]) => light(title, town, land, { text: text(n, title) }))),
    light("Software Engineer, Home", "United States", "US", { work: 1, text: text(n, "Software Engineer") }), light("Marketing Intern", "New York, NY", "US", { text: "" }),
    light("Accountant", "Manchester, UK", "GB", { text: "" }),
  ] }]));
  const made = build({ feeds: some, catalogue: [], cities: [], registered: new Set(), now, startups: new Map() }), ix = new JobIndex(await decode(made.file)), title = (path: string) => parsePage(path, ix)!.title, shown = (path: string) => render(ix, path)!;
  it("reads who is a startup from the adverts", () => {
    expect(made.report.startups).toHaveLength(10);
    expect(made.report.startups.map((s) => s.stage).sort()).toEqual([1, 1, 1, 1, 1, 3, 3, 3, 3, 3]);
    const known = (startups?: Map<string, boolean>) => { const { report, head } = build({ feeds: some, catalogue: [], cities: [], registered: new Set(), now, startups }); return [report.startups.length, head.companies.filter((row) => row[4]).length, head.pages.filter(([path]) => path.includes("/startups")).length > 0]; };
    // Without the list of names somebody read, the builder only reports what it found.
    expect(known()).toEqual([10, 0, false]);
    expect(known(new Map([["mixed-a", false], ["mixed-t", true]]))).toEqual([10, 10, true]);
  });
  it("answers each question under its own address", () => {
    expect(["/jobs/startups", "/jobs/united-kingdom/london/startups", "/jobs/united-states/remote/startups", "/jobs/role/software-engineer/startups", "/jobs/united-kingdom/london/role/accountant/startups", "/jobs/internships/startups", "/jobs/startups/series-a", "/jobs/europe/licensed-sponsors/startups"].map((path) => parsePage(path, ix)?.title)).toEqual([
      "startup jobs", "startup jobs in London", "remote startup jobs in the US", "software engineer jobs at startups", "accountant jobs at startups in London", "startup internships", "jobs at Series A startups", undefined]);
    expect(["/jobs/united-kingdom/visa-sponsorship/startups", "/jobs/remote/canada/startups", "/jobs/germany/startups"].filter((path) => ix.byCountry.has(path.split("/")[2])).map(title)).toEqual(["startup jobs with visa sponsorship in the UK"]);
  });
  it("holds exactly the startups of the list above it", () => {
    const lists = [...ix.pages.keys()].filter((path) => path.includes("/startups"));
    expect(lists).toEqual(expect.arrayContaining(["/jobs/startups", "/jobs/startups/series-a", "/jobs/united-states/new-york/startups", "/jobs/united-kingdom/london/role/software-engineer/startups", "/jobs/united-states/remote/startups"]));
    for (const path of lists) {
      const spec = parsePage(path, ix)!, own = spec.filter.startup, above = ix.recent(parsePage(spec.parent, ix)!.filter).filter((i) => (own === true ? ix.companyOf(i)[4] : ix.companyOf(i)[4] === own));
      expect([ix.recent(spec.filter), ix.pages.get(path)![0]], path).toEqual([above, above.length]);
    }
  });
  it("names the startups and the round each one states, and is linked from its place, role and employers", () => {
    const html = shown("/jobs/united-kingdom/london/startups");
    expect(html).toContain("Which startups are hiring in London?");
    expect(html).toMatch(/Mixed A<\/a>.*?<td class="words">Series A<\/td><td>2<\/td>/);
    expect(html).toContain('href="/jobs/united-kingdom/london/role/software-engineer/startups"');
    expect(shown("/jobs/united-kingdom/london")).toContain("Startup jobs in London (20)");
    expect(shown("/jobs/united-kingdom/london/role/software-engineer")).toContain('href="/jobs/united-kingdom/london/role/software-engineer/startups"');
    expect(shown("/jobs/company/mixed-a")).toContain("Yes. Its own job adverts name Series A funding.");
    expect(shown("/jobs/company/mixed-b")).toContain("Yes. It calls itself a startup in its own job adverts.");
    expect(shown("/jobs/company/mixed-t")).not.toContain("a startup?");
  });
  it("links only to lists that exist", () => {
    const known = new Set([...ix.pages.keys(), ...ix.salaries.keys(), ...statisticsPaths(ix), "/jobs", REPORT, "/jobs/salaries", "/jobs/companies"]);
    for (const path of ix.pages.keys()) for (const [, href] of shown(path).matchAll(/href="(\/jobs[^"#?]*)"/g)) expect(known.has(href.replace(/\/page\/\d+$/, "")) || href.startsWith("/jobs/companies/"), `${path} links to ${href}`).toBe(true);
  });
  it("knows no other addresses", () => {
    for (const path of ["/jobs/startups/series-z", "/jobs/startups/startups", "/jobs/startups/role/accountant", "/jobs/tech/startups", "/jobs/internships/startups/seed", "/jobs/company/mixed-a/startups"]) expect(parsePage(path, ix), path).toBeNull();
  });
  it("is what an assistant finds, or technology jobs when no startup fits", () => {
    const ask = (query: string) => { const a = search(ix, { query }); return [a.total, a.see_all_url.replace("https://www.ezjobs.company", "")]; };
    expect(ask("startup jobs in London")).toEqual([20, "/jobs/united-kingdom/london/startups"]);
    expect(ask("software engineer at a startup in London")).toEqual([10, "/jobs/united-kingdom/london/role/software-engineer/startups"]);
  });
});

describe("lists by intake, subject, hours, age and pay", () => {
  it("answers each question under its own address", () => {
    expect(heading("/jobs/internships/summer-2027")).toBe("60 summer 2027 internships");
    expect(heading("/jobs/united-states/internships/summer-2027/finance")).toBe("30 summer 2027 finance internships in the US");
    expect(heading("/jobs/united-kingdom/internships/marketing")).toBe("30 marketing internships in the UK");
    expect(heading("/jobs/united-kingdom/part-time")).toBe("30 part-time jobs in the UK");
    expect(heading("/jobs/posted-today")).toMatch(/^\d+ jobs posted today$/);
    expect(heading("/jobs/united-states/over-100k")).toMatch(/^\d+ jobs paying over \$100,000 in the US$/);
    expect(heading("/jobs/company/giant/united-states")).toBe("200 jobs at Giant in the US");
  });
  it("counts only what the address says", () => {
    const rows = (path: string) => ix.recent(parsePage(path, ix)!.filter);
    expect(rows("/jobs/united-states/over-100k").every((i) => ix.c.payMin[i] >= 1000 && ix.c.currency[i] === 3)).toBe(true);
    expect(rows("/jobs/posted-today").every((i) => ix.c.posted[i] >= ix.head.at - 86400)).toBe(true);
    expect(rows("/jobs/united-kingdom/part-time").every((i) => /part-time/i.test(ix.title(i)))).toBe(true);
  });
  it("knows no other addresses", () => {
    for (const path of ["/jobs/united-states/over-90k", "/jobs/germany/over-100k", "/jobs/internships/summer-1999", "/jobs/internships/role/accountant", "/jobs/internships/nonsense", "/jobs/company/giant/internships/finance"]) expect([render(ix, path), nearest(ix, path)], path).toEqual([null, null]);
  });
  it("reads a subject from the words of a title as well as its role", () => {
    const subjects = (title: string) => subjectsOf(fold(title), (classify(title) ?? []).map((k) => k + 1));
    expect(subjects("Marketing Intern")).toEqual(["marketing"]);
    expect(subjects("Stage assistant chef de projet")).toEqual(["project-management"]);
    expect(subjects("Trainee Autovermietung")).toEqual([]);
  });
});

describe("salary pages", () => {
  it("states the typical pay first, in the country's own currency", () => {
    const us = page("/jobs/salaries/united-states/software-engineer"), uk = page("/jobs/salaries/united-kingdom");
    expect(us).toMatch(/<h1>Software engineer salary in the US<\/h1><p>Employers typically offer \$[\d,]+ to \$[\d,]+ a year/);
    expect(us).not.toMatch(/[£€]\d/);
    expect(uk).toMatch(/£[\d,]+ to £[\d,]+/);
    expect(uk).not.toMatch(/[$€]\d/);
  });
  it("lets no single employer decide a figure", () => {
    const rows = Array.from({ length: ix.head.roles }, (_, i) => i).filter((i) => /^Software Engineer/.test(ix.title(i)) && ix.c.currency[i] === 3);
    const f = figures(ix, rows);
    expect(rows.length).toBeGreaterThan(200);
    expect(f.high).toBeLessThan(200000);
  });
  it("counts neither internships nor lists too small to mean something", () => {
    expect([...ix.salaries.keys()].some((p) => /intern/.test(p))).toBe(false);
    // Thirty adverts are too few for a country, and one role in one city must differ from the page above it.
    expect(render(ix, "/jobs/salaries/germany")).toBeNull();
    expect(render(ix, "/jobs/salaries/united-kingdom/london/accountant")).toBeNull();
    expect(render(ix, "/jobs/salaries/france")).toBeNull();
    expect(render(ix, "/jobs/salaries/united-states/software-engineer/page/2")).toBeNull();
  });
});

describe("every page", () => {
  const known = new Set([...ix.pages.keys(), ...ix.salaries.keys(), ...statisticsPaths(ix), "/jobs", REPORT, "/jobs/salaries", "/jobs/companies", ...[..."abcdefghijklmnopqrstuvwxyz"].map((l) => "/jobs/companies/" + l)]);
  const all = [...known].filter((p) => render(ix, p) !== null);
  it("has one heading, links only to pages that exist and shows the same answers to people and machines", () => {
    expect(all.length).toBeGreaterThan(80);
    for (const path of all.filter((p) => !p.endsWith("/csv"))) {
      const html = page(path), text = html.replace(/<(script|style)[\s\S]*?<\/\1>/g, "").replace(/<[^>]+>/g, " ");
      expect(html.match(/<h1>/g), path).toHaveLength(1);
      expect(text, path).not.toMatch(/undefined|NaN|\[object|—|→|✓/);
      for (const [, href] of html.matchAll(/href="(\/jobs[^"#?]*)"/g)) expect(known.has(href.replace(/\/page\/\d+$/, "")), `${path} links to ${href}`).toBe(true);
      const shown = text.replace(/\s+/g, " ");
      const faq = [data(html)].flat().find((d) => d["@type"] === "FAQPage");
      for (const q of faq?.mainEntity ?? []) expect(shown, path).toContain(q.name.replaceAll("&", "&amp;").replaceAll("'", "&#39;"));
    }
  });
  it("is in the sitemap once", () => {
    const files = sitemap(ix)!.match(/<sitemap>/g)!.length, listed = Array.from({ length: files }, (_, n) => [...sitemap(ix, n)!.matchAll(/<loc>https:\/\/www\.ezjobs\.company([^<]+)/g)].map((m) => m[1])).flat();
    expect(new Set(listed).size).toBe(listed.length);
    for (const path of all.filter((p) => !p.endsWith("/csv"))) expect(listed, path).toContain(path);
  });
});

describe("a list too short to publish", () => {
  it("shows the few jobs it has to whoever follows an old link, and asks search engines to leave it out", () => {
    for (const path of ["/jobs/united-states/melbourne", "/jobs/united-states/new-york/over-100k"]) {
      expect(ix.pages.has(path), path).toBe(false);
      expect(page(path), path).toContain('<meta name="robots" content="noindex">');
    }
    expect(page("/jobs/united-states/melbourne")).toContain("<strong>Recruiter</strong>");
    expect(page("/jobs/united-kingdom/london")).not.toContain("noindex");
  });
  it("sends people on when it has none: to the same list in the whole country, or else to the one above", () => {
    const to = (path: string) => { expect(render(ix, path), path).toBeNull(); return nearest(ix, path); };
    expect(to("/jobs/united-kingdom/manchester/role/recruiter")).toBe("/jobs/united-kingdom/role/recruiter");
    expect(to("/jobs/united-kingdom/manchester/internships")).toBe("/jobs/united-kingdom/internships");
    expect(to("/jobs/united-kingdom/manchester/engineering")).toBe("/jobs/united-kingdom/manchester");
    expect(to("/jobs/united-states/austin/role/recruiter")).toBe("/jobs/united-states/austin");
    expect(to("/jobs/germany/visa-sponsorship/role/accountant")).toBe("/jobs/germany");
    expect(to("/jobs/united-kingdom/london/page/99")).toBe("/jobs/united-kingdom/london");
    expect(to("/jobs/company/harbour/internships")).toBe("/?q=Harbour&industry=all");
    expect(to("/jobs/salaries/united-states/austin/recruiter")).toBe("/jobs/salaries/united-states/austin");
    expect(to("/jobs/salaries/atlantis")).toBeNull();
  });
  it("stays published until it falls below 60% of what a new one needs", () => {
    const elsewhere: [string, Feed][] = ["London, UK", "Berlin, Germany"].map((town, n) => [`lever:else${n}`, { names: [`Else Firm ${n}`], lights: [light("Designer", town, n ? "DE" : "GB")] }]);
    const firms = (recruiters: number) => new Map<string, Feed>([...elsewhere, ...Array.from({ length: 12 }, (_, n): [string, Feed] => [`lever:leeds${n}`, { names: [`Leeds Firm ${n}`], lights: ["Accountant", "Solicitor", ...(n < recruiters ? ["Recruiter"] : [])].map((title) => light(`${title} ${n}`, "Leeds, UK", "GB")) }])]);
    const lists = (recruiters: number, published?: Set<string>) => build({ feeds: firms(recruiters), catalogue: [], cities: [], registered: new Set(), now, published }).head.pages.map(([path]) => path);
    const list = "/jobs/united-kingdom/leeds/role/recruiter", before = new Set([list]);
    expect([lists(10), lists(7), lists(7, before), lists(5, before)].map((all) => all.includes(list))).toEqual([true, false, true, false]);
  });
});

describe("revised search results", async () => {
  const sample = new Map<string, Feed>();
  for (const [k, name] of ["Mayo Clinic", "Crédit Agricole", "LinkedIn", "Firm D", "Firm E"].entries()) {
    sample.set("lever:sample" + k, { names: [name], lights: [
      ...Array.from({ length: 10 }, (_, i) => light("Engineering Intern " + i, k === 2 ? "Dublin, Ireland" : "Paris, France", k === 2 ? "IE" : "FR",
        { posted: now / 1000 - (i < 6 ? 2 : 8) * 86400, work: i < 4 ? 2 : undefined })),
      ...Array.from({ length: 4 }, (_, i) => light("PHP Developer " + i, "Berlin, Germany", "DE", { work: i === 1 ? 1 : undefined })),
      ...Array.from({ length: k ? 3 : 56 }, (_, i) => light("HR Manager " + i, "London, UK", "GB")),
    ] });
  }
  const index = new JobIndex(await decode(build({ feeds: sample, catalogue: [], cities: [], registered: new Set(), now }).file));
  it("dates just the revised lists in the sitemap and preserves newer postings", () => {
    const revised = "/jobs/company/mayo-clinic", control = "/jobs/company/credit-agricole";
    const dateOf = (path: string) => sitemap(index, 0)!.split(`${path}</loc><lastmod>`)[1]?.slice(0, 10);
    expect(dateOf(revised)).toBe(resultRevision);
    expect(dateOf(control)).toBe(new Date(index.pages.get(control)![2] * 1000).toISOString().slice(0, 10));
    const saved = index.pages.get(revised)!;
    try {
      const later = Date.parse(resultRevision) + 86400_000;
      index.pages.set(revised, [saved[0], saved[1], later / 1000]);
      expect(dateOf(revised)).toBe(new Date(later).toISOString().slice(0, 10));
    } finally { index.pages.set(revised, saved); }
  });
  const result = (path: string) => {
    const html = render(index, path)!;
    const text = /<meta name="description" content="([^"]*)"/.exec(html)![1];
    expect(text.length).toBeLessThanOrEqual(160);
    expect(data(html)[0].description).toEqual(text);
    expect(html).toContain(`<link rel="canonical" href="https://www.ezjobs.company${path}">`);
    return { html, text };
  };
  it("keeps the exact employer, 21 days and chosen subset when visitors filter a list", () => {
    const filters = (path: string) => {
      const href = /<a class="action" href="([^"]+)" rel="nofollow">Filter these jobs<\/a>/.exec(render(index, path)!)![1];
      return Object.fromEntries(new URL(href.replaceAll("&amp;", "&"), "https://www.ezjobs.company").searchParams);
    };
    const basic = { employer: "mayo-clinic", posted: "21", industry: "all" };
    expect(filters("/jobs/company/mayo-clinic")).toEqual(basic);
    expect(filters("/jobs/company/mayo-clinic/page/2")).toEqual(basic);
    expect(filters("/jobs/company/mayo-clinic/remote")).toEqual({ ...basic, work: "Remote" });
    expect(filters("/jobs/company/credit-agricole/internships")).toEqual({ ...basic, employer: "credit-agricole", q: "internship" });
    expect(filters("/jobs/company/linkedin/ireland")).toEqual({ ...basic, employer: "linkedin", country: "IE" });
  });
  it("leads with the employer and only counts the selected vacancies, dates and towns", () => {
    const main = result("/jobs/company/mayo-clinic");
    expect(main.html).toContain("<title>Mayo Clinic jobs · 70 openings | EzJobs</title>");
    expect(main.text).toContain("London (56)");
    expect(main.text).not.toContain("most in");
    expect(result("/jobs/company/mayo-clinic/page/2").html).toContain(" | Page 2 | EzJobs");
    const internships = result("/jobs/company/credit-agricole/internships");
    expect(internships.html).toContain("<title>Crédit Agricole internships · 10 openings | EzJobs</title>");
    expect(internships.text).toContain("6 were posted in the last 7 days. 4 are hybrid.");
    const country = result("/jobs/company/linkedin/ireland");
    expect(country.html).toContain("<title>LinkedIn · 10 jobs in Ireland | EzJobs</title>");
    expect(country.text).toContain("Dublin (10)");
    expect(country.text).not.toMatch(/Berlin|London/);
  });
  it("links to the exact remote subset, even when too short to index, and omits first sightings from the week", () => {
    const path = "/jobs/role/php-developer", subset = "/jobs/remote/role/php-developer";
    const rows = index.recent(parsePage(path, index)!.filter);
    index.c.flags[rows[0]] |= 2;
    const { html, text } = result(path);
    expect(html).toContain("<title>20 PHP developer jobs · 5 remote | EzJobs</title>");
    expect(text).toContain("19 were posted in the last 7 days. 5 are remote.");
    expect(html).toContain(`<a href="${subset}" rel="nofollow">5 remote jobs</a>`);
    expect(result(subset).html).toContain('name="robots" content="noindex"');
    expect(index.pages.has(subset)).toBe(false);
  });
});

describe("the text under a search result", () => {
  const read = (html: string) => html.match(/<meta name="description" content="([^"]*)"/)![1].replace(/&#?\w+;/g, "x");
  it("fits what Google and Bing show on every published list, and keeps the count, the week and the date", () => {
    for (const path of ix.pages.keys()) {
      const text = read(page(path)!);
      expect(text.length, `${path}: ${text}`).toBeLessThanOrEqual(160);
      expect(text.length, path).toBeGreaterThan(25);
    }
    expect(read(page("/jobs/united-kingdom/london")!)).toMatch(/^\d+ jobs in London at .*Updated \d+ \w+ \d{4}\./);
  });
  it("drops names first, then the parts that no longer fit, and never cuts a word", () => {
    expect(snippet(["A, B and C.", "A."], "New.")).toBe("A, B and C. New.");
    expect(snippet(["x".repeat(156) + ".", "Short."], "Later.")).toBe("Short. Later.");
    expect(snippet(["x".repeat(150) + "."], "Much too long to fit.", false, "Fits.")).toBe("x".repeat(150) + ". Fits.");
    expect(snippet(["word ".repeat(40)])).toMatch(/word…$/);
  });
});

it("adds guidance only to the international trial and links national roles to global roles", () => {
  const html = page("/jobs/europe/role/software-engineer");
  expect(html).toContain("data-international");
  expect(html).toContain("Preview every role for free");
  expect(page("/jobs/germany/role/software-engineer")).toContain('href="/jobs/role/software-engineer"');
  expect(page("/jobs/germany/role/software-engineer")).not.toContain("data-international");
});
