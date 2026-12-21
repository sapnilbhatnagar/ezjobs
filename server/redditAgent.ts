import { createPublicKey, verify, type KeyObject } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import { json, readObject } from "./http.ts";
import { propose } from "./marketing.ts";
import { serviceRpc } from "./serviceRpc.ts";
import { saveRedditCheck } from "./worldStorage.ts";
import { threadId, type Marketing, type Proposal } from "../shared/marketing.ts";

// Public verification key only. The sandbox generates and keeps the signing key.
// This identity can submit candidates but cannot read the queue or make decisions.
const agentKey = createPublicKey({
  format: "jwk",
  key: { kty:"OKP", crv:"Ed25519", x: Buffer.from(
    "6d3fd0fb5e2061df73ea886579c41b0c54e6b2da2baaf07d8d458b22534674ae","hex"
  ).toString("base64url") },
});
type Match = {path:string; published:number};
type Scan = { at:number; feeds:number; total:number; matches:Match[] };
const day = 86400000;
const pattern = /^\/r\/(startups|sideprojects?|smallbusiness|entrepreneur|saas|indiehackers|buildinpublic|startup|microsaas|entrepreneurridealong)\/comments\/([a-z0-9]{5,12})\/([a-z0-9_]{4,160})\/$/i;

export function authenticateScan(payload:unknown, signature:unknown, now:number, key:KeyObject=agentKey): Scan | null {
  if (typeof payload !== "string" || typeof signature !== "string" || !/^[\w-]{86}$/.test(signature) ||
      !verify(null, Buffer.from("ezjobs-reddit-v1\n"+payload), key, Buffer.from(signature,"base64url"))) return null;
  const scan: Scan = JSON.parse(payload);
  if (!Number.isSafeInteger(scan.at) || Math.abs(scan.at-now)>300000 ||
      !Number.isInteger(scan.feeds) || !Number.isInteger(scan.total) ||
      scan.total<1 || scan.total>5 || scan.feeds<0 || scan.feeds>scan.total ||
      !Array.isArray(scan.matches) || scan.matches.length>16 ||
      !scan.matches.every(m => m && typeof m.path==="string" && pattern.test(m.path) &&
        /(?:^|_)(share|promote|drop|show_off)_your_(startup|side_project|business|project|saas|app|product)s?(_|$)/i.test(m.path.split("/")[5]) &&
        Number.isSafeInteger(m.published) && m.published<=scan.at && scan.at-m.published<7*day)) return null;
  return scan;
}

export function draftReplies(scan:Scan, data:Marketing) {
  const prior = data.items.filter(i=>threadId(i));
  const slots = Math.min(2,4-prior.filter(i=>i.status==="pending").length);
  const used = new Set(prior.filter(i=>scan.at-Date.parse(i.created)<14*day).map(i=>i.target.toLowerCase()));
  const bodies = new Set(prior.map(i=>i.body));
  const ids = new Set(prior.map(i=>i.id));
  const drafts:Proposal[] = [];
  const latest = data.days[0];
  const topics = latest && scan.at-Date.parse(latest.checked)<36*3600000 ? latest.report.topics : [];
  const date = (ms:number)=>new Date(ms).toLocaleDateString("en-GB",{timeZone:"UTC",day:"numeric",month:"long",year:"numeric"});
  for (const m of scan.matches) {
    if (drafts.length>=slots) break;
    const [,community,post,slug] = pattern.exec(m.path)!;
    const id = "thread-"+post.toLowerCase();
    const target = "r/"+community;
    if (ids.has(id) || used.has(target.toLowerCase())) continue;
    used.add(target.toLowerCase());
    ids.add(id);
    const topic = topics.length ? topics[(parseInt(post.slice(-4),36)+drafts.length)%topics.length] : undefined;
    const destination = "https://www.reddit.com/"+target+"/comments/"+post.toLowerCase()+"/";
    const feedback = /feedback|review|try_it|test_it/i.test(slug);
    const intro = feedback
      ? "I’m building EzJobs. If you have a minute, try finding a job you could commute to twice a week. Where did you have to guess?"
      : /business/i.test(slug)
      ? "I run EzJobs, a job board that links vacancies back to employers’ own careers pages. People can browse for free. Some application links need a paid pass."
      : "I built EzJobs because two roles listed in the same city can mean very different commutes. You can search by area, see roles on a map and track applications in one place.";
    const detail = topic
      ? "On "+date(Date.parse(latest.checked))+", our 21-day search for “"+topic.term+"” showed "+topic.count.toLocaleString("en-GB")+" roles across "+topic.employers.toLocaleString("en-GB")+" employers."
      : "One detail I care about is the date. When we can’t verify when an employer posted a role, we label the first time we saw it as “Spotted”.";
    const question = feedback ? "" : topic?.path.includes("/remote/")
      ? "\n\nWhen you look for remote work, which location restrictions are hardest to spot?"
      : topic ? "\n\nWhich would you check first, the commute or how many days you’d need to go in?"
      : "\n\nWould you still open a listing if that was the only date available?";
    const body = intro+"\n\n"+detail+question;
    if (bodies.has(body)) continue;
    bodies.add(body);
    drafts.push({
      channel:"Reddit",id,target,destination,evidence:destination,
      title: feedback ? "Ask for feedback on finding a local job" : "Introduce EzJobs in the "+target+" invitation",
      reason:"Google Alerts surfaced this invitation on "+date(m.published)+". Its link suggests project sharing. Check the date, required format, eligibility and rules before replying.",
      body,
      visual:topic ? {value:topic.count.toLocaleString("en-GB"), label:topic.term,
        caption:topic.employers.toLocaleString("en-GB")+" employers · 21 days", date:date(Date.parse(latest.checked))} : null,
    });
  }
  return { drafts, defer:slots<=0 || drafts.length>=slots };
}

export async function redditScan(req:IncomingMessage,res:ServerResponse) {
  const signature = req.headers["x-reddit-signature"];
  if (req.method!=="POST" || !signature || process.env.VERCEL_ENV!=="production")
    return json(res,401,{error:"Not authorised"});
  const scan = await readObject(req,8192).then(b=>authenticateScan(b.payload,signature,Date.now())).catch(()=>null);
  if (!scan) return json(res,401,{error:"Not authorised"});
  try {
    const {drafts,defer} = scan.matches.length
      ? draftReplies(scan, await serviceRpc<Marketing>("ezjobs_marketing_list",{},9000))
      : {drafts:[],defer:false};
    const queued = drafts.length ? await propose(drafts) : 0;
    await saveRedditCheck({checked:new Date(scan.at).toISOString(), feeds:scan.feeds,total:scan.total,matches:scan.matches.length,queued});
    return json(res,200,{accepted:true,queued,defer});
  } catch {
    return json(res,503,{error:"Retry delivery"});
  }
}
