import { expect, it } from "vitest";
import { readDailyDirectory } from "./directory-urls.mjs";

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
