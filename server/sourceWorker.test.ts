import { describe, it, expect, vi } from "vitest";
import {
  boardPlaces,
  fingerprintFor,
  locationVersion,
  heldVersion,
  versionTag,
  inGreaterLondon,
  matchesLocation,
  normaliseSource,
  ukWideRole,
  countryWideRole,
  type Source,
} from "./sourceWorker";
import { mergeWorkableLocations, type SourcedJob } from "./atsAdapters";
const source: Source = {
  id: "ashby:example",
  provider: "ashby",
  slug: "example",
  company_id: "example-com",
  company_name: "Example",
  website: "https://example.com",
  lease: "test",
  locations: [
    {
      office_id: "london-example-com",
      city_id: "london",
      name: "London",
      country: "United Kingdom",
      country_code: "GB",
    },
  ],
};
const role = (patch: Partial<SourcedJob> = {}): SourcedJob => ({
  externalId: "ashby:123",
  title: "Senior Engineer",
  location: "Amsterdam; London",
  workplace: "Hybrid",
  remote: false,
  salaryText: null,
  salaryMin: null,
  salaryMax: null,
  url: "https://jobs.ashbyhq.com/example/123",
  jdText: "Build reliable things",
  postedAt: "2026-10-18T00:00:00Z",
  ...patch,
});
describe("shared employer collection", () => {
  it("distinguishes New London and foreign cities while retaining UK districts and on-site roles", () => {
    for (const location of [
      "New London, CT",
      "London, Ontario, Canada",
      "London, ON",
      "London, Ohio",
      "East London, South Africa",
    ])
      expect(matchesLocation(location, source.locations[0])).toBe(false);
    for (const location of [
      "East London",
      "North East London, gb",
      "London on-site",
      "London, UK; New London, CT",
    ])
      expect(matchesLocation(location, source.locations[0])).toBe(true);
  });
  it("keeps secondary London locations and rejects London Ontario", () => {
    expect(matchesLocation("Amsterdam; London", source.locations[0])).toBe(
      true,
    );
    expect(
      matchesLocation("London, Ontario, Canada", source.locations[0]),
    ).toBe(false);
    expect(matchesLocation("Remote UK", source.locations[0])).toBe(false);
  });
  it("classifies technical work before market keywords and research", () => {
    for (const [title, team] of [
      ["Machine Learning Research Scientist", "Engineering"],
      ["Senior Frontend Developer", "Engineering"],
      ["Quantitative Developer - C++", "Engineering"],
      ["Senior Data Analyst - Growth", "Engineering"],
      ["Member of Technical Staff, FlashArray", "Engineering"],
      ["Account Executive, National Security (UK)", "Operations"],
      ["Senior Product Manager - Machine Learning", "Product"],
      ["User Experience Researcher", "Design"],
      ["Security Engineer", "Engineering"],
      ["Business Developer", "Operations"],
    ]) expect(normaliseSource(source, [role({ title })])[0].team, title).toBe(team);
  });
  it("normalises stable identities without creating a new row on each refresh", () => {
    const first = normaliseSource(source, [role()], "2026-10-18T12:00:00Z")[0],
      next = normaliseSource(source, [role()], "2026-10-19T12:00:00Z")[0];
    expect(first.id).toBe(next.id);
    expect(first.workplace).toBe("Hybrid");
    expect(first.office_ids).toEqual(["london-example-com"]);
    expect(first.search_text).not.toContain(first.description);
  });
  it("preserves unknown posting dates and unknown workplace instead of claiming freshness", () => {
    const row = normaliseSource(source, [
      role({ postedAt: null, workplace: null, remote: null }),
    ])[0];
    expect(row.posted_precision).toBe("unknown");
    expect(row.workplace).toBe("Not stated");
  });
  it("accepts custom HTTPS career links from the official feed and rejects unsafe schemes", () => {
    expect(
      normaliseSource(source, [
        role({ url: "https://careers.example.com/role/123" }),
      ])[0].source_url,
    ).toBe("https://careers.example.com/role/123");
    expect(() =>
      normaliseSource(source, [role({ url: "javascript:alert(1)" })]),
    ).toThrow();
    expect(() =>
      normaliseSource(source, [role({ url: "https://localhost/role" })]),
    ).toThrow();
  });
  it("does not interpret unknown salary intervals as annual pay", () => {
    expect(
      normaliseSource(source, [
        role({ salaryMin: 60000, salaryMax: 90000, salaryCurrency: "GBP" }),
      ])[0].salary_min,
    ).toBeNull();
    expect(
      normaliseSource(source, [
        role({
          salaryMin: 60000,
          salaryMax: 90000,
          salaryCurrency: "GBP",
          salaryInterval: "per-year",
        }),
      ])[0].salary_min,
    ).toBe(60000);
  });
  it("rejects duplicate/invalid identities rather than treating a partial board as complete", () => {
    expect(() => normaliseSource(source, [role(), role()])).toThrow(
      "duplicate_role_identity",
    );
    for (const externalId of ["", "ashby:", "ashby:null", "ashby:undefined"])
      expect(() => normaliseSource(source, [role({ externalId })])).toThrow("incomplete_role_identity");
  });
});

describe("collection cadence", () => {
  it("confirms an unchanged board without rewriting it and sends a full snapshot when it changed", async () => {
    const calls: { name: string; args: Record<string, unknown> }[] = [];
    vi.resetModules();
    vi.doMock("./serviceRpc.ts", () => ({
      serviceRpc: vi.fn(async (name: string, args: Record<string, unknown>) => {
        calls.push({ name, args });
        if (name === "ezjobs_bulk_slot") return true;
        if (name === "ezjobs_claim_sources")
          return [
            { ...source, id: "ashby:same", slug: "same", feed_hash: fingerprintFor("a".repeat(64)) },
            { ...source, id: "ashby:changed", slug: "changed", feed_hash: fingerprintFor("a".repeat(64)) },
          ];
        return { accepted: 1 };
      }),
    }));
    vi.doMock("./atsAdapters.ts", async (actual) => ({
      ...(await actual<typeof import("./atsAdapters")>()),
      fetchBoard: vi.fn(async (_provider: string, slug: string) =>
        Object.assign([role()], {
          fingerprint: (slug === "same" ? "a" : "b").repeat(64),
        }),
      ),
    }));
    const { collectSources } = await import("./sourceWorker");
    const report = await collectSources({ concurrency: 1 });
    const names = calls.map((c) => c.name);
    expect(names).toContain("ezjobs_touch_source");
    expect(names).toContain("ezjobs_reconcile_source");
    expect(report.outcomes.map((o) => o.status).sort()).toEqual(["success", "unchanged"]);
    const snapshot = calls.find((c) => c.name === "ezjobs_reconcile_source")!;
    expect(snapshot.args.p_feed_hash).toBe(fingerprintFor("b".repeat(64)));
    expect(snapshot.args.p_board_total).toBe(1);
    vi.doUnmock("./serviceRpc.ts");
    vi.doUnmock("./atsAdapters.ts");
  });
});

describe("conditional reads", () => {
  it("confirms a 304 without reading, and stores a version tag only beside the snapshot it describes", async () => {
    const { heldVersion, versionTag, fingerprintFor: fp } = await import("./sourceWorker");
    const held = fp("a".repeat(64));
    const tag = versionTag(held, 'W/"v1"');
    expect(heldVersion({ feed_hash: held, feed_etag: tag })).toBe('W/"v1"');
    // A tag for another snapshot, for older rules, or with no snapshot held is never used.
    expect(heldVersion({ feed_hash: fp("b".repeat(64)), feed_etag: tag })).toBeUndefined();
    expect(heldVersion({ feed_hash: held, feed_etag: tag.replace(/^[^|]+/, "2020-01-01.old") })).toBeUndefined();
    expect(heldVersion({ feed_hash: null, feed_etag: tag })).toBeUndefined();

    const calls: { name: string; args: Record<string, unknown> }[] = [];
    const asked: (string | undefined)[] = [];
    vi.resetModules();
    vi.doMock("./serviceRpc.ts", () => ({
      serviceRpc: vi.fn(async (name: string, args: Record<string, unknown>) => {
        calls.push({ name, args });
        if (name === "ezjobs_bulk_slot") return true;
        if (name === "ezjobs_claim_sources")
          return [
            { ...source, id: "ashby:same", slug: "same", feed_hash: held, feed_etag: tag },
            { ...source, id: "ashby:new", slug: "new", feed_hash: held, feed_etag: null },
          ];
        return { accepted: 1 };
      }),
    }));
    vi.doMock("./atsAdapters.ts", async (actual) => ({
      ...(await actual<typeof import("./atsAdapters")>()),
      fetchBoard: vi.fn(async (_provider: string, slug: string, _signal: AbortSignal, ifNoneMatch?: string) => {
        asked.push(ifNoneMatch);
        if (slug === "same" && ifNoneMatch === 'W/"v1"') return Object.assign([], { notModified: true });
        return Object.assign([role()], { fingerprint: "c".repeat(64), etag: 'W/"v2"' });
      }),
    }));
    const { collectSources } = await import("./sourceWorker");
    const report = await collectSources({ concurrency: 1 });
    expect(asked).toEqual(['W/"v1"', undefined]);
    expect(report.outcomes.map((o) => o.status)).toEqual(["unchanged", "success"]);
    const names = calls.map((c) => c.name);
    expect(names.filter((n) => n === "ezjobs_touch_source")).toHaveLength(1);
    expect(calls.find((c) => c.name === "ezjobs_touch_source")!.args.p_feed_hash).toBe(held);
    const stored = calls.find((c) => c.name === "ezjobs_set_source_etag")!;
    expect(stored.args.p_feed_hash).toBe(fp("c".repeat(64)));
    expect(stored.args.p_etag).toBe(versionTag(fp("c".repeat(64)), 'W/"v2"'));
    vi.doUnmock("./serviceRpc.ts");
    vi.doUnmock("./atsAdapters.ts");
  });
});

describe("UK-wide roles", () => {
  it("accepts roles open to anyone in the UK and keeps other UK cities out", () => {
    for (const text of [
      "United Kingdom",
      "Remote - United Kingdom",
      "Remote, UK",
      "UK Remote",
      "Remote (UK)",
      "United Kingdom - Remote",
      "Belgium; Portugal; United Kingdom; United States",
      "United Kingdom (Remote)",
    ])
      expect(ukWideRole(text)).toBe(true);
    for (const text of [
      "England, United Kingdom",
      "Manchester, England, United Kingdom",
      "United Kingdom - Cambridge",
      "Sydney, New South Wales, Australia",
      "Remote",
      "New York, United States",
      "Europe (Remote)",
      null,
    ])
      expect(ukWideRole(text)).toBe(false);
  });
  it("places a UK-wide role at the London office and keeps its own label", () => {
    const row = normaliseSource(source, [role({ location: "Remote - United Kingdom", workplace: null })])[0];
    expect(row.office_ids).toEqual(["london-example-com"]);
    expect(row.location_label).toBe("Remote - United Kingdom");
    expect(row.workplace).toBe("Remote");
    expect(normaliseSource(source, [role({ location: "Manchester, United Kingdom" })])).toEqual([]);
  });
  it("summarises where else an employer hires", () => {
    const jobs = [
      role({ externalId: "ashby:1", location: "New York, United States" }),
      role({ externalId: "ashby:2", location: "New York, United States; Remote" }),
      role({ externalId: "ashby:3", location: "Washington, D.C." }),
      role({ externalId: "ashby:4", location: "London" }),
      role({ externalId: "ashby:5", location: "-" }),
    ];
    expect(boardPlaces(jobs, new Set(["ashby:4"]))).toEqual([
      { place: "New York", count: 2 },
      { place: "Washington", count: 1 },
    ]);
  });
});

describe("Greater London", () => {
  it("counts boroughs, districts and postcodes without the word London", () => {
    for (const text of ["Croydon, gb", "Shoreditch", "Canary Wharf, United Kingdom", "Kingston upon Thames, gb", "EC2A 4BX", "Southwark, gb", "Richmond, UK"])
      expect(inGreaterLondon(text)).toBe(true);
  });
  it("keeps namesakes elsewhere out", () => {
    for (const text of ["Richmond, VA", "Croydon, Victoria, Australia", "Sutton In Ashfield, gb", "Stratford-upon-Avon, gb", "Kingston, Jamaica", "Islington, Toronto", "Manchester M1 1AE"])
      expect(inGreaterLondon(text)).toBe(false);
  });
});

describe("any city", () => {
  const place = (city_id: string, name: string, country_code: string) => ({ office_id: `${city_id}-x`, city_id, name, country: "", country_code });
  const manchester = place("manchester", "Manchester", "GB"), dublin = place("dublin", "Dublin", "IE");
  it("matches each city in its own country and keeps namesakes abroad out", () => {
    expect(matchesLocation("Manchester, England, United Kingdom", manchester)).toBe(true);
    expect(matchesLocation("Manchester, NH", manchester)).toBe(false);
    expect(matchesLocation("Dublin, Ireland", dublin)).toBe(true);
    expect(matchesLocation("Dublin, OH", dublin)).toBe(false);
    expect(matchesLocation("Dublin, California, United States", dublin)).toBe(false);
    expect(matchesLocation("London, UK & Dublin, Ireland", source.locations[0])).toBe(true);
    expect(matchesLocation("London, UK & Dublin, Ireland", dublin)).toBe(true);
    expect(matchesLocation("London, Ontario", source.locations[0])).toBe(false);
  });
  it("recognises country-wide roles for each country", () => {
    expect(countryWideRole("Remote, Ireland", "IE")).toBe(true);
    expect(countryWideRole("Northern Ireland", "IE")).toBe(false);
    expect(countryWideRole("Northern Ireland", "GB")).toBe(false);
    expect(countryWideRole("Remote, Scotland, GB", "GB")).toBe(false);
    expect(countryWideRole("Wales", "GB")).toBe(false);
    expect(countryWideRole("Remote, Quebec, Canada", "CA")).toBe(false);
    expect(countryWideRole("British Columbia; Ontario; United States", "CA")).toBe(false);
    expect(countryWideRole("British Columbia; Ontario; United States", "US")).toBe(true);
    expect(countryWideRole("New South Wales, Australia", "AU")).toBe(false);
    expect(countryWideRole("Remote - US", "US")).toBe(true);
    expect(countryWideRole("Remote - US", "GB")).toBe(false);
    expect(countryWideRole("UK & Ireland (Remote)", "IE")).toBe(true);
  });
  it("distinguishes New York boroughs from names in California and Minnesota", () => {
    const ny = place("new-york", "New York", "US");
    for (const label of ["US Brooklyn Park, MN", "Brooklyn Center, MN", "Manhattan Beach, CA"])
      expect(matchesLocation(label, ny)).toBe(false);
    expect(matchesLocation("Manhattan Beach, CA", place("los-angeles", "Los Angeles", "US"))).toBe(true);
    expect(matchesLocation("Brooklyn, NY", ny)).toBe(true);
    expect(matchesLocation("Manhattan Beach, CA; Manhattan, NY", ny)).toBe(true);
  });
  it("reads cities in any listed country, where a country code is not a US state", () => {
    const berlin = place("berlin", "Berlin", "DE"), toronto = place("toronto", "Toronto", "CA"), bengaluru = place("bengaluru", "Bengaluru", "IN");
    expect(matchesLocation("Berlin, Germany", berlin)).toBe(true);
    expect(matchesLocation("Berlin, DE", berlin)).toBe(true);
    expect(matchesLocation("Berlin, NH, United States", berlin)).toBe(false);
    expect(matchesLocation("Toronto, ON, Canada", toronto)).toBe(true);
    expect(matchesLocation("Toronto, Ohio", toronto)).toBe(false);
    expect(matchesLocation("Bengaluru, India", bengaluru)).toBe(true);
    expect(matchesLocation("Manchester, Germany", manchester)).toBe(false);
    expect(countryWideRole("Remote, Germany", "DE")).toBe(true);
    expect(countryWideRole("Berlin, Germany", "DE")).toBe(false);
    expect(countryWideRole("Remote, Germany", "GB")).toBe(false);
    expect(countryWideRole("Remote", "ZZ")).toBe(false);
  });
  it("keeps a single job across explicitly listed countries in either office order", () => {
    const offices = [manchester, dublin, source.locations[0]];
    for (const locations of [offices, [...offices].reverse()]) {
      const rows = normaliseSource({ ...source, locations }, [
        role({ location: "Remote Ireland; Remote, Netherlands; Remote, United Kingdom" }),
      ]);
      expect(rows).toHaveLength(1);
      expect(rows[0].location_scope).toBe("country");
      expect(rows[0].office_ids.sort()).toEqual([dublin.office_id, "london-example-com"].sort());
    }
  });
  it("lists a country-wide role at the London office first and marks its scope", () => {
    const multi = { ...source, locations: [manchester, source.locations[0]] };
    const row = normaliseSource(multi, [role({ location: "Remote, United Kingdom" })])[0];
    expect(row.office_ids).toEqual(["london-example-com"]);
    expect(row.location_scope).toBe("country");
    expect(normaliseSource(multi, [role({ location: "Manchester" })])[0].office_ids).toEqual(["manchester-x"]);
  });
});


describe("cities in the nine countries (7 December 2026)", () => {
  const place = (city_id: string, name: string, country_code: string) => ({ office_id: `${city_id}-x`, city_id, name, country: "", country_code });
  it("matches a city by the other names listings use", () => {
    expect(matchesLocation("Bangalore, Karnataka, India", place("bengaluru", "Bengaluru", "IN"))).toBe(true);
    expect(matchesLocation("Gurugram, Haryana", place("delhi-ncr", "Delhi NCR", "IN"))).toBe(true);
    expect(matchesLocation("München, Deutschland", place("munich", "Munich", "DE"))).toBe(true);
    expect(matchesLocation("Köln", place("cologne", "Cologne", "DE"))).toBe(true);
    expect(matchesLocation("Düsseldorf, Germany", place("dusseldorf", "Düsseldorf", "DE"))).toBe(true);
    expect(matchesLocation("Lisboa, Portugal", place("lisbon", "Lisbon", "PT"))).toBe(true);
    expect(matchesLocation("NYC (Hybrid)", place("new-york", "New York", "US"))).toBe(true);
    expect(matchesLocation("Den Haag", place("the-hague", "The Hague", "NL"))).toBe(true);
    expect(matchesLocation("Zagreb, Croatia", place("zagreb", "Zagreb", "HR"))).toBe(true);
  });
  it("keeps other names in their own country", () => {
    expect(matchesLocation("Bangalore, India; Berlin, Germany", place("munich", "Munich", "DE"))).toBe(false);
    expect(matchesLocation("Washington, DC", place("washington-dc", "Washington, DC", "US"))).toBe(true);
    expect(matchesLocation("Seattle, Washington", place("washington-dc", "Washington, DC", "US"))).toBe(false);
    expect(matchesLocation("Lisbon, Portugal", place("munich", "Munich", "DE"))).toBe(false);
    expect(matchesLocation("Zagreb, Croatia", place("london", "London", "GB"))).toBe(false);
  });
  it("counts a city whose name is a word only beside its country", () => {
    const split = place("split", "Split", "HR");
    expect(matchesLocation("Split, Croatia", split)).toBe(true);
    expect(matchesLocation("Hybrid, split between Zagreb and home", split)).toBe(false);
    expect(matchesLocation("Reading, United Kingdom", place("reading", "Reading", "GB"))).toBe(true);
    expect(matchesLocation("Reading, PA", place("reading", "Reading", "GB"))).toBe(false);
    const oxford = place("oxford", "Oxford", "GB");
    for (const street of ["Oxford Street, London", "UK: Manchester (Landmark, 1 Oxford St)", "Oxford Rd, Manchester"])
      expect(matchesLocation(street, oxford)).toBe(false);
    for (const city of ["Oxford", "Oxford Office, UK", "Oxford Street, Oxford"]) expect(matchesLocation(city, oxford)).toBe(true);
    expect(matchesLocation("London St Pancras", place("london", "London", "GB"))).toBe(true);
  });
  it("reads Croatia as a country, never HR as Croatia", () => {
    expect(countryWideRole("Remote, Croatia", "HR")).toBe(true);
    expect(countryWideRole("HR", "HR")).toBe(false);
  });
});

describe("older roles (7 December 2026)", () => {
  it("reads text only for roles EzJobs can list, and asks the database to keep stored text for the rest", () => {
    let reads = 0;
    const counted = (postedAt: string | null) => ({
      ...role({ postedAt }),
      get jdText() {
        reads++;
        return "Build reliable things";
      },
    });
    const [fresh] = normaliseSource(source, [counted("2026-12-01T00:00:00Z")], "2026-12-07T12:00:00Z");
    expect(fresh.description).toBe("Build reliable things");
    expect(fresh.keep_text).toBe(false);
    const [old] = normaliseSource(source, [counted("2026-11-01T00:00:00Z")], "2026-12-07T12:00:00Z");
    expect(old.description).toBe("");
    expect(old.keep_text).toBe(true);
    const [undated] = normaliseSource(source, [counted(null)], "2026-12-07T12:00:00Z");
    expect(undated.keep_text).toBe(false);
    expect(reads).toBe(2);
  });
});

describe("country-wide roles with several offices (7 December 2026)", () => {
  const at = (city_id: string, name: string) => ({ office_id: `${city_id}-x`, city_id, name, country: "United States", country_code: "US" });
  const us = { ...source, locations: [at("atlanta", "Atlanta"), at("seattle", "Seattle"), at("new-york", "New York")] };
  it("keeps country options public when the busiest or named city is staged", () => {
    const hidden = { ...at("dallas", "Dallas"), enabled: false };
    const locations = [hidden, ...us.locations];
    const rows = normaliseSource({ ...us, locations }, [
      role({ externalId: "ashby:1", location: "Dallas, TX" }),
      role({ externalId: "ashby:2", location: "Dallas; Remote, USA" }),
      role({ externalId: "ashby:3", location: "Remote, USA" }),
    ]);
    expect(rows.map((r) => [r.office_ids, r.location_scope])).toEqual([
      [["dallas-x"], "city"],
      [["new-york-x"], "country"],
      [["new-york-x"], "country"],
    ]);
    const version = locationVersion(locations);
    const feed_hash = fingerprintFor("same", version);
    const stored = { feed_hash, feed_etag: versionTag(feed_hash, "tag", version) };
    expect(heldVersion(stored, locationVersion([...locations].reverse()))).toBe("tag");
    const live = locationVersion([{ ...hidden, enabled: true }, ...us.locations]);
    expect(heldVersion(stored, live)).toBeUndefined();
    expect(fingerprintFor("same", live)).toBe(fingerprintFor("same"));
    expect(fingerprintFor("same", live)).not.toBe(feed_hash);
  });
  it("go to the employer's busiest office in that country", () => {
    const rows = normaliseSource(us, [
      role({ externalId: "ashby:1", location: "Seattle, WA" }),
      role({ externalId: "ashby:2", location: "Seattle" }),
      role({ externalId: "ashby:3", location: "New York, NY" }),
      role({ externalId: "ashby:4", location: "Remote, USA" }),
    ]);
    expect(rows.find((r) => r.source_job_id === "4")?.office_ids).toEqual(["seattle-x"]);
  });
  it("go to the country's main city when offices are equally busy", () => {
    const rows = normaliseSource(us, [role({ externalId: "ashby:9", location: "United States" })]);
    expect(rows[0].office_ids).toEqual(["new-york-x"]);
  });
});

it("merges exact and multi-location Workable repeats without hiding conflicts",()=>{
  const a=role({externalId:"workable:ABC",location:"Paris, France"});
  const b={...a,location:"London, United Kingdom"};
  const merged=mergeWorkableLocations([a,b,a]);
  expect(merged).toHaveLength(1);
  expect(merged[0].location).toBe("Paris, France; London, United Kingdom");
  expect(merged[0].location && matchesLocation(merged[0].location,source.locations[0])).toBe(true);
  expect(()=>mergeWorkableLocations([a,{...b,title:"Different"}])).toThrow("duplicate_role_identity");
  expect(()=>mergeWorkableLocations([{...a,externalId:"workable:undefined"}])).toThrow("incomplete_role_identity");
});

it("collects only approved regional labels with current employer dates and substantive text", () => {
  const location = "Belfast, Northern Ireland";
  const reviewed_regions = { [location]: "GB" };
  const approved = { ...source, reviewed_regions };
  const now = "2026-11-01T00:00:00Z";
  const item = role({ location, jdText: "Professional role description ".repeat(12) });
  const rows = (patch: Partial<SourcedJob>) => normaliseSource(approved, [{ ...item, ...patch }], now);
  expect(normaliseSource(source, [item], now)).toEqual([]);
  expect(rows({})[0]).toMatchObject({
    location_scope: "regional", listing_country: "GB", location_label: location,
    office_ids: [], published_at: "2026-10-18T00:00:00.000Z",
  });
  expect(rows({ location: "London" })[0].location_scope).toBe("city");
  for (const change of [{ location: "Derry, Northern Ireland" }, { postedAt: null },
    { postedAt: "2026-09-01" }, { postedAt: "2026-11-02" }, { jdText: null },
    { title: "Talent Pool" }, { url: "http://example.com" }]) expect(rows(change)).toEqual([]);
  expect(locationVersion(source.locations, {})).toBe(locationVersion(source.locations));
  expect(locationVersion(source.locations, reviewed_regions)).not.toBe(locationVersion(source.locations));
});
it("accepts a SmartRecruiters role without advert text only under a reviewed place", () => {
  const now = "2026-11-01T00:00:00Z", place = "Leeds, gb";
  const listed = (provider: Source["provider"], regions: Record<string, string>, jdText: string | null = null) =>
    normaliseSource({ ...source, provider, reviewed_regions: regions }, [role({ externalId: provider + ":9", location: place, jdText, url: "https://jobs.smartrecruiters.com/Example/9", postedAt: "2026-10-30T09:00:00Z" })], now);
  expect(listed("smartrecruiters", { [place]: "GB" })).toMatchObject([{ location_scope: "regional", listing_country: "GB", description: "" }]);
  expect(listed("smartrecruiters", { "Hull, gb": "GB" })).toEqual([]);
  expect(listed("smartrecruiters", { [place]: "GB" }, "Too short")).toEqual([]);
  expect(listed("ashby", { [place]: "GB" })).toEqual([]);
});
