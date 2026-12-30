const origin = "https://www.ezjobs.company";

// Live jobs can come from the index even when the catalogue lookup is broken.
export async function checkUnavailableJob(host = origin, send = fetch) {
  const path = "/job/unpublished-test-id";
  const res = await send(host + path, { redirect: "manual", signal: AbortSignal.timeout(11000) });
  await res.body?.cancel();
  if (res.status !== 404) throw Error(path + " expected 404, received HTTP " + res.status);
  if (!/\bnoindex\b/i.test(res.headers.get("x-robots-tag") ?? "")) throw Error(path + " needs noindex");
}

function locations(xml) {
  const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
  if (!urls.length || urls.some(url=>!url.startsWith(origin+"/"))) throw Error("Invalid sitemap URLs");
  return urls;
}
export async function readDirectoryUrls(read) {
  const root = await read("/jobs-sitemap.xml");
  if (root.includes("<urlset ") && root.trimEnd().endsWith("</urlset>")) return locations(root);
  if (!root.includes("<sitemapindex ") || !root.trimEnd().endsWith("</sitemapindex>")) throw Error("Expected sitemap index");
  const urls = [];
  const files = locations(root);
  if (new Set(files).size !== files.length || files.length > 50000) throw Error("Invalid sitemap index");
  // The job index fills numbered files from 0. The live catalogue, its stand-in, always has sixteen base partitions.
  for (let i = 0; i < Math.min(files.length, 16); i++) {
    if (!files.includes(origin + "/jobs-sitemap-" + i + ".xml")) throw Error("Missing sitemap partition " + i);
  }
  for (const url of files) {
    const path = url.slice(origin.length);
    if (!/^\/jobs-sitemap-(0|[1-9]\d{0,4})\.xml$/.test(path)) throw Error("Unexpected partition");
    const child = await read(path);
    if (!child.includes("<urlset ") || !child.trimEnd().endsWith("</urlset>")) throw Error("Invalid sitemap child");
    const found = locations(child);
    if (found.length > 5000) throw Error("Oversized sitemap child");
    urls.push(...found);
  }
  if (new Set(urls).size !== urls.length) throw Error("Duplicate sitemap URLs");
  return urls;
}

// Independently cached partitions can straddle a publication. Never compare
// that mixture with yesterday's inventory, even if it has no duplicate URLs.
export async function readDirectorySnapshots(read, { compareFresh = false } = {}) {
  const snapshots = [];
  for (const suffix of ["", "?audit=" + Date.now()]) {
    const root = await read("/jobs-sitemap.xml" + suffix);
    const version = root.headers.get("x-ezjobs-version");
    // A release checks both the ordinary and current routes. Reuse the
    // validated children when the two roots point to the same publication.
    if (version && snapshots[0]?.version === version) {
      await root.body?.cancel();
      break;
    }
    let mixed = false;
    try {
      const urls = await readDirectoryUrls(async path => {
        if (path === "/jobs-sitemap.xml") return root.text();
        const response = await read(path + suffix);
        if (response.headers.get("x-ezjobs-version") !== version) {
          mixed = true;
          await response.body?.cancel();
          throw Error("Mixed sitemap versions");
        }
        return response.text();
      });
      snapshots.push({ version, urls });
      if (!compareFresh) break;
    } catch (error) {
      if (!mixed || suffix) throw error;
      console.warn("Mixed sitemap versions, retrying the full directory once");
    }
  }
  return snapshots;
}

export async function readDailyDirectory(read) {
  const [snapshot] = await readDirectorySnapshots(read);
  return snapshot.urls;
}
