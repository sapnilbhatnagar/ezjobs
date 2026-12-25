// Provider-shape regressions adapted from NextMove.
import { describe, expect, it, vi } from "vitest";
import { decodeXml, fetchBoard, greenhouseJob } from "./atsAdapters";

it("does not mistake a truncated XML feed for a complete empty board", async () => {
  const read = vi.spyOn(globalThis, "fetch");
  try {
    for (const [provider, start, end] of [
      ["teamtailor", "<rss><channel>", "</channel></rss>"],
      ["personio", "<workzag-jobs>", "</workzag-jobs>"],
    ] as const) {
      read.mockResolvedValueOnce(new Response(start));
      expect(await fetchBoard(provider, "example")).toBeNull();
      read.mockResolvedValueOnce(new Response(start + end));
      expect((await fetchBoard(provider, "example"))?.length).toBe(0);
    }
    read.mockResolvedValueOnce(new Response("<workzag-jobs/>", { headers: { etag: "single" } }));
    expect((await fetchBoard("personio", "example"))?.etag).toBe("single");
  } finally {
    read.mockRestore();
  }
});

it("does not reuse an English-only version tag for a multilingual board", async () => {
  const read = vi.spyOn(globalThis, "fetch");
  try {
    const feed = (body: string) => new Response("<workzag-jobs><position><id>1</id>" + body + "</position></workzag-jobs>", { headers: { etag: "single" } });
    read.mockResolvedValueOnce(feed("")).mockResolvedValueOnce(feed("<jobDescriptions><jobDescription><value>Original</value></jobDescription></jobDescriptions>"));
    const jobs = await fetchBoard("personio", "example");
    expect(jobs?.[0].jdText).toBe("Original");
    expect(jobs?.etag).toBeUndefined();
  } finally {
    read.mockRestore();
  }
});

it("preserves malformed character references without dropping the board", () => {
  expect(decodeXml("R&#38;D &#x41; &#99999999; &#xD800; &constructor;")).toBe("R&D A &#99999999; &#xD800; &constructor;");
});
import { ashbyLocations, ashbyWorkplace, bamboohrLocation, stripHtml, teamtailorHost, teamtailorJobs, validBoardSlug } from "./atsAdapters";

it("keeps explicit SmartRecruiters hybrid roles out of fully remote results", async () => {
  const content = [
    { hybrid: true, remote: false }, { hybrid: true, remote: true },
    { hybrid: false, remote: true }, { hybrid: false, remote: false }, {},
  ].map((location, id) => ({ id, location, name: "Engineer" }));
  const request = vi.spyOn(globalThis, "fetch").mockResolvedValue(Response.json({ content }));
  try {
    const jobs = await fetchBoard("smartrecruiters", "example");
    expect(jobs?.map(j => [j.workplace, j.remote])).toEqual([
      ["hybrid", false], ["hybrid", false], ["remote", true], [null, false], [null, null],
    ]);
    expect(request).toHaveBeenCalledTimes(1);
  } finally {
    request.mockRestore();
  }
});

describe("stripHtml", () => {
  it("strips plain HTML tags", () => {
    expect(stripHtml("<p>Hello <strong>world</strong></p>")).toBe(
      "Hello world",
    );
  });

  it("strips entity-escaped tags (Greenhouse double-encodes its content)", () => {
    // Greenhouse returns content with the tags themselves escaped. The old
    // order (strip tags, then decode) left this markup fully intact.
    const raw =
      "&lt;div class=&quot;content-intro&quot;&gt;&lt;span&gt;Own the payments roadmap&lt;/span&gt;&lt;/div&gt;";
    const out = stripHtml(raw) ?? "";
    expect(out).toBe("Own the payments roadmap");
    for (const junk of ["<", ">", "div", "span", "class", "quot"]) {
      expect(out.toLowerCase()).not.toContain(junk);
    }
  });

  it("decodes real entities and collapses whitespace", () => {
    expect(stripHtml("Research &amp;   analysis&nbsp;team")).toBe(
      "Research & analysis team",
    );
  });

  it("returns null for empty input", () => {
    expect(stripHtml(null)).toBeNull();
    expect(stripHtml("")).toBeNull();
  });
});

describe("ashby locations", () => {
  // Exported for this: the shapes below are lifted from live boards, and the
  // rule they encode (a role is open to every city it names, not just the
  // first) was wrong in production and dropped real roles.
  it("keeps every city a role is open to", () => {
    expect(
      ashbyLocations({
        location: "Amsterdam",
        secondaryLocations: [
          {
            location: "London",
            address: { postalAddress: { addressLocality: "London" } },
          },
        ],
      }),
    ).toBe("Amsterdam; London");
  });

  it("leaves a single-office role exactly as it was", () => {
    expect(ashbyLocations({ location: "London", secondaryLocations: [] })).toBe(
      "London",
    );
  });

  it("does not repeat a city listed as both primary and secondary", () => {
    expect(
      ashbyLocations({
        location: "London",
        secondaryLocations: [{ location: "London" }, { location: "Berlin" }],
      }),
    ).toBe("London; Berlin");
  });

  it("survives the shapes a board can actually send", () => {
    expect(ashbyLocations({})).toBeNull();
    expect(
      ashbyLocations({ location: null, secondaryLocations: null }),
    ).toBeNull();
    expect(
      ashbyLocations({ location: "London", secondaryLocations: [{}] }),
    ).toBe("London");
  });
});

describe("ashby workplace", () => {
  it("reads the board's own word for it", () => {
    expect(ashbyWorkplace({ workplaceType: "Hybrid" })).toBe("Hybrid");
    expect(ashbyWorkplace({ workplaceType: "OnSite" })).toBe("OnSite");
  });

  it("falls back to the remote flag when the field is absent", () => {
    expect(ashbyWorkplace({ isRemote: true })).toBe("remote");
    expect(ashbyWorkplace({ isRemote: false })).toBeNull();
    expect(ashbyWorkplace({})).toBeNull();
  });
});

describe("teamtailor", () => {
  const feed = `<?xml version="1.0"?><rss version="2.0" xmlns:tt="https://teamtailor.com/locations"><channel><title>Acme</title>
  <item><title>Data Engineer &amp; Analyst</title><description>&lt;p&gt;Build &lt;strong&gt;pipelines&lt;/strong&gt;&lt;/p&gt;</description>
  <pubDate>Fri, 24 Jul 2026 09:05:16 +0200</pubDate><link>https://careers.acme.com/jobs/8118064-data-engineer</link>
  <remoteStatus>hybrid</remoteStatus><guid>abc</guid><tt:locations><tt:location><tt:name>HQ</tt:name><tt:city>London</tt:city><tt:country>United Kingdom</tt:country></tt:location>
  <tt:location><tt:name>Dublin office</tt:name><tt:city>Dublin</tt:city><tt:country>Ireland</tt:country></tt:location></tt:locations><tt:department>Data</tt:department></item>
  <item><title>Remote Designer</title><description/><pubDate>Wed, 14 Oct 2026 14:33:33 +0200</pubDate><link>https://careers.acme.com/jobs/9-designer</link><remoteStatus>fully</remoteStatus><guid>d</guid></item>
  </channel></rss>`;
  it("reads every job with its places, work mode and original date", () => {
    const [a, b] = teamtailorJobs(feed);
    expect(a).toMatchObject({
      externalId: "teamtailor:8118064",
      title: "Data Engineer & Analyst",
      location: "London, United Kingdom; Dublin, Ireland",
      workplace: "hybrid",
      postedAt: "2026-07-24T07:05:16.000Z",
      url: "https://careers.acme.com/jobs/8118064-data-engineer",
    });
    expect(a.jdText).toBe("Build pipelines");
    expect(b).toMatchObject({ externalId: "teamtailor:9", location: "Remote", workplace: "remote", remote: true });
  });
  it("accepts a teamtailor subdomain or the employer's own host, nothing else", () => {
    expect(teamtailorHost("acme")).toBe("acme.teamtailor.com");
    expect(teamtailorHost("careers.acme.com")).toBe("careers.acme.com");
    expect(teamtailorHost("http://evil")).toBeNull();
    expect(teamtailorHost("intranet.local")).toBeNull();
    expect(validBoardSlug("teamtailor", "acme/../x")).toBe(false);
  });
});

describe("bamboohr", () => {
  it("names each place once, preferring the ATS location", () => {
    expect(bamboohrLocation({ atsLocation: { city: "Dublin", state: "Dublin", country: "Ireland" } })).toBe("Dublin, Ireland");
    expect(bamboohrLocation({ atsLocation: { city: null, country: null }, location: { city: "London", state: "England" } })).toBe("London, England");
    expect(bamboohrLocation({})).toBeNull();
  });
});

it("omits optional tiers only for the oversized Ashby feed", async () => {
  const { PROVIDER_ENDPOINTS } = await import("./atsAdapters");
  expect(PROVIDER_ENDPOINTS.ashby("openai")).toBe("https://api.ashbyhq.com/posting-api/job-board/openai");
  expect(PROVIDER_ENDPOINTS.ashby("other")).toContain("?includeCompensation=true");
});

it("keeps regional Lever feeds separate and permits dotted Ashby board names only", async () => {
 const {PROVIDER_ENDPOINTS}=await import("./atsAdapters");
 expect(validBoardSlug("lever","eu/quantinuum")).toBe(true);
 expect(PROVIDER_ENDPOINTS.lever("eu/quantinuum")).toBe("https://api.eu.lever.co/v0/postings/quantinuum?mode=json");
 expect(PROVIDER_ENDPOINTS.lever("spotify")).toBe("https://api.lever.co/v0/postings/spotify?mode=json");
 expect(validBoardSlug("lever","eu/../x")).toBe(false);
 expect(validBoardSlug("ashby","checkout.com")).toBe(true);
 expect(validBoardSlug("ashby","ab..cd")).toBe(false);
 expect(validBoardSlug("greenhouse","checkout.com")).toBe(false);
});

it("signals provider rate limits without returning an empty successful board", async () => {
  const blocked=vi.fn();
  const read=vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("rate limited",{status:429}));
  const error=vi.spyOn(console,"error").mockImplementation(()=>{});
  try {
    expect(await fetchBoard("greenhouse","example",AbortSignal.timeout(2000),undefined,blocked)).toBeNull();
    expect(read).toHaveBeenCalledTimes(1);
    expect(blocked).toHaveBeenCalledTimes(1);
  } finally {
    read.mockRestore();
    error.mockRestore();
  }
});

it("keeps large Greenhouse reads offline and rejects partial snapshots", async () => {
  // Reuse one chunk to exercise both bounds without a 64 MB test fixture.
  const padding = new Uint8Array(1_000_000).fill(32);
  let chunks = 15;
  const read = vi.spyOn(globalThis, "fetch").mockImplementation(async () => {
    let remaining = chunks;
    return new Response(new ReadableStream({
      pull(controller) {
        if (remaining-- > 0) controller.enqueue(padding);
        else {
          controller.enqueue(new TextEncoder().encode('{"jobs":[]}'));
          controller.close();
        }
      },
    }));
  });
  try {
    const offline = () => fetchBoard("greenhouse", "large", undefined, undefined, undefined, "offline-discovery");
    expect(await fetchBoard("greenhouse", "large")).toBeNull();
    expect((await offline())?.oversized).toBe(true);
    expect(await fetchBoard("lever", "large", undefined, undefined, undefined, "offline-discovery")).toBeNull();
    chunks = 64;
    expect(await offline()).toBeNull();
  } finally {
    read.mockRestore();
  }
});

it("reads explicit Greenhouse posting locations when the primary field only describes work mode", () => {
  const board = {
    location: { name: "Hybrid" },
    metadata: [{ name: "Job Posting Location", value: ["London, UK", "Lisbon, Portugal", "London, UK"] }],
    offices: [{ name: "Unrelated office" }],
  };
  expect(greenhouseJob(board)).toMatchObject({ location: "London, UK; Lisbon, Portugal", workplace: "Hybrid" });
  expect(greenhouseJob({ ...board, location: { name: "Toronto, Canada" } }).location).toBe("Toronto, Canada");
  for (const metadata of [null, [], [...board.metadata, ...board.metadata],
    [{ name: "Office", value: "London" }], [{ name: "Job Posting Location", value: [42] }]])
    expect(greenhouseJob({ ...board, metadata }).location).toBe("Hybrid");
});
