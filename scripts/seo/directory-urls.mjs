const origin = "https://www.ezjobs.company";
function locations(xml) {
  const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
  if (!urls.length || urls.some(url=>!url.startsWith(origin+"/"))) throw Error("Invalid sitemap URLs");
  return urls;
}
export async function readDirectoryUrls(read) {
  const root = await read("/jobs-sitemap.xml");
  if (root.includes("<urlset ")) return locations(root);
  if (!root.includes("<sitemapindex ")) throw Error("Expected sitemap index");
  const urls = [];
  for (const url of locations(root)) {
    const path = url.slice(origin.length);
    if (!/^\/jobs\/sitemap\/([0-9]|1[0-5])$/.test(path)) throw Error("Unexpected partition");
    const child = await read(path);
    if (!child.includes("<urlset ")) throw Error("Invalid sitemap child");
    urls.push(...locations(child));
  }
  if (new Set(urls).size !== urls.length) throw Error("Duplicate sitemap URLs");
  return urls;
}
