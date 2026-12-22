const origin = "https://www.ezjobs.company";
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
