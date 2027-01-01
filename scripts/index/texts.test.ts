import { describe, expect, it } from "vitest";
import { hasJobData, jobsForGoogle } from "../../cloudflare/jobIndex/announce.ts";
import { addresses, rolePage } from "../../cloudflare/jobIndex/render.ts";
import { PART, SOUGHT, type Light } from "../../server/jobLight.ts";
import { LISTED, type RecordRow } from "../../shared/jobIndex/codec.ts";
import { JobIndex } from "../../shared/jobIndex/engine.ts";
import { decode } from "../../shared/jobIndex/codec.ts";
import { isOpenRole } from "../../src/lib/accessRules.ts";
import { gunzipSync } from "node:zlib";
import { build, type CatalogueRow, type Feed } from "./build.ts";
import { coveredBy, fingerprint, readTexts, roleText, statedPlaces, wanted, type Row, type Texts } from "./texts.ts";

const now = Date.parse("2026-12-22T09:00:00Z"), board = "greenhouse:Acme", advert = "About the role. You will build data tools with our team in Leeds and you will own them. ".repeat(14) + "https://acme.example/apply THE LAST LINE";
const id = (n: number) => `greenhouse-acme-${fingerprint(board, String(n))}`;
const row = (n: number, more: Partial<Record<number, unknown>> = {}) => Object.assign([id(n), "Data Analyst " + n, "acme", "Acme", "Engineering", "Hybrid", new Date(now - n * 3600000).toISOString(), "exact", "city", null, null, null, true, ["leeds"], "GB", "Leeds, UK"] as CatalogueRow, more);
// Every listed role at an employer shares its access, so half of these belong to a locked one.
const shut = ["birch", "cedar", "maple", "alder", "hazel", "rowan"].find((c) => !isOpenRole(id(1), c))!;
const rows = Array.from({ length: 60 }, (_, n) => row(n + 1, n % 2 ? { 2: shut, 3: "Shut" } : {})), free = rows.filter((r) => isOpenRole(r[0], r[2])), locked = rows.filter((r) => !isOpenRole(r[0], r[2]));
const answer = (r: CatalogueRow): Row => [r[0], "https://careers.acme.example/" + r[0], "R-" + r[1].split(" ").at(-1), "Leeds, UK", "https://www.acme.example", advert];

describe("a role's text", () => {
  it("keeps the whole advert of a free role and only a preview of a locked one", () => {
    expect(free.length).toBeGreaterThan(0);
    const whole = roleText(answer(free[0]), free[0], now)!, part = roleText(answer(locked[0]), locked[0], now)!;
    expect(whole).toMatchObject({ url: "https://careers.acme.example/" + free[0][0], stated: { places: [["Leeds", "", "GB"]] } });
    expect(whole.text).toContain("THE LAST LINE");
    expect(part.text.length).toBeLessThan(advert.length / 3);
    expect(JSON.stringify(part)).not.toMatch(/careers\.acme|THE LAST LINE|R-\d/);
  });
  it("reads a role again once it becomes free, before locked ones, and drops a preview it cannot replace", async () => {
    const preview: Texts = { [free[0][0]]: { at: now / 1000 - 60, text: "Old preview", flags: 0 } };
    const due = wanted(preview, rows, new Set(), now).map((r) => r[0]);
    expect(due.indexOf(free[0][0])).toBe(free.length - 1);
    const built = build({ feeds: new Map(), catalogue: rows, cities: [{ id: "leeds", label: "Leeds", country: "United Kingdom", country_code: "GB" }], registered: new Set([board]), texts: preview, now }), ix = new JobIndex(await decode(built.file));
    expect(ix.listed(ix.findLive(free[0][0])!).free).toBe(false);
    expect(ix.listed(ix.findLive(free[1][0])!).free).toBe(true);
    const out = await readTexts(preview, rows, new Set(), async (ids) => ids.map((i) => Object.assign(answer(rows.find((r) => r[0] === i)!), i === free[0][0] ? { 5: "a ".repeat(15000) } : {})), { pause: 0, now });
    expect(out.texts[free[0][0]]).toBeUndefined();
  });
  it("leaves a cut advert to the site", () => expect(roleText(Object.assign(answer(free[0]), { 5: "a ".repeat(15000) }), free[0], now)).toBeNull());
});

it.each([
  ["Leeds, UK", "GB", "Hybrid", { places: [["Leeds", "", "GB"]] }],
  ["Milano, Italy; Verona, Italy", "IT", "Hybrid", { places: [["Milan", "", "IT"], ["Verona", "", "IT"]] }],
  ["Tampa, Florida, United States", "US", "Not stated", { places: [["Tampa", "FL", "US"]] }],
  ["BETTON, fr", "FR", "Not stated", { places: [["Betton", "", "FR"]] }],
  ["South East, gb", "GB", "Not stated", { places: [["", "", "GB"]] }],
  ["Netherlands - Remote", "NL", "Remote", { places: [], remote: ["Netherlands"] }],
  ["Sydney, Australia", null, "Not stated", { places: [["Sydney", "", "AU"]] }],
  ["Pune, Maharashtra, India", null, "Hybrid", { places: [["Pune", "Maharashtra", "IN"]] }],
  ["Sydney, Australia / Melbourne, Australia", null, "Not stated", { places: [["Sydney", "", "AU"], ["Melbourne", "", "AU"]] }],
  ["Leeds, UK; Toronto, Canada", null, "Hybrid", { places: [["Leeds", "", "GB"], ["Toronto", "", "CA"]] }],
  ["India", null, "Not stated", { places: [["", "", "IN"]] }],
  ["Tokyo, jp", null, "Not stated", { places: [["Tokyo", "", "JP"]] }],
  ["Singapore, Singapore", null, "Not stated", { places: [["", "", "SG"]] }],
  ["Springfield, in", null, "Not stated", { places: [] }],
  // A town without a country could be in several, and so could a region.
  ["Hyderabad", null, "Not stated", { places: [] }],
  ["Remote, India", null, "Hybrid", { places: [] }],
  ["Pune, India; Anywhere", null, "Hybrid", { places: [] }],
  ["Sydney, Australia", null, "Remote", { places: [] }],
  // An office, an unknown country and a hybrid role are not open to a whole country.
  ["Warsaw, pl", "PL", "Remote", { places: [] }],
  ["Canada; Atlantis; Germany", "DE", "Remote", { places: [] }],
  ["Germany (Remote or hybrid)", "DE", "Remote", { places: [] }],
])("reads the places in %s", (label, country, work, expected) => expect(statedPlaces(label, country, work, "")).toEqual(expected));

describe("reading", () => {
  it("asks for free roles first and skips previews the daily read already brought", () => {
    const feeds = new Map<string, Feed>([["greenhouse:acme", { names: ["Acme"], lights: [{ id: "1", title: "x", label: "", url: "", posted: 0, text: "a", long: "a", flags: 0, body: "" }] }]]);
    const covered = coveredBy(feeds, new Set([board]), rows);
    expect([...covered]).toEqual([id(1)]);
    const due = wanted({}, rows, covered, now).map((r) => r[0]);
    expect(due.slice(0, free.length).sort()).toEqual(free.map((r) => r[0]).sort());
    expect(due.includes(id(1))).toBe(isOpenRole(id(1), "acme"));
    const kept: Texts = Object.fromEntries(rows.map((r) => [r[0], { at: now / 1000 - 8 * 86400, text: "x", flags: 0 }]));
    expect(wanted(kept, rows, new Set(), now).length).toBe(free.length);
  });
  it("stops at the first refusal, keeps what it has and forgets closed roles", async () => {
    let asked = 0;
    const out = await readTexts({ gone: { at: 0, text: "x", flags: 0 } }, rows, new Set(), async (ids) => { if (asked++) throw Error("Index service error 503"); return ids.map((i) => answer(rows.find((r) => r[0] === i)!)); }, { size: 10, pause: 0, now });
    expect(asked).toBe(2);
    expect(out).toMatchObject({ read: 10, left: 50, stopped: "Index service error 503" });
    expect(Object.keys(out.texts)).not.toContain("gone");
  });
  it("reads an advert the database lacks from the employer's feed, lists its page and stops when asked to rest", async () => {
    const bare = rows.slice(0, 12).map((r) => Object.assign([...r] as CatalogueRow, { 12: false })), ask = async (ids: string[]) => ids.map((i) => Object.assign(answer(rows.find((r) => r[0] === i)!), { 1: "https://jobs.smartrecruiters.com/Acme/1", 5: "" }));
    let asked = 0;
    const out = await readTexts({}, bare, new Set(), ask, { pause: 0, now, fill: async () => (asked++ < 4 ? advert : null) });
    expect(asked).toBe(8);
    expect(out).toMatchObject({ read: 4, filled: 4, left: 8, stopped: "employer feed asked for a rest" });
    const built = build({ feeds: new Map(), catalogue: bare, cities: [{ id: "leeds", label: "Leeds", country: "United Kingdom", country_code: "GB" }], registered: new Set([board]), texts: out.texts, now }), ix = new JobIndex(await decode(built.file));
    for (const r of bare) expect(!!(ix.c.flags[ix.findLive(r[0])!] & LISTED)).toBe(!!out.texts[r[0]]);
  });
  it("stops after a slow answer", async () => expect(await readTexts({}, rows, new Set(), async () => { await new Promise((r) => setTimeout(r, 30)); return []; }, { size: 10, pause: 0, slow: 10, now })).toMatchObject({ read: 0, stopped: "slow answer" }));
});

it("lists a locked preview supplied by a confirmed exact feed match without exposing the application", async () => {
  const role = row(2, { 2: shut, 3: "Acme", 12: false });
  const long = "About the role. You will build data tools for our team in Leeds, design reports with managers and explain the results to customers. " +
    "You will pair with engineers to improve the quality of incoming records and coach colleagues on how to check their own figures. " +
    "We work together in the office twice a week and share responsibility for training new analysts.";
  const light: Light = { id: "2", title: role[1], label: "Leeds, UK", country: "GB", url: "https://careers.acme.example/apply/2",
    posted: Date.parse(role[6]) / 1000, text: long.slice(0, 120), long, flags: SOUGHT, body: "0123456789ab" };
  async function publish(change: Partial<Light> = {}, at: number | null = now, item = role, lights = [{ ...light, ...change }]) {
    const feed: Feed = { names: ["Acme"], lights, at: at ?? undefined };
    const built = build({ feeds: new Map([[board.toLowerCase(), feed]]), catalogue: [item],
      cities: [{ id: "leeds", label: "Leeds", country: "United Kingdom", country_code: "GB" }], registered: new Set([board]), now });
    return { built, ix: new JobIndex(await decode(built.file)) };
  }
  const { built, ix } = await publish();
  const records = [...built.packs.values()].flatMap(pack => Object.values(JSON.parse(gunzipSync(pack).toString()))) as RecordRow[];
  expect(records).toEqual([["", long, ""]]);
  expect(addresses(ix).previews.map(([path]) => path)).toEqual(["/job/" + role[0]]);
  const page = rolePage(ix, ix.findLive(role[0])!, records[0]);
  expect(page).toContain("Job preview");
  expect(page).not.toMatch(/noindex|careers\.acme|JobPosting/);
  expect(jobsForGoogle(ix)).toEqual([]);

  for (const change of [{ id: "other" }, { title: "Data Analyst" }, { posted: light.posted + 1 }, { day: 1 as const },
    { flags: PART }, { long: "About us" }, { long: undefined }, { url: "https://careers.acme.example/" }]) {
    expect(addresses((await publish(change)).ix).previews, JSON.stringify(change)).toEqual([]);
  }
  for (const at of [null, now - 37 * 3600000, now + 1, light.posted * 1000 - 1]) {
    expect(addresses((await publish({}, at)).ix).previews, String(at)).toEqual([]);
  }
  expect(addresses((await publish({}, now, row(2, { 2: shut, 7: "day", 12: false }))).ix).previews).toEqual([]);
  const other = { ...light, id: "different", long: "Another advert in the same town" };
  for (const lights of [[other, light], [light, other]]) {
    const result = await publish({}, now, role, lights);
    expect(addresses(result.ix).previews).toEqual(addresses(ix).previews);
    expect([...result.built.packs.values()].map(pack => gunzipSync(pack).toString()).join("")).not.toContain(other.long);
  }
  const open = row(2, { 12: false });
  expect(isOpenRole(open[0], open[2])).toBe(true);
  expect(addresses((await publish({}, now, open)).ix).whole).toEqual([]);
});

it("writes a free live role in full with Google's job data, and a locked one without its address", async () => {
  const { texts } = await readTexts({}, rows, new Set(), async (ids) => ids.map((i) => answer(rows.find((r) => r[0] === i)!)), { pause: 0, now });
  const built = build({ feeds: new Map(), catalogue: rows, cities: [{ id: "leeds", label: "Leeds", country: "United Kingdom", country_code: "GB" }], registered: new Set([board]), texts, now }), ix = new JobIndex(await decode(built.file));
  const records = Object.assign({}, ...[...built.packs.values()].map((z) => JSON.parse(gunzipSync(z).toString()))) as Record<string, RecordRow>;
  expect(Object.keys(records)).toHaveLength(rows.length);
  const record = (id: string) => { const i = ix.findLive(id)!; return records[ix.c.idHigh[i].toString(16).padStart(4, "0") + ix.c.idLow[i].toString(16).padStart(8, "0")]; };
  const page = (r: CatalogueRow) => rolePage(ix, ix.findLive(r[0])!, record(r[0]));
  const whole = page(free[0]), part = page(locked[0]);
  const data = JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(whole)![1]);
  expect(data[0]).toMatchObject({ "@type": "JobPosting", hiringOrganization: { name: "Acme", sameAs: "https://www.acme.example" }, jobLocation: { address: { addressLocality: "Leeds" } } });
  expect(data[0].description).toContain("THE LAST LINE");
  expect(data[1]["@type"]).toBe("BreadcrumbList");
  expect(whole).toContain("Apply on employer site");
  expect(whole).not.toContain("Renews until you cancel");
  expect(part).toContain("£3.99 a week for all roles. Renews until you cancel.");
  expect(part).toContain("employer application link and read the full description");
  expect(whole).toMatch(/<title>Data Analyst \d+ at Acme, Leeds \| EzJobs<\/title>/);
  expect(whole).toContain("Is Acme hiring for other roles?");
  expect(part).not.toMatch(/JobPosting|careers\.acme|THE LAST LINE|R-\d/);
  expect(part).not.toContain('content="noindex"');
  // Google is told about the free roles alone, and only where the page carries its job data.
  const told = jobsForGoogle(ix).map((path) => path.slice(5));
  expect(told.sort()).toEqual(free.map((r) => r[0]).sort());
  for (const r of rows) if (told.includes(r[0])) expect(hasJobData(record(r[0]))).toBe(page(r).includes('"@type":"JobPosting"'));
  expect(hasJobData(record(free[0][0]))).toBe(true);
  expect(hasJobData(["https://acme.example", advert, "", { places: [] }] as unknown as RecordRow)).toBe(false);
  expect(hasJobData(undefined)).toBe(false);
});
