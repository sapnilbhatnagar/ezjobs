import { beforeAll, describe, expect, it } from "vitest";
import { atlasCounts, EMPTY, placeList, roleList, searchFilter } from "../cloudflare/jobIndex/api.ts";
import { addresses, render, rolePage, sitemap } from "../cloudflare/jobIndex/render.ts";
import { jobsForGoogle, publicAddresses } from "../cloudflare/jobIndex/announce.ts";
import { REPORT } from "../cloudflare/jobIndex/reports.ts";
import { boardNames, build, type CatalogueRow, type Feed } from "../scripts/index/build.ts";
import { auditSearchPreviews } from "../scripts/index/publish.ts";
import { decode, FREE, hexId, LISTED, open, PRICED, READ, TECH, type RecordRow } from "../shared/jobIndex/codec.ts";
import { JobIndex } from "../shared/jobIndex/engine.ts";
import { listsOf, parsePage } from "../shared/jobIndex/pages.ts";
import { isOpenRole } from "../src/lib/accessRules.ts";
import { ENGLISH, PART, SOUGHT, TOLD_SHIFT, VISA, type Light } from "./jobLight.ts";
import { branchJob, reviewBoard } from "./indexReview.ts";
import { gunzipSync } from "node:zlib";

const now = Date.parse("2026-12-22T09:00:00Z"), day = 86400;
const cities = [{ id: "london", label: "London", country: "United Kingdom", country_code: "GB" }, { id: "berlin", label: "Berlin", country: "Germany", country_code: "DE" }];
const light = (id: string, title: string, label: string, more: Partial<Light> = {}): Light => ({ id, title, label, url: "https://careers.example.com/" + id, posted: now / 1000 - 3600 * ((Number(id) % 100) + 1), text: "About the role. You will do good work here.", flags: ENGLISH, body: "body-" + id, ...more });
const live = (id: string, title: string, company: string, places: string[], more: Partial<Record<number, unknown>> = {}): CatalogueRow =>
  Object.assign([id, title, "greenhouse-" + company.toLowerCase(), company, "Engineering", "Hybrid", new Date(now - 2 * day * 1000).toISOString(), "exact", "city", 60000, 80000, "GBP", true, places] as CatalogueRow, more);
const towns = ["Berlin, Germany", "Munich, Germany", "Hamburg, Germany"], names = ["Acme", "Brightworks", "Corvid", "Delta Systems", "Elmtree", "Foundry"];
const feeds = new Map<string, Feed>(names.map((name, n) => ["lever:" + name.toLowerCase().replace(" ", ""), { names: [name], lights: Array.from({ length: 6 }, (_, i) => light(`${n}${i}`, ["Software Engineer", "Data Analyst", "Account Executive"][i % 3] + (i > 2 ? " II" : ""), towns[(n + i) % 3])) }]));
feeds.get("lever:acme")!.lights.push(
  light("901", "Product Manager", "London, UK"), light("902", "Office Manager", "Berlin, Germany", { body: "same" }), light("903", "Office Manager", "Munich, Germany", { body: "same" }),
  light("904", "Warehouse Operative", "Berlin, Germany"), light("905", "Tax Manager", "Berlin, Germany", { posted: now / 1000 - 30 * day }), light("906", "Support Engineer", "Austin, TX", { flags: ENGLISH | VISA, pay: [90000, 120000, "USD"], work: 1 }));
feeds.set("lever:live-already", { names: ["Livery"], lights: [light("801", "Software Engineer", "London, UK", { flags: ENGLISH | VISA }), light("802", "Software Engineer", "Leeds, UK"), light("803", "Tax Manager", "London, UK")] });
const catalogue = [live("greenhouse-livery-1", "Software Engineer", "Livery", ["london"]), live("greenhouse-old-1", "Software Engineer", "Oldco", ["london"], { 6: new Date(now - 40 * day * 1000).toISOString() })];
let result: ReturnType<typeof build>, ix: JobIndex;
beforeAll(async () => {
  result = build({ feeds, catalogue, cities, registered: new Set(["lever:live-already"]), now, tech: new Map([["corvid", false], ["foundry", false]]), sponsors: (name, places) => name === "Acme" && places.includes("london") });
  ix = new JobIndex(await decode(result.file));
});
const rows = () => Array.from({ length: ix.head.roles }, (_, i) => i);
const find = (title: string, company: string) => rows().filter((i) => ix.title(i) === title && ix.companyOf(i)[1] === company);

describe("building", () => {
  it("survives the trip through the file, newest first and each title once", async () => {
    const { head, columns } = await decode(result.file);
    expect(head.roles).toBe(result.report.roles);
    expect([...columns.posted]).toEqual([...columns.posted].sort((a, b) => b - a));
    expect(columns.titleAt.length - 1).toBe(new Set(rows().map((i) => ix.title(i))).size);
    await expect(decode(result.file.slice(0, result.file.length - 64))).rejects.toThrow("Incomplete index");
    // It arrives in pieces of any size.
    const pieces = (async function* () { for (let at = 0; at < result.file.length; at += 1013) yield result.file.subarray(at, at + 1013); })();
    expect((await open(pieces)).columns).toEqual(columns);
  });
  it("counts one vacancy in two towns once and lists it in both", () => {
    const [i, ...rest] = find("Office Manager", "Acme");
    expect(rest).toEqual([]);
    expect(ix.label(i)).toBe("Berlin, Germany; Munich, Germany");
  });
  it("leaves out frontline work and anything older than 21 days", () => {
    expect(find("Warehouse Operative", "Acme")).toEqual([]);
    expect(find("Tax Manager", "Acme")).toEqual([]);
    expect(rows().some((i) => ix.companyOf(i)[1] === "Oldco")).toBe(false);
  });
  it("keeps the catalogue's copy of a role, teaches it what the advert says and adds only what is missing", () => {
    const [i, ...rest] = find("Software Engineer", "Livery");
    expect(rest).toEqual([]);
    expect(ix.id(i)).toBe("greenhouse-livery-1");
    expect(ix.select({ visa: true, company: ix.byCompany.get("livery") })).toEqual([i]);
    expect(find("Tax Manager", "Livery")).toHaveLength(1);
  });
  it("holds boards that are not on an approved list and reports them", () => {
    const some = build({ feeds, catalogue: [], cities, registered: new Set(), approved: new Map([["lever:acme", undefined]]), now });
    expect(some.report.boards).toBe(1);
    expect(some.report.queue.map((q) => q.board)).toContain("lever:corvid");
  });
  it("shows one requisition once when a hiring system publishes it on several sites", async () => {
    const site = (n: string, ids: string[]) => ids.map((id) => light(`${n}:${id}`, "Engineer " + id, "Leeds, UK", { posted: now / 1000 - 3600 }));
    const ford = build({ catalogue: [], cities, registered: new Set(), now, feeds: new Map([
      ["oracle:efds.fa.em5.oraclecloud.com/Model-e", { names: ["Ford Model-e"], lights: site("Model-e", ["1", "2"]) }],
      ["oracle:efds.fa.em5.oraclecloud.com/CX_1", { names: ["Ford"], lights: site("CX_1", ["1", "2", "3"]) }],
      ["oracle:other.fa.em5.oraclecloud.com/CX_1", { names: ["Rival"], lights: site("CX_1", ["1"]) }],
    ]) });
    const index = new JobIndex(await decode(ford.file));
    expect(Array.from({ length: index.head.roles }, (_, i) => index.companyOf(i)[1] + " " + index.title(i)).sort()).toEqual(["Ford Engineer 1", "Ford Engineer 2", "Ford Engineer 3", "Rival Engineer 1"]);
  });
  it("keeps an older role for the Job List only while the employer's list confirms it, and never counts it in the Directory", async () => {
    const aged = (id: string, days: number, more: Partial<Light> = {}) => light(id, "Tax Manager " + id, "Leeds, UK", { posted: now / 1000 - days * day, ...more }), hour = 3600000;
    const older = new JobIndex(await decode(build({ catalogue: [], cities, registered: new Set(["lever:own"]), now, feeds: new Map<string, Feed>([
      ["lever:acme", { names: ["Acme"], at: now - 20 * hour, lights: [aged("1", 2), aged("2", 5), aged("3", 6), aged("4", 30), aged("5", 40, { text: "" }), aged("6", 46)] }],
      ["lever:corvid", { names: ["Corvid"], at: now - 60 * hour, lights: [aged("7", 3), aged("8", 30)] }],
      ["lever:own", { names: ["Own"], at: now - 2 * hour, lights: [aged("9", 30)] }],
    ]) }).file));
    expect(Array.from({ length: older.head.roles }, (_, i) => older.title(i).slice(-1))).toEqual(["1", "7", "2", "3", "4"]);
    expect(older.recent({}).map((i) => older.title(i).slice(-1))).toEqual(["1", "7", "2", "3"]);
    expect(render(older, "/jobs")).toContain("There are 4 ");
  });
  it("counts fresh roles and employers over exactly the same Directory window", async () => {
    const role = (id: string, days: number) => light(id, "Tax Manager " + id, "Leeds, UK", { posted: now / 1000 - days * day });
    const index = new JobIndex(await decode(build({ catalogue: [], cities, registered: new Set(), now, feeds: new Map<string, Feed>([
      ["lever:own", { names: ["Own"], at: now, lights: [role("1", 21), role("2", 1)] }],
      ["lever:corvid", { names: ["Corvid"], at: now, lights: [role("3", 30)] }],
      ["lever:acme", { names: ["Acme"], at: now, lights: [role("4", 70)] }],
    ]) }).file));
    expect(index.head.roles).toBe(3);
    expect(index.employers).toBe(2);
    expect(index.directoryTotals).toEqual({ fresh: 2, freshEmployers: 1 });
    expect(index.directoryTotals.fresh).toBe(index.recent({}).length);
    expect(index.directoryTotals).toBe(index.directoryTotals);
  });
  it("keeps older open adverts behind the others, where only a search that asks for them finds one", async () => {
    const hour = 3600000, aged = (id: string, title: string, days: number, more: Partial<Light> = {}) => light(id, title, "Leeds, UK", { posted: now / 1000 - days * day, ...more });
    const make = async (old: boolean) => {
      const keep = (all: Light[]) => all.filter((l) => old || l.posted >= now / 1000 - 45 * day);
      const made = build({ cities, now, registered: new Set(["lever:own"]), tech: new Map([["acme", true]]),
        catalogue: [live("greenhouse-own-1", "Data Analyst", "Own", ["london"], { 6: new Date(now - 30 * day * 1000).toISOString() }), live("greenhouse-own-2", "Tax Manager", "Own", ["london"])],
        feeds: new Map<string, Feed>([
          ["lever:acme", { names: ["Acme"], at: now - 20 * hour, lights: keep([aged("1", "Tax Manager", 150, { body: "tax" }), aged("2", "Tax Manager", 3, { body: "tax" }), aged("3", "Office Manager", 40), aged("4", "Office Manager", 60), aged("5", "Data Analyst", 90, { body: "data" }), aged("6", "Data Analyst", 80, { body: "data" }), aged("7", "Recruiter", 70, { text: "" }), aged("8", "Recruiter", 181)]) }],
          ["lever:corvid", { names: ["Corvid"], at: now - 60 * hour, lights: keep([aged("11", "Product Manager", 4), aged("12", "Recruiter", 60)]) }],
          ["lever:own", { names: ["Own"], at: now - 2 * hour, lights: keep([aged("21", "Product Manager", 30), aged("22", "Product Manager", 61), { ...aged("23", "Data Analyst", 60), label: "London, UK" }, { ...aged("24", "Tax Manager", 60), label: "London, UK" }]) }],
          ["ashby:acme", { names: ["Acme"], at: now - 20 * hour, lights: keep([aged("51", "Office Manager", 50), aged("52", "Payroll Manager", 50)]) }],
          ["lever:quiet", { names: ["Quiet"], at: now - 2 * hour, lights: keep([aged("31", "Tax Manager", 100)]) }],
          ["lever:agency", { names: ["Best Recruitment"], at: now, lights: keep([aged("41", "Tax Manager", 100)]) }],
        ]) });
      return { ...made, ix: new JobIndex(await decode(made.file)) };
    };
    const plain = await make(false), full = await make(true), say = (x: JobIndex, i: number) => `${x.companyOf(i)[1]}: ${x.title(i)} ${Math.round((now / 1000 - x.c.posted[i]) / day)}`, all = (x: JobIndex, n: number) => Array.from({ length: n }, (_, i) => say(x, i));
    expect(all(full.ix, full.head.roles)).toEqual(["Own: Tax Manager 2", "Acme: Tax Manager 3", "Corvid: Product Manager 4", "Acme: Office Manager 40"]);
    // Another text on the same site is another vacancy. The same text, another site's copy and one the catalogue shows are not repeated.
    expect(all(full.ix, full.ix.c.posted.length).slice(full.head.roles)).toEqual(["Acme: Payroll Manager 50", "Acme: Office Manager 60", "Own: Product Manager 61", "Acme: Data Analyst 80", "Quiet: Tax Manager 100"]);
    // Nothing else moves: the same roles, figures and lists as without them.
    expect(all(plain.ix, plain.head.roles)).toEqual(all(full.ix, full.head.roles));
    expect([plain.head.older, full.head.older, full.report.older, plain.ix.employers, full.ix.employers, full.head.companies.length]).toEqual([0, 5, 5, 3, 3, 4]);
    expect(full.report).toMatchObject({ roles: plain.report.roles, wide: plain.report.wide, technology: plain.report.technology, companies: plain.report.companies });
    expect([full.head.pages, full.head.salaries, placeList(full.ix)]).toEqual([plain.head.pages, plain.head.salaries, placeList(plain.ix)]);
    const list = async (x: JobIndex, q: string) => (await roleList(x, searchFilter(x, new URLSearchParams(q))!, new URLSearchParams(q), async () => new Map(), false, now / 1000)) as { total: number; companies: number; items: { id: string }[]; facets?: { posted: Record<string, number>; industry: object; work: object } };
    expect({ ...(await list(full.ix, "facets=true")), facets: 0 }).toEqual({ ...(await list(plain.ix, "facets=true")), facets: 0 });
    const usual = (await list(full.ix, "facets=true")).facets!, wide = await list(full.ix, "facets=true&posted_days=180");
    expect([usual.posted["45"], usual.posted["180"], usual.industry, usual.work]).toEqual([3, 8, { tech: 2, all: 3 }, { "": 3, Remote: 0, Hybrid: 0, "On-site": 0 }]);
    expect([wide.total, wide.facets!.posted["45"], wide.facets!.industry]).toEqual([8, 3, { tech: 5, all: 8 }]);
    expect((await list(full.ix, "tech_only=true&posted_days=180")).total).toBe(5);
    // A second page goes on past the usual days.
    const first = (await list(full.ix, "limit=4&posted_days=180")) as Awaited<ReturnType<typeof list>> & { next_cursor: object };
    expect((await list(full.ix, "limit=4&posted_days=180&cursor=" + encodeURIComponent(JSON.stringify(first.next_cursor)))).items).toHaveLength(4);
    const map = (q: string) => atlasCounts(full.ix, new URLSearchParams(q), now / 1000)!;
    expect([map("city=world").total, map("city=world&posted_days=180").total]).toEqual([3, 8]);
    // Its own page opens by address, for a person who saved it.
    expect(wide.items.every((r) => full.ix.find(r.id) !== null)).toBe(true);
  });
  it("lets the oldest adverts go when there is no room for all", async () => {
    const lights = [100, 3, 60, 20, 150].map((days, n) => light(String(n), "Tax Manager " + days, "Leeds, UK", { posted: now / 1000 - days * day })), make = (most?: number) => build({ catalogue: [], cities, registered: new Set(), now, most, feeds: new Map<string, Feed>([["lever:acme", { names: ["Acme"], at: now, lights }]]) });
    const all = make(), some = make(3), ix = new JobIndex(await decode(some.file));
    expect([all.report.older, all.report, some.report]).toEqual([3, expect.not.objectContaining({ cut: expect.anything() }), expect.objectContaining({ roles: 2, older: 1, cut: 2 })]);
    expect(ix.select({ older: true }).map((i) => ix.title(i))).toEqual(["Tax Manager 3", "Tax Manager 20", "Tax Manager 60"]);
    expect([...some.packs.values()].length).toBeLessThanOrEqual(3);
    expect(some.head.pages).toEqual(all.head.pages);
  });
  it("counts an advert it read only in part for neither pay nor visas", async () => {
    const part = new JobIndex(await decode(build({ catalogue: [], cities, registered: new Set(), now, feeds: new Map<string, Feed>([["phenom:jobs.acme.example/gb/en_gb", { names: ["Acme"], lights: [light("1", "Tax Manager", "Leeds, UK", { flags: ENGLISH | PART }), light("2", "Tax Adviser", "Leeds, UK", { flags: ENGLISH | SOUGHT })] }]]) }).file));
    expect([0, 1].map((i) => [!!(part.c.flags[i] & READ), !!(part.c.flags[i] & PRICED)])).toEqual([[false, false], [true, true]]);
  });
  it("marks technology employers and technology work at any other, and lets a person's answer win", async () => {
    const plain = "We look after homes. You will run the office and answer the phone.", board = (name: string, more: Partial<Light> = {}): Feed => ({ names: [name], lights: ["Software Engineer", "Office Manager", "Tax Manager"].map((title, i) => light(String(i + 1), title, "Leeds, UK", { text: plain, ...more })) });
    const made = async (tech?: Map<string, boolean>) => {
      const { file, report } = build({ catalogue: [], cities, registered: new Set(), now, tech, feeds: new Map([["workday:homes/one", board("Homes Group")], ["ashby:orbit", board("Orbit", { flags: ENGLISH | (5 << TOLD_SHIFT) })]]) });
      const own = new JobIndex(await decode(file));
      return { report, marked: Array.from({ length: own.head.roles }, (_, i) => i).filter((i) => own.c.flags[i] & TECH).map((i) => own.companyOf(i)[1] + ": " + own.title(i)).sort() };
    };
    const all = (name: string) => ["Office Manager", "Software Engineer", "Tax Manager"].map((title) => name + ": " + title);
    expect(await made()).toMatchObject({ report: { technology: { employers: 1, roles: 4 } }, marked: ["Homes Group: Software Engineer", ...all("Orbit")] });
    expect((await made(new Map([["homes-group", true], ["orbit", false]]))).marked).toEqual([...all("Homes Group"), "Orbit: Software Engineer"]);
  });
  it("uses the name a person confirmed", async () => {
    const named = build({ catalogue: [], cities, registered: new Set(), now, approved: new Map([["oracle:eqid.fa.ocs.oraclecloud.com/cx_1", "M&S"]]), feeds: new Map([["oracle:eqid.fa.ocs.oraclecloud.com/CX_1", { names: ["MS"], lights: [light("CX_1:7", "Tax Manager", "London, UK", { posted: now / 1000 - 3600 })] }]]) });
    expect(new JobIndex(await decode(named.file)).companyOf(0)[1]).toBe("M&S");
  });
  it("marks a licensed sponsor only on its UK roles", () => {
    const sponsored = ix.select({ sponsor: true }).map((i) => ix.title(i));
    expect(sponsored).toEqual(["Product Manager"]);
  });
  it("prefers the open directory's name where the site only states a code", () => {
    expect(boardNames("oracle", { name: "External Careers", listed: "Oracle" })[0]).toBe("Oracle");
    expect(boardNames("lever", { name: "Acme" })[0]).toBe("Acme");
  });
});

describe("review", () => {
  const lights = Array.from({ length: 14 }, (_, i) => light(String(i), "Engineer " + i, "Berlin, Germany"));
  it("does not mistake a career site's address for an agency, or a page title for an employer", () => {
    expect(reviewBoard("successfactors:recruitment.tenaris.com", ["Tenaris"], lights)).toEqual({ name: "Tenaris", company: "tenaris" });
    expect(reviewBoard("oracle:abcd.fa.us2.oraclecloud.com/CX_1", ["Candidate Experience Site - Campus"], lights)).toEqual({ held: "employer name missing" });
    expect(reviewBoard("oracle:edzz.fa.em3.oraclecloud.com/CX_6001", ["UoB Employee"], lights)).toEqual({ held: "not a public employer board" });
    expect(reviewBoard("lever:acme", ["Acme"], lights.map((l) => ({ ...l, title: "Sales Representative" })))).toEqual({ held: "repeated advert titles" });
    expect(reviewBoard("lever:acme", ["Acme"], lights.map((l) => ({ ...l, title: "Sales Representative" })), "Acme")).toEqual({ name: "Acme", company: "acme" });
  });
  it("passes an employer and holds agencies, test sites and one advert under many titles", () => {
    expect(reviewBoard("lever:acme", ["Acme"], lights)).toEqual({ name: "Acme", company: "acme" });
    expect(reviewBoard("lever:best", ["Best Recruitment"], lights)).toHaveProperty("held");
    expect(reviewBoard("lever:acme-sandbox", ["Acme"], lights)).toHaveProperty("held");
    expect(reviewBoard("lever:acme", ["Acme"], lights.map((l) => ({ ...l, body: "same" })))).toEqual({ held: "repeated advert text" });
    expect(reviewBoard("lever:trust", ["Leeds Teaching Hospitals NHS Trust"], lights)).toHaveProperty("held");
  });
  it("leaves a chain's shop floor out and keeps its office", () => {
    for (const title of ["Full Time - Sales Specialist - Millwork - Day", "Assistant Manager - 1392", "Support Lead Part Time", "Grooming Salon Manager"]) expect(branchJob("lowe-s", title), title).toBe(true);
    for (const title of ["Sr Finance Manager - Marketing FP&A", "Manager, Software Engineering - MarTech", "Senior Data Analyst", "District Manager"]) expect(branchJob("petco", title), title).toBe(false);
    expect(branchJob("deloitte", "Assistant Manager - Audit")).toBe(false);
  });
  it("holds a board whose name belongs to another company, whoever else uses that name", () => {
    expect(reviewBoard("smartrecruiters:Walmart30", ["Walmart"], lights)).toEqual({ held: "held by name" });
    expect(reviewBoard("workday:walmart/WalmartExternal/wd5", ["Walmart"], lights)).toHaveProperty("name", "Walmart");
  });
  it("keeps a real four-letter employer and rejects an Oracle site that only knows its code", () => {
    expect(reviewBoard("oracle:abcd.fa.ocs.oraclecloud.com/CX_1", ["KUKA", undefined], lights)).toMatchObject({ name: "KUKA" });
    expect(reviewBoard("oracle:iaavbk.fa.ocs.oraclecloud.com/CX_1", ["Iaavbk"], lights)).toEqual({ held: "employer name missing" });
  });
});

describe("pages", () => {
  it("reads back every address the builder can count", () => {
    const all = new Set(rows().flatMap((i) => listsOf(i, ix.c, ix.head)));
    expect(all.size).toBeGreaterThan(40);
    for (const path of all) {
      const spec = parsePage(path, ix);
      expect(spec, path).not.toBeNull();
      // The page shows exactly the roles that were counted for it.
      const counted = rows().filter((i) => listsOf(i, ix.c, ix.head).includes(path));
      expect(ix.select(spec!.filter), path).toEqual(counted);
      expect(all.has(spec!.parent), path + " under " + spec!.parent).toBe(true);
    }
  });
  it("publishes only lists with a published parent", () => {
    expect(ix.pages.size).toBeGreaterThan(5);
    for (const path of ix.pages.keys()) { const { parent } = parsePage(path, ix)!; expect(parent === "/jobs" || ix.pages.has(parent), path).toBe(true); }
  });
  it("renders every list with working links, the same count everywhere and no employer address", () => {
    for (const path of ["/jobs", "/jobs/companies", ...ix.pages.keys()]) {
      const html = render(ix, path)!;
      expect(html, path).toBeTruthy();
      expect(html).not.toContain("careers.example.com");
      expect(html).not.toMatch(/[\u2013\u2014\u2190-\u21ff\u2713\u2714]/);
      // The Worker writes the hiring report itself, from the weeks it keeps.
      for (const [, link] of html.matchAll(/href="(\/jobs[^"#?]*)"/g)) expect(link === REPORT || render(ix, link), path + " links to " + link).toBeTruthy();
      if (ix.pages.has(path)) { const jobs = ix.pages.get(path)![0]; expect(html).toMatch(new RegExp(`<h1>${jobs} `)); expect(html).toContain(`"numberOfItems":${jobs}`); }
    }
  });
  it.each(["/jobs/atlantis", "/jobs/germany/page/1", "/jobs/germany/page/99", "/jobs/germany/role/astronaut", "/jobs/company/nobody", "/jobs//germany", "/jobs/companies/zz"])("has no page at %s", (path) => expect(render(ix, path)).toBeNull());
  it("keeps unselected wider roles at their original addresses alongside catalogue jobs", () => {
    const html = render(ix, "/jobs")!, links = [...html.matchAll(/<a([^>]*) href="\/(job|role)\/([^"]+)"/g)].map(([, more, kind, id]) => ({ nofollow: more.includes("nofollow"), kind, wide: /-x[0-9a-f]{12}$/.test(id) }));
    expect(new Set(links.map((l) => l.kind)).size).toBe(2);
    for (const l of links) { expect(l.kind).toBe(l.wide ? "role" : "job"); expect(l.nofollow).toBe(l.wide); }
  });
  it("keeps unconfirmed wider roles out of the sitemap", () => {
    expect(sitemap(ix)).toContain("jobs-sitemap-0.xml");
    const all = [0, 1, 2].map((n) => sitemap(ix, n) ?? "").join("");
    expect(all).toContain("/job/greenhouse-livery-1<");
    expect(all).not.toMatch(/\/job\/[^<]*-x[0-9a-f]{12}</);
    for (const path of ix.pages.keys()) expect(all).toContain(`https://www.ezjobs.company${path}<`);
    expect(sitemap(ix, 99)).toBeNull();
  });
});

const ask = (query: string) => { const p = new URLSearchParams(query), f = searchFilter(ix, p); return f && roleList(ix, f, p, async (rows) => new Map(rows.map((i) => [i, ["https://careers.example.com/x", "Preview", "Berlin"] as RecordRow])), false, now / 1000); };
describe("search", () => {
  it("never repeats a role the live catalogue already returned", async () => {
    const page = (await ask("city=world&limit=100"))!;
    expect(page.total).toBe(result.report.wide);
    expect(page.items.every((r) => /-x[0-9a-f]{12}$/.test((r as { id: string }).id))).toBe(true);
  });
  it("pages through every role once, in order, by date and by pay", async () => {
    for (const sort of ["recent", "salary"]) {
      const seen: string[] = [];
      for (let cursor: unknown = null, n = 0; n < 40; n++) {
        const page = (await ask(`city=world&limit=7&sort=${sort}${cursor ? "&cursor=" + encodeURIComponent(JSON.stringify(cursor)) : ""}`))!;
        seen.push(...page.items.map((r) => (r as { id: string }).id));
        if (!(cursor = page.next_cursor)) break;
      }
      expect(new Set(seen).size).toBe(seen.length);
      expect(seen.length).toBe(result.report.wide);
    }
  });
  it("filters by place, words, role, team, level of pay and visa", async () => {
    const total = async (q: string) => (await ask(q))!.total;
    expect(await total("city=berlin&country=DE")).toBe(ix.select({ wide: true, places: new Set([ix.byPlace.get("germany/berlin")!]) }).length);
    expect(await total("city=country:DE")).toBe(ix.select({ wide: true, country: ix.byCode.get("DE") }).length);
    expect(await total("query=acme+product")).toBe(1);
    expect(await total("query=" + encodeURIComponent("München"))).toBe(0);
    expect(await total("query=munich")).toBeGreaterThan(0);
    expect(await total("roles=" + encodeURIComponent('["data anal"]'))).toBe(12);
    expect(await total("min_salary=100000")).toBe(1);
    expect(await total("workplace=Remote")).toBe(1);
  });
  it("shows title matches before matches on the employer or town, as the live search does", async () => {
    const { items } = (await ask("query=data&limit=100"))!, first = (items as { title: string }[]).map((r) => /data/i.test(r.title));
    expect(first).toEqual([...first].sort((a, b) => Number(b) - Number(a)));
    expect(first.filter(Boolean)).toHaveLength(12);
  });
  it("leaves out employers the live catalogue already counts", async () => {
    expect((await ask("query=livery"))!).toMatchObject({ total: 1, companies: 0 });
    expect((await ask("query=corvid"))!).toMatchObject({ total: 6, companies: 1 });
  });
  it("lists towns for the location picker with counts that match their search", async () => {
    const { cities, countries } = placeList(ix);
    expect(countries.map((c) => c.code)).toContain("DE");
    for (const c of cities) expect([(await ask(`city=${c.id}&country=${c.country_code}`))!.total, (await ask(`city=${c.id}&country=${c.country_code}&tech_only=true`))!.total], c.id).toEqual([c.roles, c.tech]);
    for (const c of countries) expect([(await ask(`city=country:${c.code}`))!.total, (await ask(`city=country:${c.code}&tech_only=true`))!.total], c.code).toEqual([c.roles, c.tech]);
    expect(countries.some((c) => c.tech > 0 && c.tech < c.roles)).toBe(true);
  });
  it("gives the map the same totals as the Job List for every place and filter", async () => {
    const atlas = (q: string) => atlasCounts(ix, new URLSearchParams(q), now / 1000)!;
    for (const more of ["", "&workplace=Remote", "&team=Engineering", "&posted_days=3", "&tech_only=true", "&tech_only=true&posted_days=3"]) {
      const world = atlas("city=world" + more), all = (await ask("city=world" + more))!;
      expect([world.total, world.companies]).toEqual([all.total, all.companies]);
      for (const [id, code, roles, companies] of world.cities) { const list = (await ask(`city=${id}&country=${code}${more}`))!; expect([roles, companies], id + more).toEqual([list.total, list.companies]); }
      for (const [code, , , roles, companies] of world.countries) { const list = (await ask(`city=country:${code}${more}`))!; expect([roles, companies], code + more).toEqual([list.total, list.companies]); }
    }
    const berlin = atlas("city=berlin&country=DE&employers=true");
    expect(berlin.employers.reduce((sum, e) => sum + e[3], 0)).toBe(berlin.total);
    expect(berlin.total).toBeGreaterThan(0);
    expect(atlas("city=country:DE").cities.every((c) => c[1] === "DE")).toBe(true);
    expect(atlas("sector=ai")).toMatchObject({ total: 0, cities: [] });
    expect(atlasCounts(ix, new URLSearchParams("posted_days=9"))).toBeNull();
  });
  it("means the catalogue's London when no country is given", async () => {
    const away = build({ feeds: new Map<string, Feed>([["lever:maple", { names: ["Maple"], lights: [light("701", "Tax Manager", "London, Ontario, Canada"), light("702", "Office Manager", "London, UK")] }]]), catalogue: [], cities, registered: new Set(), now }), both = new JobIndex(await decode(away.file));
    const count = (q: string) => both.select(searchFilter(both, new URLSearchParams(q)) as object).length;
    expect([count("city=london"), count("city=london&country=CA"), count("")]).toEqual([1, 1, 2]);
  });
  it("answers nothing, not everything, for a question it cannot answer", async () => {
    for (const q of ["sector=ai", "located_only=true", "west=1&south=1&east=2&north=2", "city=atlantis", "company=nobody", "query=%22%22"]) expect(searchFilter(ix, new URLSearchParams(q)), q).toBe(EMPTY);
    for (const q of ["city=../x", "roles=nope", "since=yesterday", "query=" + "x".repeat(200)]) expect(searchFilter(ix, new URLSearchParams(q)), q).toBeNull();
    for (const q of ["limit=0", "limit=500", "posted_days=9", "sort=random", "cursor=1"]) expect(await ask(q), q).toBeNull();
  });
  it("counts technology roles and every industry's in both views", async () => {
    type Page = { total: number; items: { id: string }[]; facets: { industry: { tech: number; all: number }; posted: Record<string, number>; work: Record<string, number> } };
    for (const more of ["", "&workplace=Remote", "&posted_days=3", "&city=country:DE", "&query=manager"]) {
      const wide = (await ask("facets=true" + more)) as Page, tech = (await ask("facets=true&tech_only=true" + more)) as Page;
      expect(tech.facets.industry, more).toEqual({ tech: tech.total, all: wide.total });
      expect(wide.facets.industry, more).toEqual(tech.facets.industry);
      if (!more) expect([tech.facets.posted["45"], tech.facets.work[""]]).toEqual([tech.total, tech.total]);
    }
    const some = (await ask("tech_only=true&limit=100")) as Page;
    expect(some.total).toBeGreaterThan(0);
    expect(some.total).toBeLessThan(result.report.wide);
  });
  it("counts the same windows and work arrangements as the live catalogue", async () => {
    const { facets, total } = (await ask("facets=true")) as { total: number; facets: { posted: Record<string, number>; work: Record<string, number>; hours: Record<string, number> } };
    expect(facets.posted["45"]).toBe(total);
    expect(facets.posted["1"]).toBeLessThanOrEqual(facets.posted["7"]);
    expect(facets.work[""]).toBe(total);
    expect(Object.values(facets.hours).reduce((a, b) => a + b, 0)).toBe(total);
  });
});

describe("words in titles", () => {
  it("finds the same titles however many searches came before, with accents, signs and phrases", async () => {
    const all = ["Ingénieur Logiciel", "Software Engineer – Payments", "C++ Developer", "Part-time Office Manager", "Part Time Tax Manager", "ソフトウェア Engineer", "Reengineering Consultant", "Büroleiter"];
    const own = new JobIndex(await decode(build({ catalogue: [], cities, registered: new Set(), now, feeds: new Map<string, Feed>([["lever:acme", { names: ["Acme"], lights: all.map((title, i) => light(String(i), title, "Berlin, Germany")) }]]) }).file));
    const found = (...words: string[]) => own.select({ words }).map((i) => own.title(i)).sort();
    for (let round = 0; round < 3; round++) {
      expect(found("engineer")).toEqual(["Software Engineer – Payments", "ソフトウェア Engineer"].filter((t) => own.select({}).some((i) => own.title(i) === t)));
      expect([found("ingenieur"), found("payments", "engineer"), found("c++"), found("part time"), found("buroleiter"), found("gineer"), found("エンジニア")]).toEqual([["Ingénieur Logiciel"], ["Software Engineer – Payments"], ["C++ Developer"], ["Part Time Tax Manager"], ["Büroleiter"], [], []]);
      // More words than are remembered, one of them used again each time.
      for (let i = 0; i < 60; i++) expect(found("engineer", "zz" + i)).toEqual([]);
      expect(own.select({ prefixes: ["office", "tax"] })).toHaveLength(2);
      expect(own.select({ titled: ["manager"] })).toHaveLength(2);
    }
  });
});

describe("free search previews from reviewed feeds", () => {
  const board = "lever:acme", employer = feeds.get(board)!;
  const text = "What you will do. Build reporting tools for finance teams. You will design the data model, verify the daily inputs with our accounting team, and work with product designers to show customers where their costs changed. Review pull requests and support colleagues when new customers connect their first account.";
  const advert = (more: Partial<Light> = {}) => light("2", "Data Engineer", "London, UK", { text, flags: ENGLISH | SOUGHT, ...more });
  const sample = (roles: Light[], at: number | undefined, approved = true) => {
    const copy = new Map(feeds);
    copy.set(board, { ...employer, at, lights: [...employer.lights, ...roles] });
    return build({ feeds: copy, catalogue, cities, registered: new Set(), now, approved: new Map([...copy.keys()].filter(k => approved || k !== board).map(k => [k, undefined])) });
  };
  it("adds a separate child sitemap, retains existing addresses and serves a single ordinary canonical", async () => {
    const long = text + " Experience in data modelling and analytics is essential.";
    const built = sample([advert({ long })], now), own = new JobIndex(await decode(built.file));
    const baseline = new JobIndex(await decode(sample([advert({ long })], undefined).file));
    const { widePreviews } = addresses(own);
    expect(built.report.searchPreviews.listed).toBe(1);
    expect(widePreviews).toHaveLength(1);
    expect(addresses(own)).toEqual({ ...addresses(baseline), widePreviews });
    expect(await auditSearchPreviews(built)).toEqual({ checked: 1 });
    await expect(auditSearchPreviews({ ...built, packs: new Map() })).rejects.toThrow("Missing preview record");
    const files = sitemap(baseline)!.match(/<sitemap>/g)!.length;
    for (let n = 0; n < files; n++) expect(sitemap(own, n)).toEqual(sitemap(baseline, n));
    const path = widePreviews[0][0], id = path.slice(5), i = own.find(id)!;
    expect(own.title(i)).toBe("Data Engineer");
    expect(isOpenRole(id, "acme")).toBe(true);
    expect(sitemap(own, files)).toContain("https://www.ezjobs.company" + path + "</loc>");
    expect(sitemap(own, files + 1)).toBeNull();
    expect(publicAddresses(own)).toEqual(publicAddresses(baseline));
    expect(jobsForGoogle(own)).toEqual(jobsForGoogle(baseline));
    const list = render(own, "/jobs/company/acme")!;
    expect(list).toContain('<a href="' + path + '">');
    expect(list).toContain('"url":"https://www.ezjobs.company' + path + '"');
    expect(list).not.toContain("/role/" + id);
    const record = [...built.packs.values()].flatMap(z => Object.entries(JSON.parse(gunzipSync(z).toString()) as Record<string, RecordRow>)).find(([key]) => key === id.slice(-12))![1];
    const html = rolePage(own, i, record);
    expect(html).toContain('rel="canonical" href="https://www.ezjobs.company' + path + '"');
    expect(html).toContain('"@type":"WebPage"');
    expect(html).toContain(long);
    expect(html).toContain('href="/jobs/company/acme"');
    expect(html).toContain('href="' + advert().url + '"');
    expect(html).not.toMatch(/noindex|JobPosting/);
    for (const row of [["", text, ""], [record[0], "No details", ""]] as RecordRow[])
      expect(rolePage(own, i, row)).toContain('content="noindex"');
    own.c.flags[i] &= ~FREE;
    expect(addresses(own).widePreviews).toEqual([]);
    expect(rolePage(own, i, record)).not.toContain(record[0]);
    expect(rolePage(own, i, record)).toContain('content="noindex"');
  });
  it("requires a confirmed board, an employer date, a free application and useful distinct duties", () => {
    const listed = (roles: Light[], at = now) => sample(roles, at).report.searchPreviews.listed;
    const boundary = now / 1000 - 21 * day;
    expect(listed([advert({ day: 1, posted: boundary })], now - 36 * 3600000)).toBe(1);
    expect(listed([advert({ posted: boundary })], now - 36 * 3600000 - 1)).toBe(0);
    expect(listed([advert()], now + 1)).toBe(0);
    expect(sample([advert()], undefined).report.searchPreviews.listed).toBe(0);
    expect(sample([advert()], now, false).report.searchPreviews.listed).toBe(0);
    for (const change of [
      { posted: boundary - 1 }, { posted: now / 1000 + 1 }, { id: "1" }, { flags: PART }, { body: "" },
      { label: "Remote", work: 1 as const }, { url: "http://careers.example.com/2" }, { url: "https://example.com/" },
      { text: "" }, { text: "About the role. " + "Analyst ".repeat(48) }, { text: text.slice(0, 150) },
      { text: "About our company. " + text.replace(/What you will do|You will design/g, "Our company") },
    ]) expect(listed([advert(change)]), JSON.stringify(change)).toBe(0);
    // The second opening is on a locked role, with case and punctuation differences.
    expect(listed([advert(), advert({ id: "1", title: "Product Designer", body: "another", text: text.toUpperCase().replaceAll(".", "!") })])).toBe(0);
    expect(listed([advert(), advert({ id: "4", title: "Product Manager", body: "another", text: "Your mission. " + text })])).toBe(0);
    expect(listed([advert(), advert({ id: "4", title: "Product Manager", body: "another", text: "Your mission. " + text + " Support this team." })])).toBe(1);
  });
});

describe("access", () => {
  it("uses the shared rule and shows an employer link only on a free role", async () => {
    const page = (await ask("limit=100"))!, items = page.items as { id: string; locked?: boolean; source_url: string; company: { id: string } }[];
    for (const r of items) { const free = isOpenRole(r.id, r.company.id); expect(!r.locked, r.id).toBe(free); expect(!!r.source_url, r.id).toBe(free); }
  });
  it("keeps the employer link off a locked role's public page", () => {
    for (const i of rows().filter((i) => ix.isWide(i))) {
      const html = rolePage(ix, i, ["https://careers.example.com/secret", "Preview text.", "Berlin"]);
      expect(html.includes("careers.example.com")).toBe(!!(ix.c.flags[i] & FREE));
      expect(html).toContain('content="noindex"');
      expect(html).toContain("data-role-preview");
      expect(html).toContain(`<link rel="canonical" href="https://www.ezjobs.company/role/${ix.id(i)}">`);
    }
  });
  it("stores one record for every role outside the catalogue, and a preview without an address for locked live ones", () => {
    const records = [...result.packs.values()].flatMap((z) => Object.entries(JSON.parse(gunzipSync(z).toString()) as Record<string, RecordRow>)), wide = new Set(rows().filter((i) => ix.isWide(i)).map((i) => hexId(ix.c.idHigh[i], ix.c.idLow[i])));
    expect(records.filter(([key]) => wide.has(key)).length).toBe(result.report.wide);
    const previews = records.filter(([key]) => !wide.has(key));
    expect(previews.length).toBeGreaterThan(0);
    for (const [, [url, text, label]] of previews) { expect(url + label).toBe(""); expect(text).not.toBe(""); }
  });
  it("writes the page of a locked live role for search engines and leaves a free one to the site", () => {
    const kept = rows().filter((i) => !ix.isWide(i));
    expect(kept.some((i) => ix.c.idLow[i])).toBe(true);
    for (const i of kept) {
      const id = ix.id(i);
      expect(ix.findLive(id)).toBe(i);
      expect(ix.find(id)).toBeNull();
      if (ix.c.flags[i] & FREE) expect([ix.c.idHigh[i], ix.c.idLow[i]]).toEqual([0, 0]);
      const html = rolePage(ix, i, ["", "Preview text.", ""]);
      expect(html.includes('content="noindex"')).toBe(!(ix.c.flags[i] & LISTED));
      expect(html).toContain(`<link rel="canonical" href="https://www.ezjobs.company/job/${id}">`);
      expect(rolePage(ix, i, ["", "", ""])).toContain('content="noindex"');
    }
    expect(ix.findLive("greenhouse-nobody-000000000000000000000000")).toBeNull();
  });
});

describe("remote roles by where the applicant lives", async () => {
  const remote = (id: string, title: string, label: string, open?: number) => light(id, title, label, { work: 1, ...(open ? { open } : {}) });
  const firms = ["Acme", "Brightworks", "Corvid", "Elmtree"], world = new JobIndex(await decode(build({
    feeds: new Map<string, Feed>(firms.map((name, n) => ["lever:" + name.toLowerCase(), { names: [name], lights: [
      remote(`${n}1`, "Software Engineer", "Remote - EMEA", 2 | 4 | 8), remote(`${n}2`, "Data Analyst", "Remote, Worldwide", 1), remote(`${n}3`, "Product Manager", "Lagos, Nigeria"),
      remote(`${n}4`, "Account Executive", "Remote - US"), remote(`${n}5`, "Recruiter", "Remote"), light(`${n}6`, "Accountant", "Lagos, Nigeria", { work: 3 }), remote(`${n}7`, "Copywriter", "Bengaluru, India"),
    ] }])), catalogue: [], cities: [], registered: new Set(), now,
  }).file));
  const titles = (path: string) => [...new Set(world.select(parsePage(path, world)!.filter).map((i) => world.title(i)))].sort();
  it("lists what is open to a country, its region or everyone, and nothing else", () => {
    expect(titles("/jobs/remote/nigeria")).toEqual(["Data Analyst", "Product Manager", "Software Engineer"]);
    expect(titles("/jobs/remote/kenya")).toEqual(["Data Analyst", "Software Engineer"]);
    expect(titles("/jobs/remote/india")).toEqual(["Copywriter", "Data Analyst"]);
    expect(titles("/jobs/remote/worldwide")).toEqual(["Data Analyst"]);
    expect(titles("/jobs/europe/remote")).toEqual(["Software Engineer"]);
    expect(titles("/jobs/remote/greece")).toEqual(["Data Analyst", "Software Engineer"]);
    // "Europe" may mean the European Union only, so it promises nothing to these.
    for (const slug of ["united-kingdom", "switzerland", "norway", "costa-rica"]) expect(parsePage("/jobs/remote/" + slug, world)).toBeNull();
  });
  it("counts each published list exactly as its page does", () => {
    const at = [...world.pages].filter(([path]) => path.startsWith("/jobs/remote/"));
    expect(at.map(([path]) => path)).toEqual(expect.arrayContaining(["/jobs/remote/nigeria", "/jobs/remote/kenya", "/jobs/remote/india"]));
    for (const [path, [jobs]] of at) expect(world.select(parsePage(path, world)!.filter)).toHaveLength(jobs);
  });
  it("says where each claim comes from", () => {
    const page = render(world, "/jobs/remote/nigeria")!;
    expect(page).toContain("12 remote jobs you can do from Nigeria");
    expect(page).toContain("Are there online or work from home jobs in Nigeria?");
    expect(page).toContain("4 name Nigeria as the location, 4 are open to a wider region that includes Nigeria and 4 are open to people anywhere in the world.");
    expect(page).toContain('href="/jobs/remote/kenya"');
  });
  it("keeps the employer's words for a role without a country, and never offers one as a place", () => {
    const i = Array.from({ length: world.head.roles }, (_, n) => n).find((n) => world.title(n) === "Recruiter")!;
    expect(world.label(i)).toBe("Remote");
    expect(rolePage(world, i, ["https://careers.example.com/x", "Preview", "Remote"])).toContain("Recruiter");
    expect(placeList(world).countries.map((c) => c.code).sort()).toEqual(["IN", "NG", "US"]);
    for (const path of ["/jobs/no-country", "/jobs/across-europe", "/jobs/remote/atlantis"]) expect(parsePage(path, world)).toBeNull();
  });
});
