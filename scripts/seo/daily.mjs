// The runner sees public URLs only. The production endpoint authenticates
// its short-lived GitHub identity before returning or replacing a checkpoint.
import { gzipSync, gunzipSync } from "node:zlib";
import { request, workflow } from "../backend/worldRequest.ts";
import { site } from "../../shared/marketing.ts";
import { pilotPaths } from "../../shared/searchPilot.ts";
import { guidePaths } from "../../shared/analytics.ts";
import { blockedForSearch, directoryChanges, verifyKey } from "../../server/indexNow.ts";
import { INDEX } from "../../server/keepRole.ts";
import { checkGuideArticle, checkGuideLinks, guideDates } from "./guideDiscovery.ts";
import { readDailyDirectory } from "./directory-urls.mjs";

const remote = body => request("?marketing=1", body);
const report = {total:null, added:0, removed:0, received:0, checked:[], problems:[], topics:[]};
const checkedResponse = async path => {
  const r = await fetch(site+path,{redirect:"error",signal:AbortSignal.timeout(11000)});
  if (r.status !== 200 || r.headers.get("x-vercel-mitigated")==="challenge") throw Error(path+" returned HTTP "+r.status);
  if (/\b(noindex|nosnippet|none)\b/i.test(r.headers.get("x-robots-tag")??"")) throw Error(path+" blocks indexing");
  return r;
};
const read = async path => (await checkedResponse(path)).text();
async function check(path, dates) {
  const html=await read(path);
  if (!html.includes(`rel="canonical" href="${site+path}"`) || !/<h1[ >]/.test(html) ||
      blockedForSearch(html)) throw Error(path+" needs a canonical or indexing check");
  if (path === "/" || path === "/guides") checkGuideLinks(html, path);
  if (guidePaths.includes(path)) checkGuideArticle(html, path, dates.get(path));
  if (pilotPaths.includes(path)) {
    const title=html.match(/<title>([\d,]+) ([\w -]+) \|/);
    const companies=html.match(/<p>([\d,]+) companies ·/) ?? html.match(/ jobs[^<]* at ([\d,]+) companies as of /);
    if(!title || !companies || !/href="\/(?:job|role)\//.test(html)) throw Error(path+" has no verified sample");
    const count=Number(title[1].replaceAll(",","")), employers=Number(companies[1].replaceAll(",",""));
    if(count>=10 && employers>=3 && employers<=count) report.topics.push({path,term:title[2],count,employers});
  }
  report.checked.push(path);
}
try {
  const rules=await read("/robots.txt");
  // Search and answer crawlers follow the first group. The others may close job pages.
  const open=rules.split(/\n\s*\n/)[0];
  if(!rules.includes("Sitemap: "+site+"/sitemap.xml") || !rules.includes("Sitemap: "+site+"/jobs-sitemap.xml") ||
      !/^User-agent: \*\s*$/m.test(open) || !/^Allow: \/\s*$/m.test(open) || /^Disallow:\s*\/(?:\s*$|jobs?|guides)/m.test(open))
    throw Error("Review public robots rules");
  const main=await read("/sitemap.xml");
  const published = ["/", "/about", "/pricing", "/map", "/auto-apply", "/guides", ...guidePaths];
  const dates = guideDates(main);
  checkGuideLinks(await read("/llms.txt"), "/llms.txt");
  for (const path of published) if (!dates.has(path))
    throw Error("Missing main sitemap page " + path);
  // Public HTML only. Never run the app, follow a job link or send applicant data.
  for(const path of [...published, ...pilotPaths]) {
    try { await check(path, dates); }
    catch(e) {
      report.problems.push(e.message);
      if(!report.checked.length || report.problems.length>=2) break;
    }
  }
  const urls=await readDailyDirectory(checkedResponse);
  report.total=urls.length;
  if(!urls.includes(site+"/jobs") || !report.checked.includes("/")) throw Error("Incomplete public pages");
  if(workflow) {
    const {snapshot}=await remote();
    const old=JSON.parse(gunzipSync(Buffer.from(snapshot,"base64")).toString());
    if(!old.length) throw Error("Missing last accepted snapshot");
    const {added,removed}=directoryChanges(old,urls);
    report.added=added.length;
    report.removed=removed.length;
    // The job index tells IndexNow about changed pages itself, a few every five minutes, as Bing asks.
    // This run checks the key and that flow, and keeps today's list to compare with tomorrow's.
    await verifyKey();
    const {announced,google,bing}=await (await fetch(INDEX+"/status",{signal:AbortSignal.timeout(11000)})).json();
    report.received=announced?.yesterday??0;
    if(announced?.failed) report.problems.push("IndexNow: "+announced.failed);
    if(bing?.failed) report.problems.push("Bing submission: "+bing.failed);
    if(google?.failed) report.problems.push("Google indexing: "+google.failed);
    if(added.length || removed.length) await remote({snapshot:gzipSync(JSON.stringify(urls)).toString("base64")});
  }
} catch(e) {
  report.problems.push(e.message.slice(0,160));
}
console.log(JSON.stringify(report));
if(workflow) console.log(await remote({report}));
if(report.problems.length) process.exitCode=1;
