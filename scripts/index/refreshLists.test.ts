import { gzipSync } from "node:zlib";
import { expect, it, vi } from "vitest";
import { bucket, cachedList, directory, parts } from "../../cloudflare/jobIndex/listPacks.ts";
import { lifetime } from "../../cloudflare/jobIndex/listSnapshot.ts";
import { internationalPages, internationalRevision, resultPages, resultRevision } from "../../shared/searchPilot.ts";
import { render } from "../../cloudflare/jobIndex/render.ts";
import { JobIndex } from "../../shared/jobIndex/engine.ts";
import { decode } from "../../shared/jobIndex/codec.ts";
import { build, type Feed } from "./build.ts";
import { auditLinks, checkPublicLists, packLists, publishLists, renderSource, status } from "./refreshLists.ts";

const version = "aabbccddeeff1234", now = Math.floor(Date.now() / 1000);
const path = "/jobs/company/fixture";
const header = { "x-ezjobs-version": version, "x-ezjobs-snapshot": String(now) };

it("packs every public list from the same index, including employer pages", async () => {
  const feeds = new Map<string, Feed>();
  for (let n = 0; n < 16; n++) feeds.set("lever:fixture" + n, {
    names: ["Fixture Holdings " + n], at: now * 1000,
    lights: Array.from({ length: 12 }, (_, i) => ({
      id: String(n * 12 + i), title: (i % 2 ? "Software Engineer " : "Data Analyst ") + i, label: "London, UK", country: "GB", posted: now - 3600, work: 1,
      url: "https://example.test/private/" + n + "/" + i, text: "Test vacancy " + i, body: "body-" + n + "-" + i, flags: 0,
    })),
  });
  const built = build({ feeds, registered: new Set(), now: now * 1000,
    cities: [{ id: "london", label: "London", country: "United Kingdom", country_code: "GB" }],
    catalogue: [["greenhouse-fixture-1", "Software Engineer", "fixture", "Fixture", "Engineering", "Hybrid",
      new Date(now * 1000).toISOString(), "exact", "city", null, null, null, true, ["london"]]] });
  const ix = new JobIndex(await decode(built.file));
  const { release, data, graph, jobs } = packLists(ix, 0, 1, true);
  const audit = auditLinks(graph, jobs);
  expect(audit.broken).toBe(0);
  expect(graph.get("/jobs")).toContain("/job/greenhouse-fixture-1");
  expect(audit.firstPageJobs!.freeCatalogue.linked + audit.firstPageJobs!.cataloguePreviews.linked).toBe(1);
  expect(audit.firstPageJobs!.widerPreviews.listed).toBe(0);
  const parallel = await renderSource(built.file, ix.head.version, 2);
  expect(parallel.release).toEqual(release);
  expect(parallel.data.every((value, i) => data[i].equals(value))).toBe(true);
  const paths = new Set(["/jobs", ...ix.pages.keys()]);
  expect(release.pages).toBe(paths.size);
  expect([...paths].some(p => p.startsWith("/jobs/company/"))).toBe(true);
  const cache = { match: async () => undefined, put: async () => {} };
  for (const p of paths) {
    const page = await cachedList(p, cache, async i => new Response(data[i], { headers: header }), () => {});
    const body = await page?.text();
    expect(body).toBe(render(ix, p));
    expect(body).not.toContain("example.test/private");
  }
});

it("counts distinct sitemap jobs at their shortest reachable depth, separately from collection links", () => {
  const graph = new Map([
    ["/jobs", ["/jobs/a", "/job/first"]],
    ["/jobs/a", ["/jobs/b", "/job/first", "/job/other"]],
    ["/jobs/b", ["/jobs/c", "/job/dead"]],
    ["/jobs/c", ["/jobs/d", "/job/four"]],
    ["/jobs/d", ["/job/five"]],
    ["/jobs/island", ["/job/isolated"]],
  ]);
  expect(auditLinks(graph, { catalogue: ["first", "other", "isolated"], whole: [["/job/first", now]], previews: [["/job/isolated", now]],
    widePreviews: [["/job/four", now], ["/job/five", now], ["/job/absent", now]] })).toMatchObject({
    pages: 6, maxDepth: 4, unreachable: 1, broken: 1,
    examples: [["/jobs/island"], ["/jobs/b to /job/dead"], []],
    firstPageJobs: {
      freeCatalogue: { listed: 1, linked: 1, withinFourClicks: 1 },
      cataloguePreviews: { listed: 1, linked: 0, withinFourClicks: 0 },
      widerPreviews: { listed: 3, linked: 2, withinFourClicks: 1 },
    },
  });
});

it("uses fresh cache keys for the revised files and keeps the other cached files", async () => {
  const keys: string[] = [];
  const cache = { match: async (url: RequestInfo | URL) => { keys.push(String(url)); return undefined; }, put: async () => {} };
  const revised = new Set(resultPages.map(bucket));
  const international = new Set([...internationalPages, "/jobs/united-kingdom", "/jobs/germany", "/jobs/india", "/jobs/united-states", "/jobs/canada", "/jobs/greece", "/jobs/israel", "/jobs/romania", "/jobs/singapore", "/jobs", "/jobs/europe", "/jobs/remote"].map(bucket));
  for (const p of [...internationalPages, ...resultPages, path, "/jobs", "/jobs/germany", "/jobs/europe", "/jobs/remote", "/jobs/france", "/jobs/australia"]) {
    await cachedList(p, cache, async () => new Response(null, { status: 404 }), () => {});
    expect(keys.at(-1)).toBe(`https://www.ezjobs.company/.ezjobs-list-cache/${international.has(bucket(p)) ? internationalRevision + "-3" : revised.has(bucket(p)) ? resultRevision + "-2" : "v1"}/${bucket(p)}`);
  }
  expect(keys.some(key => key.includes("/v1/"))).toBe(true);
});

it("shares one file between lists, rejects stale or broken copies and never asks for private pages", async () => {
  let other = "";
  for (let n = 1; n < 10000; n++) if (bucket(path + n) === bucket(path)) { other = path + n; break; }
  const bodies = [gzipSync("one"), gzipSync("two")];
  const file = Buffer.concat([Buffer.from(JSON.stringify([[path, bodies[0].length], [other, bodies[1].length]]) + "\n"), ...bodies]);
  const load = vi.fn(async () => new Response(file, { headers: header }));
  let stored: Response | undefined;
  const cache = { match: async () => stored?.clone(), put: async (_: unknown, value: Response) => { stored = value; } };
  const read = (p: string) => cachedList(p, cache, load, () => {});
  for (const p of ["/job/123", "/jobs/remote/page/2", "/tracker", path + "?access=full"]) expect(await read(p)).toBeNull();
  expect(load).not.toHaveBeenCalled();
  expect(await (await read(path))?.text()).toBe("one");
  expect(await (await read(other))?.text()).toBe("two");
  expect(load).toHaveBeenCalledTimes(1);
  stored = new Response(file, { headers: { ...header, "x-ezjobs-snapshot": String(now - lifetime) } });
  expect(await read(path)).toBeNull();
  stored = new Response(file.subarray(0, -1), { headers: header });
  expect(await read(path)).toBeNull();
  expect(() => directory(file, (bucket(path) + 1) % parts)).toThrow();
});

it("never commits a partial upload, an old index or a superseded version", async () => {
  const release = { version, at: now, bytes: 3 * parts, pages: 1 };
  const data = Array.from({ length: parts }, () => Buffer.from("[]\n"));
  const send = vi.fn(async (_path: string) => null);
  const current = async () => version;
  await expect(publishLists(release, data.slice(1), send, current)).rejects.toThrow();
  await expect(publishLists({ ...release, at: now - lifetime }, data, send, current)).rejects.toThrow();
  expect(send).not.toHaveBeenCalled();
  send.mockResolvedValueOnce(null).mockRejectedValueOnce(Error("lost connection"));
  await expect(publishLists(release, data, send, current)).rejects.toThrow("lost connection");
  await expect(publishLists(release, data, send, vi.fn(current).mockResolvedValueOnce(version).mockResolvedValue("new"))).rejects.toThrow("during upload");
  expect(send.mock.calls.some(([p]) => p.endsWith("/commit"))).toBe(false);
});

it("checks anonymous live delivery even after a successful refresh receipt", async () => {
  const live = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    expect(new Headers(init?.headers).has("authorization")).toBe(false);
    expect(init?.redirect).toBe("error");
    return new Response(`<link rel="canonical" href="${url}"><h1>Jobs</h1><a href="/job/a">A</a>`);
  });
  await checkPublicLists(live as typeof fetch);
  expect(live).toHaveBeenCalledTimes(3);
  live.mockResolvedValueOnce(new Response("Busy", { status: 503 }));
  await expect(checkPublicLists(live as typeof fetch)).rejects.toThrow("HTTP 503");
  live.mockResolvedValueOnce(new Response("Old", { headers: { "x-ezjobs-snapshot": String(now - lifetime) } }));
  await expect(checkPublicLists(live as typeof fetch)).rejects.toThrow("Expired public snapshot");
});

it("retries a dropped status connection before deciding whether to upload", async () => {
  const send = vi.fn(async () => Response.json({ version })).mockRejectedValueOnce(Error("EPIPE"));
  expect(await status(send as typeof fetch)).toEqual({ version });
  expect(send).toHaveBeenCalledTimes(2);
});
