import { readDirectoryUrls } from "./directory-urls.mjs";
// Submit only new/removed URLs since the last accepted batch. Use --submit to send.
import { readFile, writeFile, mkdir } from "node:fs/promises";
const host = "www.ezjobs.company",
  origin = "https://" + host;
const key = "481407189f7e4325845d303a1b2652a0";
const cache = "test-results/seo/indexnow.json";
const read = async (path) => {
  const r = await fetch(origin + path, { signal: AbortSignal.timeout(25000) });
  if (!r.ok) throw Error("HTTP " + r.status + " " + path);
  return r.text();
};
if ((await read("/" + key + ".txt")).trim() !== key)
  throw Error("Ownership file unavailable");
const urls = await readDirectoryUrls(read);
if (
  !urls.includes(origin + "/jobs") ||
  !urls.some((u) => u.startsWith(origin + "/job/"))
)
  throw Error("Missing public jobs");
let old = [];
try {
  old = JSON.parse(await readFile(cache, "utf8"));
} catch (e) {
  if (e.code !== "ENOENT") throw e;
}
const previous = new Set(old),
  current = new Set(urls);
const urlList = [
  ...urls.filter((u) => !previous.has(u)),
  ...old.filter((u) => !current.has(u)),
];
if (
  urlList.some(
    (u) => !/^https:\/\/www\.ezjobs\.company\/jobs?(?:\/[a-z0-9-]+)*$/.test(u),
  ) ||
  urlList.length > 10000
)
  throw Error("Invalid URL batch");
console.log(current.size, "current URLs,", urlList.length, "new or removed");
if (urlList.length && process.argv.includes("--submit")) {
  if (previous.size && old.filter(u=>!current.has(u)).length > previous.size * 0.2)
    throw Error("More than 20% removed. Inspect sitemap health before submission.");
  const response = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host, key, urlList }),
    signal: AbortSignal.timeout(25000),
  });
  console.log("IndexNow HTTP", response.status);
  if (![200, 202].includes(response.status)) throw Error(await response.text());
  await mkdir("test-results/seo", { recursive: true });
  await writeFile(cache, JSON.stringify(urls));
}
