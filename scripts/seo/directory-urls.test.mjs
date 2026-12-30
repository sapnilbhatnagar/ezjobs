import { expect, it } from "vitest";
import { checkUnavailableJob, readDailyDirectory, readDirectorySnapshots } from "./directory-urls.mjs";

it("requires an unavailable public job to return 404 and noindex even when the sitemap works", async () => {
  const check = (status, robots = "noindex") => checkUnavailableJob("https://example.test", async (url, init) => {
    expect(url).toBe("https://example.test/job/unpublished-test-id");
    expect(init.redirect).toBe("manual");
    return new Response("Unavailable", { status, headers: { "X-Robots-Tag": robots } });
  });
  await check(404, "NOINDEX, follow");
  await expect(check(404, "")).rejects.toThrow("needs noindex");
  for (const status of [200, 302, 402, 503]) await expect(check(status)).rejects.toThrow("received HTTP " + status);
});

const loc = path => "<loc>https://www.ezjobs.company/" + path + "</loc>";
const root = '<sitemapindex xmlns="test">' + loc("jobs-sitemap-0.xml") + loc("jobs-sitemap-1.xml") + "</sitemapindex>";
function reader(version, duplicate = false) {
  const calls = [];
  const read = async path => {
    calls.push(path);
    const file = path.split("?")[0];
    const page = duplicate || file.includes("-0.") ? "jobs" : "jobs/japan";
    return new Response(file === "/jobs-sitemap.xml" ? root : '<urlset xmlns="test">' + loc(page) + "</urlset>",
      { headers: { "x-ezjobs-version": version(path) } });
  };
  return { calls, read };
}

it("discards a mixed read and starts again at the index", async () => {
  const { calls, read } = reader(path => path === "/jobs-sitemap-1.xml" ? "old" : "new");
  expect(await readDailyDirectory(read)).toHaveLength(2);
  expect(calls).toHaveLength(6);
  expect(calls[3]).toMatch(/^\/jobs-sitemap.xml\?audit=/);
});

it("stops after one failed retry", async () => {
  const { calls, read } = reader(path => path.includes("-0.") ? "old" : "new");
  await expect(readDailyDirectory(read)).rejects.toThrow("Mixed sitemap versions");
  expect(calls).toHaveLength(4);
});

it("still rejects duplicates within a single version", async () => {
  const { calls, read } = reader(() => "same", true);
  await expect(readDailyDirectory(read)).rejects.toThrow("Duplicate sitemap URLs");
  expect(calls).toHaveLength(3);
});

it("checks the fresh root once when the cached sitemap is current", async () => {
  const { calls, read } = reader(() => "current");
  const sets = await readDirectorySnapshots(read, { compareFresh: true });
  expect(sets.map(s => [s.version, s.urls.length])).toEqual([["current", 2]]);
  expect(calls).toHaveLength(4);
  expect(calls[3]).toMatch(/^\/jobs-sitemap.xml\?audit=/);
});

it("checks a second complete sitemap when the cached one predates publication", async () => {
  const { calls, read } = reader(path => path.includes("?") ? "new" : "old");
  const snapshots = await readDirectorySnapshots(async path => {
    const response = await read(path);
    if (path.startsWith("/jobs-sitemap-1.xml?"))
      return new Response((await response.text()).replace("jobs/japan", "jobs/egypt"), response);
    return response;
  }, { compareFresh: true });
  expect(snapshots.map(s => [s.version, new URL(s.urls[1]).pathname])).toEqual([
    ["old", "/jobs/japan"], ["new", "/jobs/egypt"],
  ]);
  expect(calls).toHaveLength(6);
});

it("rejects a mixed fresh sitemap even when the cached one was consistent", async () => {
  const { calls, read } = reader(path => path.startsWith("/jobs-sitemap-1.xml?") ? "split" : path.includes("?") ? "new" : "old");
  await expect(readDirectorySnapshots(read, { compareFresh: true })).rejects.toThrow("Mixed sitemap versions");
  expect(calls).toHaveLength(6);
});
