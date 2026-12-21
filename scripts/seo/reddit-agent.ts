// Standalone Node 24 worker. No Reddit, Google account or database credentials.
// Only an Atom result's discovery time and public thread path leave this host.
import { readFile, rename, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { sign } from "node:crypto";

const day = 86400000;
const endpoint = "https://www.ezjobs.company/api/world?reddit=1";
const feedPattern = /^https:\/\/www\.google\.com\/alerts\/feeds\/\d+\/\d+$/;

type Candidate = {path:string; published:number};
export function invitations(xml:string, now:number):Candidate[] {
  if (!/<feed[\s>]/.test(xml) || !xml.includes("</feed>")) throw Error("invalid_atom");
  const found = [];
  for (const [, entry] of xml.matchAll(/<entry\b[^>]*>([\s\S]*?)<\/entry>/g)) {
    const published = Date.parse(entry.match(/<published>([^<]+)<\/published>/)?.[1] ?? "");
    if (!(published <= now && now - published < 7 * day)) continue;
    const href = entry.match(/<link\b[^>]*\bhref=["']([^"']+)["']/)?.[1]?.replaceAll("&amp;", "&");
    if (!href || !URL.canParse(href)) continue;
    const link = new URL(href);
    const target = link.hostname === "www.google.com" && link.pathname === "/url"
      ? link.searchParams.get("url") : link.href;
    if (!target || !URL.canParse(target)) continue;
    const url = new URL(target);
    if (!["https://www.reddit.com","https://reddit.com"].includes(url.origin)) continue;
    const match = url.pathname.match(/^\/r\/(startups|sideprojects?|smallbusiness|entrepreneur|saas|indiehackers|buildinpublic|startup|microsaas|entrepreneurridealong)\/comments\/([a-z0-9]{5,12})\/([a-z0-9_]{4,160})\/?$/i);
    if (!match) continue;
    const slug = match[3].toLowerCase();
    // Match explicit invitations only, never advice about how to promote.
    if (!/^(?:(?:monthly|weekly|daily|official|sunday|monday|friday|saturday|megathread|thread)_)*(?:share|promote|drop|show_off)_your_(?:startup|side_project|business|project|saas|app|product)s?(?:_|$)/.test(slug)) continue;
    if (/(?:paid|only|closed|expired|giveaway|discount|roast|podcast|beta_testers|newsletter|video|ads?|agency|pitch_deck|design_services|ask_me|without|dont|not)_|_closed$/.test(slug)) continue;
    found.push({ path: url.pathname.replace(/\/?$/, "/"), published });
  }
  return found;
}

export function collect(entries:Candidate[], now:number):Candidate[] {
  const unique = new Map<string,Candidate>();
  for (const entry of entries.sort((a,b)=>b.published-a.published)) {
    const id = entry.path.split("/")[4];
    if (now - entry.published < 7*day && !unique.has(id)) unique.set(id, entry);
  }
  return [...unique.values()].slice(0,16);
}

async function persist(matches:Candidate[]) {
  await writeFile("pending.tmp", JSON.stringify(matches), {mode:0o600});
  await rename("pending.tmp", "pending.json");
}

async function run() {
  const feeds = (await readFile("feeds","utf8")).trim().split(/\s+/);
  if (feeds.length>5 || !feeds.every(url=>feedPattern.test(url))) throw Error("invalid_config");
  const backlog = JSON.parse(await readFile("pending.json","utf8").catch(e=>{
    if (e.code === "ENOENT") return "[]";
    throw e;
  }));
  let ok = 0;
  for (const url of feeds) {
    try {
      const res = await fetch(url,{redirect:"error",signal:AbortSignal.timeout(20000)});
      if (!res.ok) throw Error();
      const xml = await res.text();
      if (xml.length>2000000) throw Error();
      backlog.push(...invitations(xml,Date.now()));
      ok++;
    } catch { console.warn("Feed unavailable"); }
  }
  const matches = collect(backlog,Date.now());
  await persist(matches);
  const payload = JSON.stringify({at:Date.now(), feeds:ok, total:feeds.length, matches});
  const signature = sign(null,Buffer.from("ezjobs-reddit-v1\n"+payload),await readFile("signer.pem")).toString("base64url");
  const res = await fetch(endpoint,{method:"POST",redirect:"error",signal:AbortSignal.timeout(48000),
    headers:{"content-type":"application/json","x-reddit-signature":signature},body:JSON.stringify({payload})});
  console.log(new Date().toISOString(),"feeds",ok,"matches",matches.length,"HTTP",res.status);
  if (!res.ok) throw Error("delivery");
  const receipt = await res.json() as {accepted:boolean; queued:number; defer:boolean};
  if (receipt.accepted !== true || !Number.isInteger(receipt.queued)) throw Error("receipt");
  console.log("Queued",receipt.queued);
  if (!receipt.defer) await persist([]);
  if (ok !== feeds.length) throw Error("incomplete");
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) run().catch(()=>{console.error("Incomplete run. Retaining pending results.");process.exitCode=1;});
