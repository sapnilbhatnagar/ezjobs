import { useEffect, useRef, useState } from "react";
import { Activity, MessageCircle, RefreshCw, Search } from "lucide-react";
import { getBackend } from "../lib/backend";
import { pilotPaths } from "../../shared/searchPilot";
import { checkPage } from "../lib/checkPilot";
import type { Growth } from "../../server/growth";

const number = (n: number) => n.toLocaleString("en-GB");
const draft = "https://github.com/sapnilbhatnagar/ezjobs/blob/main/docs/reddit-launch.md";
const labels: Record<string,string> = {
  "london": "London", "new-york": "New York", "san-francisco": "San Francisco",
};
type Channel = Extract<Growth["analytics"], {status:"connected"}>["channels"][number];

function Traffic({ data, max }: { data: Channel; max: number }) {
  const views = data.daily.reduce((n,d) => n + d.views, 0);
  const unknown = views - data.tags - data.referrers - data.both;
  return <>
    <div className="growth-traffic">
      <div><strong>{number(data.visitors)}</strong> visitors<br/>{number(views)} page views</div>
      <div className="growth-chart">
        <div className="growth-bars" role="img" aria-label={data.daily.map(d => d.date + " " + d.views + " views").join(", ")}>
          {data.daily.map(d => <span key={d.date} title={d.date + " · " + number(d.views) + " views"}>
            <i style={{ height: (100*d.views/max) + "%" }} />
          </span>)}
        </div>
        <div><span>{new Date(data.daily[0].date).toLocaleDateString("en-GB",{day:"numeric",month:"short",timeZone:"UTC"})}</span><span>Today</span></div>
      </div>
    </div>
    <dl className="growth-metrics">
      {([["Previews",data.previews],["Saves",data.saves],["Checkouts",data.checkouts],["Paid returns",data.payments]] as const)
        .map(([key,n]) => <div key={key}><dt>{key}</dt><dd>{number(n)}</dd></div>)}
    </dl>
    <details><summary>How visits were attributed</summary>
      <p>Page views by evidence · Tag only {data.tags} · Referrer only {data.referrers} · Both {data.both} · Unknown {unknown}</p>
      <ul className="growth-days">{data.daily.map(d => <li key={d.date}>{d.date} · {number(d.views)}</li>)}</ul>
    </details>
  </>;
}

export default function AdminGrowth() {
  const panel = useRef<HTMLElement>(null);
  const [data,setData] = useState<Growth>();
  const [pages,setPages] = useState<Awaited<ReturnType<typeof checkPage>>[]>();
  const [loading,setLoading] = useState(false);
  const [error,setError] = useState(false);
  const [revision,setRevision] = useState(0);
  useEffect(() => {
    const element = panel.current!;
    if (revision === 0 && location.hash === "#growth") element.scrollIntoView({behavior:"instant"});
    let visible = false, last = 0;
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      if (!visible || document.hidden || Date.now()-last < 900000) return;
      last = Date.now();
      setLoading(true);
      setError(false);
      // Let one cold page populate the shared snapshot before reading more.
      const checks = (async () => {
        const results = [];
        for (const path of pilotPaths) {
          if (signal.aborted) return;
          const page = await checkPage(path, signal);
          results.push(page);
          if (page.status === null || page.status >= 500) break;
        }
        if (!signal.aborted) setPages(results);
      })();
      try {
        const {auth} = await getBackend();
        const token = (await auth.getSession()).data.session?.access_token;
        if (!token) throw Error();
        const res = await fetch("/api/admin?view=growth", { signal, headers: { Authorization: "Bearer " + token } });
        if (!res.ok) throw Error();
        const next = await res.json();
        if (!signal.aborted) setData(next);
      } catch {
        if (!signal.aborted) setError(true);
      } finally {
        await checks;
        if (!signal.aborted) setLoading(false);
      }
    }
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; void load(); });
    observer.observe(element);
    document.addEventListener("visibilitychange", load);
    const timer = setInterval(load,60000);
    return () => {
      controller.abort();
      clearInterval(timer);
      observer.disconnect();
      document.removeEventListener("visibilitychange",load);
    };
  },[revision]);

  const analytics = data?.analytics;
  const channels = analytics?.status === "connected" ? analytics.channels : [];
  const max = Math.max(1,...channels.flatMap(c => c.daily.map(d => d.views)));
  const passed = pages?.filter(p => p.roles !== null).length;
  return <section ref={panel} className="admin-card growth" id="growth" aria-labelledby="growth-heading">
    <div className="admin-card-head">
      <div><h2 id="growth-heading"><Activity size={21}/> Reddit &amp; ChatGPT</h2>
        <p>Last 14 days including today · UTC · Refreshes every 15 minutes while visible</p>
      </div>
      <div className="growth-controls">
        <span aria-live="polite">{loading ? "Checking" : data ? "Updated " + new Date(data.checkedAt).toLocaleString("en-GB",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit",timeZone:"UTC"}) : ""}</span>
        <button disabled={loading} onClick={() => setRevision(n=>n+1)}><RefreshCw size={14}/> Refresh</button>
      </div>
    </div>
    {error && <p role="alert">Refresh failed. {data ? "Showing the last successful check." : "Check your admin session and retry."}</p>}
    {analytics && analytics.status !== "connected" && <p className="growth-note" role="status">
      {analytics.status === "disconnected" ? "PostHog read access is not connected." : "PostHog could not return traffic data."} Visitor and checkout counts are unavailable.
    </p>}
    <div className="growth-pair">
      {(["reddit","chatgpt"] as const).map(source => {
        const reddit = source === "reddit";
        const channel = channels.find(c=>c.source===source);
        return <article key={source}>
          <div className="growth-channel">
            <h3>{reddit ? <MessageCircle size={19}/> : <Search size={19}/>}{reddit ? "Reddit" : "ChatGPT Search"}</h3>
            <span>{reddit ? "Drafts prepared" : !pages ? "Pilot pages" : passed + " of " + pilotPaths.length + " pages ready"}</span>
          </div>
          {channel && <Traffic data={channel} max={max}/>}
          {reddit ? <>
            <p>r/SideProject post and JobSearchHacks submission await approval. No automated posting or messaging.</p>
            <a href={draft} target="_blank" rel="noreferrer">Review Reddit drafts</a>
          </> : <>
            <p>Checks public pages for a title count, canonical URL and job links. ChatGPT citations and crawler visits are unverified.</p>
            <a href="#growth-pages">Inspect search pages</a>
          </>}
        </article>;
      })}
    </div>
    <p>Consented traffic only. Visitors count distinct IDs. Other figures count events. Paid returns count verified payments when the buyer returns to EzJobs. Buyers who close checkout after paying may be missing.</p>
    <div className="growth-pair growth-bottom">
      <div id="growth-pages"><h3>Search page checks</h3>
        {pages ? pages.map(p=>{
          const [, , , city, team] = p.path.split("/");
          return <a key={p.path} className="growth-page" href={p.path} target="_blank" rel="noreferrer">
            <span>{labels[city]} · {team[0].toUpperCase()+team.slice(1)}</span>
            <b>{p.roles !== null ? number(p.roles)+" jobs" : !p.status ? "No response" : p.status===200 ? "Check content" : "HTTP "+p.status}</b>
          </a>;
        }) : <p>Page checks pending</p>}
        {pages && pages.length < pilotPaths.length && <p>Paused after a failed request. {pilotPaths.length - pages.length} pages unchecked.</p>}
      </div>
      <div><h3>Work log · 18 Dec 2026</h3>
        <ol className="growth-log">
          <li><b>Reddit</b> Reviewed six communities and prepared two drafts using 586 UK listings.</li>
          <li><b>Attribution</b> Tested campaign tags and browser referrals through to job previews.</li>
          <li><b>Search</b> Published five pilot pages. The crawl reached 6,500 sitemap URLs with no missing links.</li>
        </ol>
        <p>Release notes are updated with deployments. External post status is recorded manually.</p>
      </div>
    </div>
  </section>;
}
