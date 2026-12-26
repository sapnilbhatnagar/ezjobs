import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { build, type Feed } from "../../scripts/index/build.ts";
import { ENGLISH, PAYS, SOUGHT, VISA, type Light } from "../../server/jobLight.ts";
import { JobIndex } from "../../shared/jobIndex/engine.ts";
import { decode, READ, TECH } from "../../shared/jobIndex/codec.ts";
import { addresses, render, sitemap } from "./render.ts";
import { statistics, statisticsPaths, tally } from "./statistics.ts";

const now = Date.parse("2026-12-22T09:00:00Z");
// Ten European countries with enough adverts to compare, a third of them in English and a tenth with visa support.
const towns: [string, string][] = [["Berlin", "DE"], ["Amsterdam", "NL"], ["Paris", "FR"], ["Madrid", "ES"], ["Milan", "IT"], ["Stockholm", "SE"], ["Copenhagen", "DK"], ["Oslo", "NO"], ["Vienna", "AT"], ["Warsaw", "PL"], ["London", "GB"]];
const feeds = new Map<string, Feed>(), titles = ["Data Analyst", "Backend Engineer", "Product Manager", "Marketing Intern", "UX Designer"];
towns.forEach(([town, country], c) => {
  for (let firm = 0; firm < 4; firm++) feeds.set(`greenhouse:${country.toLowerCase()}${firm}`, {
    names: [`${town} Firm ${firm}`],
    lights: Array.from({ length: 90 }, (_, n): Light => ({ id: `${c}-${firm}-${n}`, title: `${titles[n % 5]} ${firm}${n}`, label: `${town}`, country, url: `https://${country.toLowerCase()}${firm}.example.com/${n}`, posted: now / 1000 - n * 900, work: ((n % 3) + 1) as 1 | 2 | 3, text: `Role ${n} at firm ${firm} in ${town}.`, flags: (n % 3 ? 0 : ENGLISH) | (n % 10 ? 0 : VISA) | SOUGHT | (n % 2 ? PAYS : 0), body: `${c}-${firm}-${n}` })),
  });
});
const result = build({ feeds, catalogue: [], cities: [], registered: new Set(), now }), ix = new JobIndex(await decode(result.file));

describe("figures about the market", () => {
  it("counts every role once in the whole, and once in each country", () => {
    const t = tally(ix);
    expect(t.all.n).toBe(ix.head.roles);
    expect(ix.head.roles).toBeGreaterThan(3000);
    expect(t.lands.reduce((s, c) => s + c.n, 0)).toBe(ix.head.roles);
    expect(t.all.read).toBe(ix.head.roles);
    expect(t.all.priced).toBe(ix.head.roles);
  });
  it("offers a page only where enough adverts stand behind it", () => {
    const paths = statisticsPaths(ix);
    expect(paths).toContain("/jobs/statistics/english-speaking-jobs");
    // Fewer than 20,000 adverts were read, too few for a claim about visas or pay everywhere.
    expect(paths).not.toContain("/jobs/statistics/visa-sponsorship");
    expect(paths).not.toContain("/jobs/statistics/pay-transparency");
    for (const p of ["/jobs/statistics/visa-sponsorship", "/jobs/statistics/nothing", "/jobs/statistics/english-speaking-jobs/xls", "/jobs/statistics/english-speaking-jobs/csv/more", "/jobs/statistics/constructor"]) expect(statistics(ix, p), p).toBeNull();
    for (const p of paths) expect(sitemap(ix, 0)).toContain(`<loc>https://www.ezjobs.company${p}</loc>`);
  });
  it("answers in the first sentence with numbers the table repeats, and says how they were counted", () => {
    for (const path of statisticsPaths(ix)) {
      const html = render(ix, path)!;
      expect(html, path).toBe(statistics(ix, path));
      expect(html.match(/<h1>/g)).toHaveLength(1);
      expect(html).not.toMatch(/undefined|NaN|\bnull\b|—|→|✓/);
      expect(html).toContain(`<link rel="canonical" href="https://www.ezjobs.company${path}">`);
      expect(html).not.toContain("noindex");
    }
    const html = statistics(ix, "/jobs/statistics/english-speaking-jobs")!, data = JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)![1]);
    // English is usual in the UK, so it is not a finding there.
    expect(html).not.toContain(">United Kingdom<");
    expect(html).toContain("How this is counted");
    expect(html).toContain("Please link to this page as the source");
    expect(data[0]).toMatchObject({ "@type": "Dataset", isAccessibleForFree: true, distribution: [{ contentUrl: "https://www.ezjobs.company/jobs/statistics/english-speaking-jobs/csv" }] });
    expect(data[0].description.length).toBeGreaterThan(50);
  });
  it("counts technology jobs as the lists do", () => {
    const html = statistics(ix, "/jobs/statistics/tech-jobs")!, marked = Array.from({ length: ix.head.roles }, (_, i) => i).filter((i) => ix.c.flags[i] & TECH).length;
    expect(html).toContain(`Of the ${marked.toLocaleString("en-GB")} open tech jobs EzJobs counts, `);
    const berlin = ix.recent({ tech: true, places: new Set([ix.byPlace.get("germany/berlin")!]) }).length;
    expect(html.replaceAll("</a>", "")).toContain(`Berlin, Germany</th><td>${berlin.toLocaleString("en-GB")}</td>`);
    expect(html).toContain(">Data analyst<");
  });
  it("distinguishes language detected in a preview from a full read, down to a role list", async () => {
    const sample = new JobIndex(await decode(result.file));
    const germany = sample.byCountry.get("germany")!;
    const [partial] = sample.recent({ country: germany, english: true });
    sample.c.flags[partial] &= ~READ;
    const html = render(sample, "/jobs/germany/english-speaking")!;
    expect(html).toContain("119 full descriptions and identified English from the opening lines of 1 other advert");
    expect(html).toContain('href="/jobs/statistics/english-speaking-jobs"');
    const chart = statistics(sample, "/jobs/statistics/english-speaking-jobs")!;
    expect(chart).toContain("Only full descriptions count here");
    expect(chart).toContain('href="/guides/english-speaking-jobs-europe"');
    expect(tally(sample).lands[germany]).toMatchObject({ n: 360, read: 359, english: 119 });
    for (const path of ["/jobs/germany/english-speaking", "/jobs/europe/english-speaking/role/data-analyst", "/jobs/germany/english-speaking/tech"]) {
      const page = render(sample, path)!;
      expect(page, path).toContain("jobs advertised in English");
      expect(page).toMatch(/<meta name="description" content="[^"]*Other languages may be required\./);
      expect(page).toContain("The employer may require another language");
      expect(page).toContain('href="/guides/english-speaking-jobs-europe"');
      expect(page).toContain("Do these jobs require only English?");
      expect(page).not.toContain("Can I work in Germany with only English?");
    }
    expect(render(sample, "/jobs/germany/english-speaking/tech")).toContain("Tech jobs here");
    expect(render(sample, "/jobs/germany/english-speaking/page/2")).not.toContain("Do these jobs require only English?");
    expect(render(sample, "/jobs/germany/visa-sponsorship/role/data-analyst")).toContain("Terms differ by role");
    expect(render(sample, "/jobs/remote/tech")).toContain("residency or time zone requirements");
  });
  it("advances only revised language pages and preserves later listing dates", async () => {
    const sample = new JobIndex(await decode(result.file));
    const old = Date.UTC(2026, 11, 24) / 1000, revision = Date.UTC(2026, 11, 26) / 1000, newer = revision + 86400;
    const changed = ["/jobs/germany/english-speaking", "/jobs/europe/english-speaking/role/data-analyst", "/jobs/germany/berlin/english-speaking/tech"];
    const untouched = ["/jobs/germany", "/jobs/company/english-speaking", "/jobs/germany/role/english-speaking"];
    for (const path of [...changed, ...untouched]) sample.pages.set(path, [100, 20, old]);
    sample.pages.set("/jobs/spain/english-speaking", [100, 20, newer]);
    const dates = new Map(addresses(sample).lists);
    for (const path of changed) expect(dates.get(path), path).toBe(revision);
    for (const path of untouched) expect(dates.get(path), path).toBe(old);
    expect(dates.get("/jobs/spain/english-speaking")).toBe(newer);
  });
  it("keeps a first sighting out of the seven-day posting count", async () => {
    const sample = new JobIndex(await decode(result.file));
    const [role] = sample.recent({ tech: true });
    sample.c.flags[role] = (sample.c.flags[role] & ~3) | 2;
    const tech = tally(sample).all.tech;
    expect(tech[3]).toBe(tech[0] - 1);
    expect(render(sample, "/jobs/tech")).toContain("posted or first spotted in the last 21 days");
  });
  it("counts startups, their jobs and the round each names", async () => {
    const said = ["We raised a $12M Series A led by a well known fund.", "Orbit is a fast-growing AI startup."], some = new Map<string, Feed>(), kinds = ["Software Engineer", "Account Executive", "Product Designer"];
    towns.slice(0, 6).forEach(([town, country], c) => { for (let firm = 0; firm < 9; firm++) some.set(`lever:${country.toLowerCase()}${firm}`, { names: [`${town} Firm ${firm}`], lights: Array.from({ length: 15 }, (_, n) => ({ id: `${c}-${firm}-${n}`, title: `${kinds[n % 3]} ${n}`, label: `${town}`, country, url: `https://x.example.com/${c}/${firm}/${n}`, posted: now / 1000 - n * 900, work: (n % 3) + 1, flags: 0, body: `${c}-${firm}-${n}`, text: `${firm < 8 ? said[firm % 2] : "We build bridges."} Role ${n} at ${town} ${firm}.` }) as Light) }); });
    const made = new JobIndex(await decode(build({ feeds: some, catalogue: [], cities: [], registered: new Set(), now, startups: new Map() }).file)), html = statistics(made, "/jobs/statistics/startup-jobs")!, cells = html.replace(/<a [^>]*>|<\/a>/g, "");
    expect(html).toContain("48 startups have 720 open jobs on EzJobs as of 22 December 2026.");
    expect(cells).toContain('Berlin, Germany</th><td>120</td><td>8</td><td>120</td><td>40</td>');
    expect(cells).toContain('Series A</th><td>24</td><td>360</td><td>15.0</td>');
    expect(cells).toContain('No round named</th><td>24</td><td>360</td><td>15.0</td>');
    expect(html).toContain('href="/jobs/startups/series-a"');
    expect(render(made, "/jobs/startups")).toContain("Compare startup jobs by country, city and round");
    expect(statistics(ix, "/jobs/statistics/startup-jobs")).toBeNull();
  });
  it("gives the same rows as a file", () => {
    const sheet = statistics(ix, "/jobs/statistics/english-speaking-jobs/csv")!, lines = sheet.trim().split("\n");
    expect(lines[1]).toBe("Country,Adverts read,In English,Share");
    expect(lines.filter((l) => /^(Germany|France|Poland),/.test(l))).toHaveLength(3);
    expect(sheet).not.toMatch(/<|undefined|NaN/);
  });
  it("stores nothing a role record would not", () => expect([...result.packs.values()].every((z) => gunzipSync(z).length > 2)).toBe(true));
});
