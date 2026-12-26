import { describe, expect, it } from "vitest";
import { build, type Feed } from "../../scripts/index/build.ts";
import { ENGLISH, VISA, type Light } from "../../server/jobLight.ts";
import { decode, FREE } from "../../shared/jobIndex/codec.ts";
import { JobIndex } from "../../shared/jobIndex/engine.ts";
import { EUROPE, WORLD } from "../../shared/jobIndex/reach.ts";
import { assistant, connectPage, MODERN, OLDER, search, tools } from "./assistant.ts";

const now = Date.parse("2026-12-22T09:00:00Z"), feeds = new Map<string, Feed>();
let id = 0;
const light = (title: string, label: string, country: string, more: Partial<Light> = {}): Light => ({ id: String(++id), title, label, country, url: `https://jobs.example.com/${id}`, posted: now / 1000 - (id % 40) * 3600, work: "", flags: 0, text: `What the ${title} does.`, ...more }) as Light;
for (let firm = 0; firm < 26; firm++) feeds.set(`lever:firm${firm}`, { names: [`Firm ${String.fromCharCode(65 + firm)}`], lights: [
  light(`Product Manager ${firm}`, "Berlin, Germany", "DE", { work: 1 }), light(`Software Engineer ${firm}`, "Austin, TX", "US", { pay: [120000 + firm * 1000, 160000 + firm * 1000, "USD"], ...(firm % 6 ? {} : { flags: ENGLISH | VISA }) }),
  ...["Account Executive", "Project Manager", "Marketing Manager"].map((title) => light(`${title} ${firm}`, "Denver, CO", "US", { pay: [90000, 110000, "USD"] })), light(`Recruiter ${firm}`, "Manchester, UK", "GB"),
  light(`Payments Backend Engineer ${firm}`, "Bengaluru, India", "IN"), light(`Finance Intern ${firm}${firm % 2 ? "" : " - Summer 2027"}`, "London, UK", "GB"), light(`Accountant ${firm}`, "London, UK", "GB"), light(`Data Analyst ${firm}`, "Dublin, Ireland", "IE"),
] });
feeds.set("lever:payments", { names: ["Bank of America"], lights: [light("Account Executive", "New York, NY", "US"), light("Risk Analyst", "New York, NY", "US"), light("Recruiter", "London, UK", "GB")] });
feeds.set("lever:label", { names: ["Labelworks"], lights: [light("Label Manager, Product Lifecycle", "Berlin, Germany", "DE", { work: 1, posted: now / 1000 - 60 })] });
const result = build({ feeds, catalogue: [], cities: [], registered: new Set(), now, tech: new Map(["bank-of-america", "labelworks", "firm-a"].map((firm) => [firm, false])) }), ix = new JobIndex(await decode(result.file));
const ask = (query: string, more: object = {}) => search(ix, { query, ...more });
const titles = (query: string, more: object = {}) => ask(query, more).results.map((r) => r.title);

/** One message, as an assistant sends it. */
const say = (body: unknown, headers: Record<string, string> = {}) => assistant(ix, typeof body === "string" ? body : JSON.stringify(body), new Headers(headers), async (row) => [`https://employer.example/${row}`, "A preview of the advert.", ""]);
const old = (method: string, params: object = {}) => say({ jsonrpc: "2.0", id: 7, method, params }) as Promise<any>;
const modern = (method: string, params: Record<string, unknown> = {}, headers: Record<string, string> = {}) => say({ jsonrpc: "2.0", id: "a", method, params: { ...params, _meta: { "io.modelcontextprotocol/protocolVersion": MODERN } } }, { "MCP-Protocol-Version": MODERN, "Mcp-Method": method, ...(method === "tools/call" ? { "Mcp-Name": String(params.name) } : {}), ...headers }) as Promise<any>;
const call = async (name: string, args: object) => (await old("tools/call", { name, arguments: args })).body.result;

describe("older adverts", () => {
  it("offers one that is still open when nothing newer is there, and says so", async () => {
    const made = build({ catalogue: [], cities: [], registered: new Set(), now, feeds: new Map<string, Feed>([["lever:stone", { names: ["Stone"], at: now, lights: [light("Geologist", "Perth, Australia", "AU", { posted: now / 1000 - 90 * 86400 }), light("Geologist", "Oslo, Norway", "NO"), light("Mining Engineer", "Perth, Australia", "AU")] }]]) }), own = new JobIndex(await decode(made.file));
    const find = (query: string, more: object = {}) => search(own, { query, ...more });
    expect(find("geologist in Perth, Australia")).toMatchObject({ total: 1, read_as: "geologist · Perth, Australia · last 180 days", note: expect.stringContaining("still open"), see_all_url: expect.stringContaining("posted=180") });
    expect(find("mining engineer in Perth, Australia")).toMatchObject({ total: 1, read_as: "mining engineer · Perth, Australia · last 45 days" });
    expect(find("geologist")).toMatchObject({ total: 1, read_as: "geologist · last 45 days" });
    expect(find("geologist", { posted_within_days: 120 }).total).toBe(2);
    expect(find("geologist posted in the last 100 days").total).toBe(2);
    expect(find("geologist in Perth, Australia", { posted_within_days: 30 }).results).toEqual([]);
  });
});

describe("reading a question", () => {
  it("keeps worldwide eligibility distinct from a remote workplace, including when an employer has no matches", async () => {
    const made = build({ catalogue: [], cities: [], registered: new Set(), now,
      feeds: new Map<string, Feed>([
        ["lever:sky", { names: ["Sky"], lights: [
          light("Account Manager Worldwide", "Remote, Global", "", { work: 1, open: WORLD }),
          light("Account Manager Europe", "Remote, EU", "DE", { work: 1, open: EUROPE }),
          light("Account Manager London", "London, UK", "GB", { work: 1 }),
        ] }],
        ["lever:local", { names: ["Localworks"], lights: [light("Account Manager UK", "London, UK", "GB", { work: 1 })] }],
      ]) });
    const own = new JobIndex(await decode(made.file));
    for (const query of ["jobs I can do from anywhere", "work from anywhere", "worldwide remote jobs", "remote work from any country"]) {
      const found = search(own, { query });
      expect(found.results.map(r => r.title), query).toEqual([expect.stringContaining("Worldwide")]);
      expect(found.read_as).toContain("worldwide");
      expect(found.see_all_url).toBeUndefined();
    }
    own.pages.set("/jobs/remote/worldwide", [1, 1, own.head.at]);
    expect(search(own, { query: "work from anywhere in the world" }).see_all_url).toBe("https://www.ezjobs.company/jobs/remote/worldwide");
    expect(search(own, { query: "work from anywhere at Localworks" }).results).toHaveLength(0);
    expect(search(own, { query: "work from anywhere in the UK" }).total).toBe(3);
    expect(search(own, { query: "remote jobs" }).total).toBe(4);
  });
  it("explains the limit of language evidence when someone needs an English-only role", () => {
    for (const args of [{ query: "English-only software engineer jobs" }, { query: "software engineer jobs in English" }, { query: "software engineer", english_speaking: true }]) {
      const result = search(ix, args);
      expect(result.total).toBe(5);
      expect(result.note).toContain("another language");
      expect(result.read_as).toContain("advert in English");
    }
    expect(ask("English teacher").read_as).toContain("english teacher");
  });
  it("keeps EU-only remote adverts out of searches from the UK", async () => {
    const made = build({ catalogue: [], cities: [], registered: new Set(), now,
      feeds: new Map<string, Feed>([["lever:places", { names: ["Places"], lights: [
        light("Account Manager EU", "Remote - EU", "DE", { work: 1, open: 2 }),
        light("Designer", "Berlin, Germany", "DE"),
        light("Account Manager UK", "London, UK", "GB", { work: 1 }),
      ] }]]) });
    const own = new JobIndex(await decode(made.file));
    expect(search(own, { query: "remote account manager", country: "GB" }).results.map(r => r.title)).toEqual([expect.stringContaining("Account Manager UK")]);
    expect(search(own, { query: "remote account manager", country: "DE" }).results.map(r => r.title)).toEqual([expect.stringContaining("Account Manager EU")]);
  });
  it("takes the place, the arrangement, the level and the offer out of plain words", () => {
    expect(ask("remote product manager jobs in Germany").read_as).toBe("product manager · remote · Germany · last 45 days");
    expect(ask("Which internships in London were posted this week?").read_as).toBe("all jobs · internship · London, United Kingdom · last 7 days");
    const visa = ask("software engineer jobs in the US with h1b visa sponsorship");
    expect(visa.read_as).toBe("software engineer · visa sponsorship offered · United States · last 45 days");
    expect(visa.total).toBe(5);
    expect(visa.results.every((r) => r.offers_visa_sponsorship)).toBe(true);
  });
  it("knows a city by its other names and tells a state from a city", () => {
    expect(ask("backend engineer in Bangalore").read_as).toContain("Bengaluru, India");
    expect(ask("software engineer, Austin, Texas").read_as).toContain("Austin, TX, United States");
    expect(ask("software engineer in Texas").total).toBe(26);
    expect(ask("software engineer", { country: "usa", city: "Austin" }).total).toBe(26);
  });
  it("finds an employer by name, also one named after a country, and says when it lists none", () => {
    expect(ask("jobs at Bank of America in New York").results.map((r) => r.employer)).toEqual(["Bank of America", "Bank of America"]);
    expect(ask("Bank of America").total).toBe(3);
    expect(ask("nurse at Bank of America")).toMatchObject({ total: 3, note: "Nothing at Bank of America fits all of this. These are its newest jobs." });
    expect(ask("jobs at Acme Rockets")).toMatchObject({ total: 0, note: 'EzJobs lists no employer called "acme rockets". No open job mentions "acme" or "rocket". Try another word for it.' });
    expect(ask("jobs at payments").note).toBe('EzJobs lists no employer called "payments". These jobs mention the name.');
  });
  it("puts the asked role before titles that only share its words", () => {
    expect(titles("Labelworks").at(0)).toMatch(/^Label Manager/);
    // It is the newest of all, and still not what was asked for.
    expect(ask("product manager").total).toBe(27);
    expect(titles("product manager", { limit: 25 }).some((t) => t.startsWith("Label Manager"))).toBe(false);
  });
  it("reads a field of work as every role in it, and puts the named intake first", () => {
    expect(ask("finance jobs in London", { limit: 25 }).total).toBe(52);
    const interns = titles("finance internships summer 2027", { limit: 24 });
    expect(interns.slice(0, 13).every((t) => t.includes("Summer 2027"))).toBe(true);
    expect(interns).toHaveLength(24);
  });
  it("widens a search that finds nothing and says what it left out", () => {
    expect(ask("accountant in Berlin")).toMatchObject({ total: 0, note: "No open job fits this. Try fewer words, a wider place or a longer period." });
    expect(ask("product manager in Munich").note).toBe('No open job mentions "munich". These are product manager jobs.');
    expect(ask("software engineer in New York")).toMatchObject({ total: 26, note: "Nothing in New York, NY, United States fits. These are in all of United States." });
    expect(ask("data analyst in Dublin paying over 90k").note).toBe("No open advert there states pay from 90,000. Many leave pay out. These fit everything else.");
    expect(ask("junior data analyst Dublin").note).toBe("No graduate job there fits. These do not state a level.");
    expect(ask("zookeeper").note).toBe('No open job mentions "zookeeper". Try another word for it.');
  });
  it("lets no employer fill the first answer and keeps to the limit", () => {
    const firms = ask("jobs in London", { limit: 10 }).results.map((r) => r.employer);
    expect(firms).toHaveLength(10);
    expect(Math.max(...firms.map((f) => firms.filter((g) => g === f).length))).toBe(2);
    expect(ask("jobs in London", { limit: 500 }).results).toHaveLength(25);
  });
  it("sends people to the public list when there is one, and to the same search when there is not", () => {
    expect(ask("jobs in London").see_all_url).toBe("https://www.ezjobs.company/jobs/united-kingdom/london");
    expect(ask("data analyst jobs in Dublin").see_all_url).toBe("https://www.ezjobs.company/?country=IE&city=dublin&q=data+analyst&industry=all");
    expect(ask("senior accountant in London this week").see_all_url).toBe("https://www.ezjobs.company/?senior=1&posted=7&country=GB&city=london&q=accountant&industry=all");
    for (const q of ["jobs in London", "internships in the UK", "graduate jobs", "remote jobs", "software engineer in the US", "summer 2027 internships", "software engineer in Texas"]) { const at = new URL(ask(q).see_all_url); if (at.pathname !== "/") expect(ix.pages.has(at.pathname), at.pathname).toBe(true); }
  });
  it("reads tech and startups as the view Job List opens on", () => {
    // 25 of the 26 firms are technology. At the other employers only a technology title counts.
    for (const q of ["account executive at a startup", "account executive roles at tech companies", "account executive in tech"]) expect(ask(q), q).toMatchObject({ total: 25, read_as: "account executive · tech and startups · last 45 days", see_all_url: "https://www.ezjobs.company/?q=account+executive" });
    expect(ask("account executive").total).toBe(27);
    expect(ask("account executive", { tech_only: true }).total).toBe(25);
    expect(ask("tech jobs in London")).toMatchObject({ total: 50, read_as: "all jobs · tech and startups · London, United Kingdom · last 45 days", see_all_url: "https://www.ezjobs.company/?country=GB&city=london" });
    expect(ask("software engineer at tech companies in the US").total).toBe(26);
    // A title or a field that only contains the word keeps it.
    for (const q of ["tech lead", "technology consultant", "information technology jobs", "climate tech jobs"]) expect(ask(q).read_as, q).not.toContain("startups");
  });
  it("explains a place it does not know instead of answering for the whole world", async () => {
    expect(await call("search", { query: "accountant", country: "Atlantis" })).toMatchObject({ isError: true, content: [{ text: 'EzJobs lists no jobs in "Atlantis". Use a country name in English or its two-letter code.' }] });
    expect(await call("search", { query: "accountant", city: "Nowhere" })).toMatchObject({ isError: true });
    expect(await call("search", {})).toMatchObject({ isError: true });
  });
});

describe("what an answer gives away", () => {
  it("carries the apply link of a free job only", async () => {
    const all = Array.from({ length: ix.head.roles }, (_, i) => i), free = all.find((i) => ix.c.flags[i] & FREE)!, locked = all.find((i) => !(ix.c.flags[i] & FREE))!;
    const [a, b] = await Promise.all([free, locked].map((i) => call("fetch", { id: ix.id(i) })));
    expect(a.structuredContent.metadata.apply_url).toBe(`https://employer.example/${free}`);
    expect(b.structuredContent.metadata).not.toHaveProperty("apply_url");
    expect(JSON.stringify(b)).not.toContain("employer.example");
    expect(b.structuredContent.text).toContain("comes with an EzJobs pass");
    expect(JSON.stringify(await call("search", { query: "jobs", limit: 25 }))).not.toMatch(/example\.com|employer\.example/);
    // The address of a job works as well as its id.
    expect((await call("fetch", { id: a.structuredContent.url })).structuredContent.id).toBe(ix.id(free));
    expect(await call("fetch", { id: "firm-a-x000000000000" })).toMatchObject({ isError: true });
  });
  it("gives pay only where a salary page stands behind it", async () => {
    const pay = (await call("salary", { role: "software engineer", country: "US" })).structuredContent;
    expect(pay.results[0]).toMatchObject({ place: "United States", currency: "USD", url: "https://www.ezjobs.company/jobs/salaries/united-states/software-engineer" });
    expect(ix.salaries.get("/jobs/salaries/united-states/software-engineer")![0]).toBe(pay.results[0].adverts);
    expect((await call("salary", { role: "accountant", country: "GB" })).structuredContent).toMatchObject({ results: [], note: "Too few open adverts state pay for this role there." });
    expect((await call("salary", { role: "software engineer", country: "Europe" })).structuredContent.results).toEqual([]);
    expect(await call("salary", { role: "zookeeper" })).toMatchObject({ isError: true });
  });
});

describe("the protocol", () => {
  it("answers the older handshake in the version the client asked for", async () => {
    const hello = await old("initialize", { protocolVersion: OLDER[1], capabilities: {}, clientInfo: { name: "test", version: "1" } });
    expect(hello).toMatchObject({ status: 200, body: { jsonrpc: "2.0", id: 7, result: { protocolVersion: OLDER[1], capabilities: { tools: {} }, serverInfo: { name: "ezjobs" } } } });
    expect((await old("initialize", { protocolVersion: "1999-01-01" })).body.result.protocolVersion).toBe(OLDER[0]);
    expect(await say({ jsonrpc: "2.0", method: "notifications/initialized" })).toEqual({ status: 202 });
    expect((await old("ping")).body.result).toEqual({});
    expect((await old("tools/list")).body.result).toEqual({ tools });
    expect((await old("resources/list"))).toMatchObject({ status: 200, body: { error: { code: -32601 } } });
  });
  it("answers the current version without a handshake and checks its headers", async () => {
    expect((await modern("server/discover")).body.result).toMatchObject({ resultType: "complete", supportedVersions: [MODERN, ...OLDER], capabilities: { tools: {} }, cacheScope: "public" });
    expect((await modern("tools/list")).body.result).toMatchObject({ resultType: "complete", ttlMs: 3600_000 });
    expect((await modern("tools/call", { name: "search", arguments: { query: "accountant" } })).body.result).toMatchObject({ resultType: "complete", isError: false });
    expect((await modern("tools/call", { name: "search", arguments: { query: "accountant" } }, { "Mcp-Name": "=?base64?c2VhcmNo?=" })).status).toBe(200);
    for (const wrong of [{ "Mcp-Method": "tools/list" }, { "Mcp-Name": "fetch" }, { "MCP-Protocol-Version": OLDER[0] }]) expect(await modern("tools/call", { name: "search", arguments: { query: "a" } }, wrong as any)).toMatchObject({ status: 400, body: { id: "a", error: { code: -32020 } } });
    expect(await modern("prompts/list")).toMatchObject({ status: 404, body: { error: { code: -32601 } } });
    expect(await say({ jsonrpc: "2.0", id: 1, method: "tools/list" }, { "MCP-Protocol-Version": "2031-01-01" })).toMatchObject({ status: 400, body: { error: { code: -32022, data: { requested: "2031-01-01" } } } });
  });
  it("refuses what is not one well-formed message", async () => {
    expect(await say("{")).toMatchObject({ status: 400, body: { id: null, error: { code: -32700 } } });
    for (const bad of [[], [{ jsonrpc: "2.0", id: 1, method: "ping" }], { id: 1, method: "ping" }, { jsonrpc: "2.0", id: 1 }, { jsonrpc: "2.0", id: {}, method: "ping" }, "null"]) expect(await say(bad)).toMatchObject({ status: 400, body: { error: { code: -32600 } } });
    expect(await old("tools/call", { name: "delete", arguments: {} })).toMatchObject({ body: { error: { code: -32602 } } });
    expect(await old("tools/call", { name: "search", arguments: [] })).toMatchObject({ body: { error: { code: -32602 } } });
  });
  it("returns what each tool says it returns, and marks every tool as read-only", async () => {
    const args: Record<string, object> = { search: { query: "accountant in London" }, fetch: { id: ix.id(0) }, salary: { role: "software engineer" } };
    for (const tool of tools) {
      expect(tool.annotations).toMatchObject({ readOnlyHint: true, destructiveHint: false });
      const out = await call(tool.name, args[tool.name]), { required, properties } = tool.outputSchema as { required: string[]; properties: object };
      expect(JSON.parse(out.content[0].text)).toEqual(out.structuredContent);
      for (const key of required) expect(out.structuredContent, `${tool.name} ${key}`).toHaveProperty(key);
      for (const key of Object.keys(out.structuredContent)) expect(properties, `${tool.name} ${key}`).toHaveProperty(key);
    }
  });
  it("shows people how to connect at the same address", () => {
    const html = connectPage(ix);
    expect(html).toContain('<link rel="canonical" href="https://www.ezjobs.company/mcp"');
    expect(html).toContain("claude mcp add --transport http ezjobs https://www.ezjobs.company/mcp");
    expect(html).not.toMatch(/noindex|undefined|—/);
  });
});
