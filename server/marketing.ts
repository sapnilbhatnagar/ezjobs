import { gzipSync, gunzipSync } from "node:zlib";
import { type DailyReport, type Proposal, publicLink, site, threadId } from "../shared/marketing.ts";
import { directoryChanges } from "./indexNow.ts";
import { serviceRpc } from "./serviceRpc.ts";
import { readMarketingSnapshot, saveMarketingSnapshot } from "./worldStorage.ts";

export function validateDraft(p: Proposal) {
  if (!p || typeof p.body !== "string" || !p.body.trim() || !publicLink(p.destination) || !publicLink(p.evidence) ||
      !["Reddit","LinkedIn","Outreach","Article"].includes(p.channel) ||
      (p.channel === "Reddit" && (threadId(p) ? p.id !== "thread-"+threadId(p) : !/^https:\/\/www\.reddit\.com\/r\/[a-zA-Z0-9_]+\/submit\/$/.test(p.destination))) ||
      (p.visual && [p.visual.label,p.visual.value,p.visual.caption,p.visual.date].some(x => typeof x !== "string" || x.length>85)))
    throw Error("Invalid marketing suggestion");
}

export async function propose(items: Proposal[], report?: DailyReport) {
  items.forEach(validateDraft);
  return serviceRpc<number>("ezjobs_marketing_propose", {p_items:items, p_report:report ?? null});
}

export function socialDraft(report: DailyReport, now: Date): Proposal[] {
  if (!report.topics.length) return [];
  const day = now.toISOString().slice(0,10);
  const topic = report.topics[Math.floor(now.getTime()/86400000) % report.topics.length];
  const {path, term, count, employers} = topic;
  const date = now.toLocaleDateString("en-GB",{day:"numeric",month:"long",year:"numeric",timeZone:"UTC"});
  const tip = path.includes("/remote/") ? "Check where the employer can hire before you apply. A remote label can still mean one country or time zone."
    : path.endsWith("/hybrid") ? "Ask which office you’d travel to, how often and whether training has a different schedule."
    : "Compare the employer’s posting date with the date you first saw the job. On EzJobs, Spotted means the first time we found it.";
  const url = site + path;
  return [{
    id: "collection-" + day, channel:"LinkedIn", target: "Job seekers",
    destination:"https://www.linkedin.com/feed/", evidence:url,
    title: count.toLocaleString("en-GB") + " " + term,
    reason: "Today’s Directory check found " + count + " roles across " + employers + " employers. This targets people searching for “" + term + "”.",
    body: `Looking for ${term}? On ${date}, I counted ${count.toLocaleString("en-GB")} listings across ${employers.toLocaleString("en-GB")} employers on EzJobs, the job board I run. We included roles posted or first spotted in the past 21 days.\n\n${tip}\n\nYou can preview all the roles for free. Some application links require a paid pass.\n\n${url}?utm_source=linkedin&utm_medium=social&utm_campaign=jobs_${day}`,
    visual: {label:term, value:count.toLocaleString("en-GB"), caption:employers.toLocaleString("en-GB") + " employers · 21 days", date},
  }];
}

// Only the existing verified main-branch workflow can replace the checkpoint.
export async function marketingRun(body?: Record<string,unknown>) {
  if (!body) {
    const snapshot = await readMarketingSnapshot();
    if (!snapshot) throw Error("Seed the accepted snapshot first");
    return { snapshot: snapshot.toString("base64") };
  }
  if (typeof body.snapshot === "string") {
    const data = Buffer.from(body.snapshot,"base64");
    if (data.length>2900000) throw Error("Oversized checkpoint");
    const urls = JSON.parse(gunzipSync(data,{maxOutputLength:16000000}).toString());
    if (!Array.isArray(urls)) throw Error("Invalid checkpoint");
    directoryChanges([],urls);
    await saveMarketingSnapshot(gzipSync(JSON.stringify(urls)));
    return {saved:true};
  }
  const report = body.report as DailyReport;
  if (!Array.isArray(report?.topics) || report.topics.length>10 ||
      !Array.isArray(report.problems) || !Array.isArray(report.checked) ||
      report.topics.some(t=>!/^\/jobs\/[a-z0-9/-]+$/.test(t.path) || !/^[\w -]{4,100}$/.test(t.term) ||
        !Number.isInteger(t.count) || !Number.isInteger(t.employers) || t.employers<3 || t.employers>t.count))
    throw Error("Invalid marketing report");
  return { queued:await propose(socialDraft(report,new Date()),report) };
}
