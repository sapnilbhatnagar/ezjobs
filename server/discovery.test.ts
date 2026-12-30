import { describe, expect, it } from "vitest";
import {
  collection,
  detail,
  directory,
  directoryNotice,
  previewText,
  sitemap,
  type Entry,
} from "./discovery.ts";
import { fnv1a, isOpenRole, isOpenCompany } from "../src/lib/accessRules.ts";
import type { CatalogueRole } from "../src/lib/catalogueTypes.ts";
const cities = [
  { id: "berlin", country: "Germany", country_code: "DE", label: "Berlin" },
];
const now = new Date().toISOString();
const rows: Entry[] = Array.from({ length: 120 }, (_, i) => ({
  id: "role-" + i,
  company_id: "company-" + i,
  title: "Developer <script>alert(0)</script>",
  team: "Engineering",
  workplace: "Hybrid",
  name: "Example & Co",
  cities: ["berlin"],
  published_at: now,
  posted_precision: "exact",
  location_scope: "city",
}));
describe("Public discovery", () => {
  const d = directory(rows, cities);
  it("offers the shared job link only for temporary notices with a valid job ID", () => {
    const id = "greenhouse-acme-1";
    expect(directoryNotice("/job/" + id, true)).toContain('href="/?job=' + id + '"');
    expect(directoryNotice("/job/" + id, false)).not.toContain("/?job=");
    for (const path of ["/jobs/remote", "/job/", "/job/bad/id", "/job/one?access=full", "/job/" + "a".repeat(181)]) {
      const html = directoryNotice(path, true);
      expect(html).not.toMatch(/noindex|\?job=/);
      expect(html).toContain('href="' + path + '">Try again');
    }
  });
  it("escapes the canonical, social URL and retry link on an unavailable page", () => {
    const html = directoryNotice('/job/a"&<b>', true);
    const escaped = '/job/a&quot;&amp;&lt;b&gt;';
    expect(html).toContain('rel="canonical" href="https://www.ezjobs.company' + escaped + '"');
    expect(html).toContain('property="og:url" content="https://www.ezjobs.company' + escaped + '"');
    expect(html).toContain('href="' + escaped + '">Try again');
    expect(html).not.toContain('/?job=');
  });
  it("includes every preview and omits expired or hidden locations", () => {
    expect(d.roles.size).toBe(rows.length);
    expect(directory(rows, []).roles.size).toBe(0);
    expect(
      directory(
        rows.map((row) => ({ ...row, published_at: "2001-01-01" })),
        cities,
      ).roles.size,
    ).toBe(0);
    expect(sitemap(d)).toContain(
      "/job/" + rows.find((row) => !isOpenCompany(row.company_id))!.id + "<",
    );
  });
  it("escapes employer content, links to jobs and never marks a list as one posting", () => {
    const html = collection(d, "/jobs")!;
    expect(html).not.toContain("<script>alert");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain('href="/job/');
    expect(html).not.toContain("JobPosting");
    expect(html).toContain("120 employers");
    expect(collection(d, "/jobs/empty")).toBeNull();
  });
  it("points each Directory shortcut at an available collection group", () => {
    const mixed = directory(rows.map((r, i) => ({ ...r,
      cities: i % 2 ? ["berlin"] : ["munich"], team: i % 3 ? "Design" : "Engineering" })),
      [...cities, { ...cities[0], id: "munich", label: "Munich" }]);
    const html = collection(mixed, "/jobs")!;
    expect(html).toContain('href="#by-city"');
    expect(html).toContain('href="#by-team"');
    for (const [, id] of html.matchAll(/href="#(by-[^"]+)"/g)) {
      expect(html).toContain(`id="${id}" tabindex="-1"`);
    }
    expect(collection(mixed, "/jobs/page/2")).not.toContain("#by-team");
  });
  it("publishes useful previews without paid links, complete text or job markup", () => {
    const j = rows.find((a) => !isOpenRole(a.id, a.company_id))!;
    const r = {
      ...j,
      company: { id: j.company_id, name: j.name },
      status: "open",
      source_url: "https://example.org/apply",
      description:
        "Build the app. https://example.org/apply " +
        "Details ".repeat(120) +
        "PRIVATE END",
      location_label: "Berlin",
      fetched_at: now,
    } as unknown as CatalogueRole;
    const html = detail(d, j, r)!;
    expect(html).toContain("Build the app");
    expect(html).toContain("<div data-role-preview>");
    expect(html).toContain("Free preview. A pass opens the application link");
    expect(detail(d, j, {...r, description:""})).not.toContain("data-role-preview");
    expect(html).not.toMatch(/PRIVATE END|example.org|JobPosting/);
    expect(html).toContain("Unlock with a pass");
    expect(html).toContain("£3.99 a week for all roles. Renews until you cancel.");
    expect(html).toContain("employer application link and read the full description");
    expect(html).toContain('<a href="/map">Job Maps</a><a href="/?list=1">Job List</a>');
    expect(detail(d, j, { ...r, fetched_at: "2001-01-01" })).toBeNull();
    expect(
      sitemap(directory([{ ...j, substantive: false }], cities)),
    ).not.toContain("/job/");
  });
  it("does not mark remote or unknown dates as local postings or show closed jobs", () => {
    const j = rows.find((a) => isOpenRole(a.id, a.company_id))!;
    const r = {
      ...j,
      company: { id: j.company_id, name: j.name },
      source_url: "https://example.org/apply",
      description: "Role ".repeat(80),
      location_label: "Berlin",
      status: "open",
      fetched_at: now,
    } as unknown as CatalogueRole;
    expect(detail(d, j, r)).toContain("JobPosting");
    const repeat = { ...j, repeated_listing: true };
    const retained = detail(d, repeat, r)!;
    expect(retained).toContain('name="robots" content="noindex"');
    expect(retained).toContain("Apply on employer site");
    expect(retained).not.toContain("JobPosting");
    expect(sitemap(directory([repeat], cities))).not.toContain("/job/" + j.id);
    expect(detail(d, j, { ...r, workplace: "Remote" })).not.toContain(
      "JobPosting",
    );
    expect(detail(d, j, { ...r, posted_precision: "unknown" })).not.toContain(
      "JobPosting",
    );
    expect(detail(d, j, { ...r, status: "closed" })).toBeNull();
    expect(detail(d, j, { ...r, source_url: "javascript:void(0)" })).toBeNull();
  });
});

it("describes the same visible openings in HTML and structured results, including paginated positions", () => {
  const roles = rows.map((row, i) => ({ ...row, name: "Studio " + i, cities: ["berlin", "berlin"],
    posted_precision: i < 3 ? "unknown" : "exact" }));
  const d = directory(roles, cities);
  const first = collection(d, "/jobs")!;
  expect(first).toContain(roles.filter(r => isOpenRole(r.id, r.company_id)).length + " roles include a free application link");
  expect(first).toContain("117 with an employer posting date");
  expect(first).toContain("3 marked Spotted");
  expect(first).toContain("Studio 0 (1)");
  const second = collection(d, "/jobs/page/2")!;
  expect(second).not.toContain("Hiring now");
  const schema = JSON.parse(second.match(/<script type="application\/ld\+json">([^]*?)<\/script>/)![1]);
  expect(schema.breadcrumb.itemListElement).toHaveLength(2);
  expect(schema.mainEntity.numberOfItems).toBe(120);
  expect(schema.mainEntity.itemListElement).toHaveLength(60);
  expect(schema.mainEntity.itemListElement[0]).toMatchObject({
    position: 61, url: "https://www.ezjobs.company/job/role-60",
  });
  expect(second).not.toContain("JobPosting");
});

it("splits a skewed partition without losing or repeating URLs", () => {
  const subset = [];
  for (let i = 0; subset.length < 5001; i++) {
    const id = "skew-" + i;
    if (fnv1a("/job/" + id) >>> 28 === 0) subset.push({ ...rows[0], id });
  }
  const d = directory(subset, cities);
  expect(sitemap(d)).toContain("/jobs-sitemap-16.xml");
  const first = sitemap(d, 0);
  expect(first.match(/<url>/g)).toHaveLength(5000);
  const paths = [...(first + sitemap(d, 16)).matchAll(/<loc>https:\/\/www.ezjobs.company\/job\/([^<]+)<\/loc>/g)];
  expect(paths).toHaveLength(5001);
  expect(new Set(paths.map(p => p[1])).size).toBe(5001);
  expect(sitemap(d, 32)).toBe("");
});

it("partitions 50,000 roles with no missing or repeated URLs", () => {
  const d = directory(Array.from({length:50000},(_,i)=>({
    ...rows[i%rows.length], id:"role-"+i,
  })),cities);
  const root = sitemap(d);
  const ids = [...root.matchAll(/<loc>https:\/\/www\.ezjobs\.company\/jobs-sitemap-(\d+)\.xml<\/loc>/g)].map(m=>Number(m[1]));
  expect(ids).toHaveLength(16);
  const urls = ids.flatMap(id=>{
    const entries=[...sitemap(d,id).matchAll(/<loc>https:\/\/www.ezjobs.company([^<]+)<\/loc>/g)].map(m=>m[1]);
    expect(entries.length).toBeLessThanOrEqual(5000);
    return entries;
  });
  expect(urls.length).toBe(50000+d.pages.size);
  expect(new Set(urls)).toEqual(new Set([...d.pages.keys(), ...[...d.roles.keys()].map(id=>"/job/"+id)]));
});

it("dates pilot titles from the snapshot, counts distinct roles and skips thin markets", () => {
  const at = new Date("2026-12-31T23:59:59Z");
  const places = [...cities, {id:"london",country:"United Kingdom",country_code:"GB",label:"London"}];
  const roles = rows.map((row,i) => ({...row, published_at: at.toISOString(),
    cities: ["london"], team: i % 2 ? "Design" : "Engineering",
    salary_min: 45000, salary_max: 50000, currency: "GBP", posted_precision: "unknown"}));
  const path = "/jobs/united-kingdom/london/design";
  const d = directory([...roles, roles[1]], places, at);
  const html = collection(d,path)!;
  expect(html).toContain("<title>60 Design jobs in London | December 2026 | EzJobs</title>");
  expect(html).toContain("£45,000 to £50,000 a year");
  expect(html).toContain("Spotted 31 Dec 2026");
  expect(html).toContain("60 companies");
  expect(collection(d,"/jobs")).toContain('href="'+path+'"');
  const thin = roles.map((row,i)=>({...row,company_id:String(i%3===0)}));
  expect(collection(directory(thin, places, at),path)).not.toContain("| December 2026");
});

it("links deep results from the hub with ordinary pagination anchors", () => {
  const d = directory(Array.from({length:605}, (_,i)=>({...rows[i%120],id:"job-"+i})),cities);
  expect(collection(d,"/jobs")).toContain('href="/jobs/page/10"');
  expect(collection(d,"/jobs/page/10")).toContain('href="/jobs/page/11"');
  expect(collection(d,"/jobs")).toContain('href="/jobs/page/9"');
  expect(collection(d,"/jobs/page/12")).toBeNull();
  const longer = directory(Array.from({length:1200},(_,i)=>({...rows[i%120],id:"job-"+i})),cities);
  const block = collection(longer,"/jobs/page/10")!;
  expect(block).toContain('href="/jobs/page/19"');
  expect(block.match(/href="\/jobs\/page\/11"/g)).toHaveLength(1);
});

it("publishes distinct remote teams and hybrid cities with matching job list filters", () => {
  const list = rows.map((r, i) => ({...r, cities:["berlin","berlin"],
    team:i%2 ? "Engineering":"Design", workplace:i<60 ? "Remote":"Hybrid"}));
  const d = directory(list,cities);
  const remote = "/jobs/remote/engineering", hybrid = "/jobs/germany/berlin/hybrid";
  expect(d.pages.get(remote)?.jobs).toHaveLength(30);
  expect(d.pages.get(hybrid)?.jobs).toHaveLength(60);
  expect(collection(d,remote)).toContain('/?work=Remote&amp;department=Engineering');
  expect(collection(d,hybrid)).toContain('/?city=berlin&amp;work=Hybrid');
  expect(collection(d,"/jobs/germany/berlin/engineering")).toContain('/?city=berlin&amp;department=Engineering');
  expect(collection(d,"/jobs/team/design")).toContain('/?department=Design');
  for (const path of [remote,hybrid]) {
    expect(collection(d,"/jobs")).toContain('href="'+path+'"');
    expect(sitemap(d)).toContain(path+"</loc>");
    expect(collection(d,path)).not.toContain("JobPosting");
    expect(collection(directory(list.map(r=>({...r,substantive:false})),cities),path)).toBeNull();
    expect(collection(directory(list.map((r,i)=>({...r,company_id:String(i%4)})),cities),path)).toBeNull();
  }
  expect(collection(directory(list.map(r=>({...r,location_scope:"country"})),cities),hybrid)).toBeNull();
  expect(collection(directory(list.map(r=>({...r,team:"Design"})),cities),"/jobs/remote/design")).toBeNull();
});

it("keeps reviewed locations in country and worldwide results without city links or inferred addresses", () => {
  const regional = rows.map((row) => ({ ...row, cities: [], location_scope: "regional",
    listing_country: "DE", location_label: "Bavaria, Germany" }));
  const d = directory([...regional, { ...rows[0], id: "other", cities: ["paris"] }], [...cities,
    { id: "paris", country: "France", country_code: "FR", label: "Paris" }]);
  expect(d.roles.size).toBe(rows.length + 1);
  expect(d.pages.get("/jobs/germany")?.jobs.length).toBe(rows.length);
  expect(d.pages.has("/jobs/germany/berlin")).toBe(false);
  expect(directory(regional, []).roles.size).toBe(0);
  const job = regional[0];
  const html = detail(d, job, { ...job, company: { id: job.company_id, name: job.name },
    source_url: "https://example.org/job", fetched_at: now, status: "open",
    description: "Details ".repeat(120) } as unknown as CatalogueRole);
  expect(html).toContain("Bavaria, Germany");
  expect(html).toContain('href="/jobs/germany"');
  expect(html).toContain('href="/?employer=' + job.company_id + '&amp;industry=all"');
  expect(html).not.toContain('href="/jobs/germany/berlin"');
  expect(html).not.toContain("JobPosting");
  expect(html).not.toContain("?city=berlin");
});

it("publishes a country collection without any city in that country", () => {
  const nz = rows.slice(0, 8).map((row) => ({ ...row, cities: [], location_scope: "regional",
    listing_country: "NZ", location_label: "Wellington, New Zealand" }));
  const d = directory([...nz, rows[8]], [...cities,
    { id: "country:NZ", country_code: "NZ", label: "New Zealand", country: "New Zealand" }]);
  const html = collection(d, "/jobs/new-zealand");
  expect(html).toContain("8 jobs in New Zealand");
  expect(html).toContain("Wellington, New Zealand");
  expect(html).toContain("/?country=NZ");
  expect([...d.pages.keys()].filter((s) => s.startsWith("/jobs/new-zealand/") && !s.endsWith("/remote"))).toEqual([]);
});

it("allows only the requested extended preview while preserving the fresh directory", () => {
  const published_at = new Date(Date.now() - 30 * 86400000).toISOString();
  const candidates = rows.slice(0, 2).map(r => ({ ...r, published_at, substantive: true }));
  const j = candidates[0];
  const direct = directory(candidates, cities, new Date(), j.id);
  expect(directory(candidates, cities).roles.size).toBe(0);
  expect([...direct.roles.keys()]).toEqual([j.id]);
  const role = { ...j, fetched_at: now, status: "open", source_url: "https://example.org/apply",
    company: { id: j.company_id, name: j.name }, description: "Example description. ".repeat(40) } as unknown as CatalogueRole;
  const html = detail(direct, j, role);
  expect(html).toContain('content="noindex"');
  expect(html).not.toContain("JobPosting");
  expect(detail(direct, j, { ...role, posted_precision: "unknown" })).toBeNull();
  expect(detail(direct, j, { ...role, fetched_at: new Date(Date.now() - 37 * 3600000).toISOString() })).toBeNull();
});

it("answers location questions with dated, deduplicated facts and a matching map window", () => {
  const date = new Date("2026-12-21T00:15:00Z");
  const places = [...cities, { ...cities[0], id: "munich", label: "Munich" },
    { id: "london", label: "London", country: "United Kingdom", country_code: "GB" }];
  const roles = rows.slice(0, 15).map((row, i) => ({
    ...row, name: "Studio <" + i + ">", published_at: i < 3 ? date.toISOString() : "2026-12-12T00:00:00Z",
    posted_precision: i === 1 ? "unknown" : "exact",
    workplace: ["Hybrid", "Remote", "On-site", "Not stated"][i % 4],
    cities: i === 1 ? ["berlin","london"] : [i < 8 ? "berlin" : i < 12 ? "munich" : "london"],
  }));
  const d = directory([...roles, roles[0]], places, date);
  const html = collection(d, "/jobs/germany/berlin")!;
  expect(html).toContain("Which employers are hiring in Berlin?");
  expect(html).toContain("2 jobs have an employer posting date in the past 7 days");
  expect(html).toContain("21 Dec 2026 UTC");
  expect(html).toContain("Studio &lt;0&gt; (1)");
  for (const pattern of ["Hybrid","Remote","On-site","Not stated"]) expect(html).toContain("<b>2</b> " + pattern);
  expect(html).toContain('href="/map?focus=berlin&amp;posted=21&amp;industry=all"');
  expect(html).toContain('href="/jobs/germany"');
  expect(html).not.toContain('href="/jobs/united-kingdom/london"');
  const schema = JSON.parse(html.match(/<script type="application\/ld\+json">([^]*?)<\/script>/)![1]);
  expect(schema.breadcrumb.itemListElement).toHaveLength(3);
  expect(schema.mainEntity.itemListElement[0].name).toBe(roles[0].title + " at " + roles[0].name);
  const germany = collection(d, "/jobs/germany")!;
  expect(germany).toContain('href="/map?market=DE&amp;posted=21&amp;industry=all"');
  expect(germany).toContain('href="#compare-jobs"');
  expect(germany).toContain("Compare cities in Germany");
  expect(germany).toContain('jobs in Berlin</a></th><td>8</td><td>8</td><td>2</td><td>2</td>');
  expect(germany).not.toContain("jobs in London</a></th>");
  expect(collection(d, "/jobs/page/2")).toBeNull();
});

it.each([
  ["⚡ Your mission", "Your mission"],
  ["🦸‍♀️ How you will contribute:", "How you will contribute"],
  ["  • What you’ll be doing", "What you’ll be doing"],
  ["**Deine Aufgaben", "Deine Aufgaben"],
  ["Wat ga je doen?", "Wat ga je doen"],
])("prefers the work itself in a preview for %s", (heading, expected) => {
  const full = "Company introduction. ".repeat(60) + "\n" + heading +
    "\nContact example@example.org or https://example.org/apply. " + "Work details. ".repeat(90) + "PRIVATE END";
  const preview = previewText(full);
  expect(preview.startsWith(expected)).toBe(true);
  expect(preview).toContain("Work details");
  expect(preview).not.toMatch(/Company introduction|example.org|PRIVATE END/);
  expect(preview.length).toBeLessThanOrEqual(850);
  expect(preview.length).toBeLessThanOrEqual(Math.floor(full.length * 0.32));
  expect(previewText("Your mission: a short listing.")).toBe("");
});

it("keeps the ellipsis inside the excerpt limit even for unbroken text", () => {
  expect(previewText("x".repeat(3000))).toHaveLength(850);
});
