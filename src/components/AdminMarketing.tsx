import MarketingQueue from "./MarketingQueue";
import type { Growth } from "../../server/growth";
import { useState } from "react";
import { PRICING } from "../lib/accessRules";
import { useAuth } from "../lib/Auth";
import { getBackend } from "../lib/backend";
import { guidePaths } from "../../shared/analytics";
import { pilotPaths } from "../../shared/searchPilot";
import { studyPath, studyTitle } from "../../shared/workPatterns";

const site = "https://www.ezjobs.company";
const study = site + studyPath;
const redditLink = study + "?utm_source=reddit&utm_medium=social&utm_campaign=sideproject_uk_workplace";
const campaigns = {
  reddit: {
    name: "Reddit",
    heading: "r/SideProject",
    title: "I built a job board. What should a remote filter do with 663 unlabelled jobs?",
    body: `I’m the founder of EzJobs. I checked our seven-day UK search on 21 December 2026. Out of 1,448 listings, we had 175 labelled remote, 455 hybrid, 155 on-site and 663 with no work pattern recorded.

A missing label can mean our parser missed something. I’ve already caught it reading a remote flag and skipping a separate hybrid flag. I still don’t know how many of those 663 jobs could be done from home.

If you’re looking now, try your search again without the filter and look for “days a week” or “commutable” in the description.

Would you want a separate “work pattern unknown” filter, or a second section under remote results? I’m worried mixing them would waste people’s time.`,
    link: redditLink,
    action: "Open Reddit composer",
    destination: "https://www.reddit.com/r/SideProject/submit/?type=TEXT",
    guidance: "Read recent feedback posts and check current rules and flair. Disclose your role. Add the study link only if permitted. Skip duplicate posts, unsolicited messages and vote requests.",
    resources: [
      ["Sign in on Reddit", "https://www.reddit.com/login/"],
      ["Community and rules", "https://www.reddit.com/r/SideProject/"],
      ["Find recent discussions", "https://www.reddit.com/r/SideProject/search/?q=job%20board&restrict_sr=1&sort=new"],
      ["Reddit spam policy", "https://support.reddithelp.com/hc/en-us/articles/360043504051-Spam"],
    ],
  },
  directory: {
    name: "JobSearchHacks",
    heading: "Job board submission",
    title: "EzJobs",
    body: `I’m the founder of EzJobs. It brings together vacancies from employer career pages. Search up to 45 days of jobs by location, team and work pattern. Preview every role for free, explore employers on a map and track applications. Some application links are free. Others require a paid pass. The £${PRICING[0].price.toFixed(2)} weekly pass renews until cancelled.`,
    link: site + "/",
    action: "Open resource form",
    destination: "https://jobsearchhacks.com/submit/",
    guidance: "Check for an existing listing. Choose Job Board, disclose paid access and verify the regions you select. Use the editorial form. Keep promotions out of r/jobsearchhacks and private messages.",
    resources: [["Check job boards", "https://jobsearchhacks.com/job-boards/"], ["Review pricing", site + "/pricing"]],
  },
  careers: {
    name: "Careers advisers",
    heading: "Careers & Enterprise resource",
    title: studyTitle,
    body: "A free ten-minute activity for careers advisers. Students compare three job descriptions, highlight the wording that tells them where they would work and prepare a question for an employer. Includes a dated sample of 1,448 UK vacancies from 620 employers and explains the limits of missing location data. I’m the founder of EzJobs, which publishes the activity. The exercise is public. Some application links on the wider job board require a paid pass.",
    link: study,
    action: "Open resource form",
    destination: "https://resources.careersandenterprise.co.uk/submit-resource",
    guidance: "Review the directory’s criteria and check for an existing entry. Submit the free exercise only if it fits. Let the editors decide whether to cite it. Avoid paid placements or link exchanges.",
    resources: [["Browse resources", "https://resources.careersandenterprise.co.uk/"], ["Review exercise", study]],
  },
};
type Campaign = keyof typeof campaigns;

function Copy({ value, label }: { value: string; label: string }) {
  const [message, setMessage] = useState("");
  return <button type="button" disabled={!value.trim()} onClick={async () => {
    try {
      await navigator.clipboard.writeText(value);
      setMessage("Copied " + label);
    } catch {
      setMessage("Select and copy manually");
    }
    window.setTimeout(() => setMessage(""), 2400);
  }} aria-live="polite">{message || "Copy " + label}</button>;
}

function CampaignEditor({ id }: { id: Campaign }) {
  const { user } = useAuth();
  const item = campaigns[id];
  const storageKey = "ezjobs.marketing.v1." + user?.id + "." + id;
  const [warning, setWarning] = useState("");
  const [draft, setDraft] = useState(() => {
    const initial = { title: item.title, body: item.body, stage: "Draft", url: "", notes: "", date: "" };
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || "null");
      if (saved && Object.keys(initial).every(k => typeof saved[k] === "string")) return { ...initial, ...saved } as typeof initial;
    } catch { /* Storage may be unavailable. Keep the editor usable. */ }
    return initial;
  });
  function update(patch: Partial<typeof draft>) {
    const next = { ...draft, ...patch };
    setDraft(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      setWarning("");
    } catch {
      setWarning("Could not save changes. Copy your work before leaving.");
    }
  }
  return <div className="monitor-grid marketing">
    <section className="admin-card">
      <div className="panel-title"><h2>{item.heading}</h2><span>{draft.stage}</span></div>
      <label>{id === "reddit" ? "Post title" : "Resource name"}
        <input maxLength={id === "reddit" ? 300 : 140} value={draft.title} onChange={e => update({ title: e.target.value })} />
      </label>
      <label>{id === "reddit" ? "Founder post" : "Description"}
        <textarea rows={id === "reddit" ? 14 : 7} maxLength={id === "reddit" ? 10000 : 1200}
          value={draft.body} onChange={e => update({ body: e.target.value })} />
      </label>
      <div className="admin-tools">
        <Copy value={draft.title} label="title" /><Copy value={draft.body} label="text" />
        <a className="marketing-primary" href={item.destination} target="_blank" rel="noreferrer">{item.action}</a>
      </div>
      <label>{id === "reddit" ? "Optional campaign link" : "Resource URL"}
        <input readOnly value={item.link} onFocus={e => e.currentTarget.select()} />
      </label>
      <div className="admin-tools"><Copy value={item.link} label="link" />
        <a className="admin-action" href={id === "directory" ? "/" : studyPath} target="_blank" rel="noreferrer">Preview without tracking tag</a>
      </div>
      <p>Review and paste on the destination site. Opening it sends no draft or login details.</p>
    </section>
    <div className="marketing-side">
      <section className="admin-card">
        <h2>Before you share</h2>
        <p>{item.guidance}</p>
        {id !== "directory" && <a className="admin-action" href="/guide-assets/uk-work-patterns.png" download>Download UK chart</a>}
        {item.resources.map(([name, href]) => <a className="admin-action" key={href} href={href} target="_blank" rel="noreferrer">{name}</a>)}
      </section>
      <section className="admin-card">
        <h2>Follow-up</h2>
        <div className="marketing-fields">
          <label>Status<select value={draft.stage} onChange={e => update({stage: e.target.value})}>
            {["Draft", "In review", "Submitted", "Published", "Declined", "Removed"].map(s => <option key={s}>{s}</option>)}
          </select></label>
          <label>Review date<input type="date" value={draft.date} onChange={e => update({date: e.target.value})} /></label>
        </div>
        <label>Public post or listing URL<input type="url" maxLength={500} value={draft.url} onChange={e => update({url: e.target.value})} /></label>
        <label>Results and next steps<textarea rows={3} maxLength={1200} value={draft.notes} onChange={e => update({ notes: e.target.value })} /></label>
        <p>{id === "reddit" ? "Compare post views with consented visits after 24 hours and seven days." : "Record the referring page once the editorial link is live. Check referring domains in Search Console."}</p>
        <a className="admin-action" href={id === "reddit" ? "#reddit" : "#growth-pages"}>{id === "reddit" ? "Reddit traffic" : "Landing page activity"}</a>
      </section>
      {warning && <p role="alert">{warning}</p>}
    </div>
  </div>;
}

export default function AdminMarketing({analytics}:{analytics?:Growth["analytics"]}) {
  const [previous,showPrevious]=useState(false);
  const [selected, select] = useState<Campaign>("reddit");
  return <>
    <MarketingQueue analytics={analytics}/>
    <div className="monitor-controls">
      <button aria-expanded={previous} onClick={()=>showPrevious(!previous)}>{previous ? "Hide" : "Show"} previous browser drafts</button>
    </div>
    {previous && <>
    <div className="monitor-controls">
      <div className="admin-segment" role="group" aria-label="Outreach channel">
        {(Object.keys(campaigns) as Campaign[]).map(id =>
          <button key={id} aria-pressed={selected === id} onClick={() => select(id)}>{campaigns[id].name}</button>)}
      </div>
      <span>Drafts and follow-up notes stay in this browser. Keep personal details out.</span>
    </div>
    <CampaignEditor id={selected} key={selected} />
    </>}
    <section className="admin-card panel-title">
      <h2>Search visibility</h2>
      <div className="admin-tools"><a className="admin-action" href="#google">Google indexing</a>
        <a className="admin-action" href="#bing">Bing and IndexNow</a>
        <a className="admin-action" href="#growth-pages">Search pages</a></div>
    </section>
  </>;
}

export function SearchTools({ bing, consoleLink }: { bing: boolean; consoleLink: string }) {
  const [path, select] = useState(studyPath);
  const [result, setResult] = useState("");
  const [busy, setBusy] = useState(false);
  const url = site + path;
  async function notify() {
    setBusy(true);
    setResult("");
    try {
      const { auth } = await getBackend();
      const token = (await auth.getSession()).data.session?.access_token;
      if (!token) throw Error();
      const res = await fetch("/api/admin?view=indexnow", {
        method: "POST", headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
        body: JSON.stringify({ path }), signal: AbortSignal.timeout(20000),
      });
      const data = await res.json();
      if (!res.ok || ![200, 202].includes(data.status)) throw Error();
      setResult(data.status === 202 ? "IndexNow received the URL. Key verification is pending." : "IndexNow received the URL. Check indexing in Bing Webmaster Tools.");
    } catch {
      setResult("Submission unconfirmed. Check your admin session, public page and IndexNow status before retrying.");
    } finally {
      setBusy(false);
    }
  }
  return <section className="admin-card marketing">
    <div className="panel-title"><h2>URL inspection</h2>
      <a className="admin-action" href={consoleLink} target="_blank" rel="noreferrer">{bing ? "Bing Webmaster Tools" : "Google Search Console"}</a>
    </div>
    <p>Copy a URL into URL Inspection. Compare the last crawl, index status and selected canonical with the public page.
      {bing ? " Notify IndexNow only after publishing or materially updating a page. Receipt does not guarantee indexing." :
        " For a new or updated page, run the live test and request indexing in Search Console."}</p>
    <label>Public EzJobs URL<select value={path} disabled={busy} onChange={e => { select(e.target.value); setResult(""); }}>
      {["/", "/jobs", "/map", "/about", "/auto-apply", "/pricing", "/guides", ...guidePaths, ...pilotPaths].map(p => <option key={p} value={p}>{site + p}</option>)}
    </select></label>
    <div className="admin-tools">
      <Copy key={url} label="URL" value={url} />
      {bing && <button className="marketing-primary" disabled={busy || result.startsWith("IndexNow received")} onClick={notify}>{busy ? "Checking page" : "Notify IndexNow"}</button>}
      <a className="admin-action" href={path} target="_blank" rel="noreferrer">View page</a>
      <a className="admin-action" href="/sitemap.xml" target="_blank" rel="noreferrer">Main sitemap</a>
      <a className="admin-action" href="/jobs-sitemap.xml" target="_blank" rel="noreferrer">Jobs sitemap</a>
      <a className="admin-action" href="#growth-pages">Check search pages</a>
    </div>
    <p role="status">{result}</p>
  </section>;
}
