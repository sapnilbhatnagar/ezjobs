import { useEffect, useState } from "react";
import { rpc } from "../lib/backend";
import { composer, threadId, publicLink, type Marketing, type Review } from "../../shared/marketing";
import PostGraphic from "./PostGraphic";
import type { Growth } from "../../server/growth";

type Segment = "pending" | "approved" | "history";
const labels = {pending:"Needs review",approved:"Approved",history:"History"};
const groups = (s: Review["status"]): Segment => s==="skipped" || s==="published" ? "history" : s;
const date = (s:string) => new Date(s).toLocaleString("en-GB",{day:"numeric",month:"short",timeZone:"UTC",hour:"2-digit",minute:"2-digit"});
const number = (n:number) => n.toLocaleString("en-GB");

function Preview({item, changed}:{item:Review; changed:(item:Review)=>void}) {
  const [body,setBody]=useState(item.body);
  const [title,setTitle]=useState(item.title);
  const [url,setUrl]=useState("");
  const [edit,setEdit]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [copied,setCopied]=useState("");
  const reddit=item.channel==="Reddit";
  const thread=threadId(item);
  const [checked,confirmRules]=useState(false);
  const ready=item.status==="approved";
  const destination=reddit?"Reddit":item.channel==="LinkedIn" || item.channel==="Article"?"LinkedIn":item.target;
  const pending=item.status==="pending";
  async function decide(status:Review["status"]) {
    if(thread && status==="approved" && !checked) return;
    if(thread && status==="published" && !new RegExp("^https://www[.]reddit[.]com/"+item.target+"/comments/"+thread+"/[a-zA-Z0-9_-]+/[a-z0-9]+/?$","i").test(url.split("?")[0])) return setError("Paste the full www.reddit.com permalink for your reply in this thread.");
    if(status==="published" && url && !publicLink(url)) return setError("Use a public HTTPS link.");
    if (title.trim().length<4 || body.trim().length<20) return setError("Add a title and at least 20 characters of text.");
    // Open a blank tab during the click. Send the reviewed content to Reddit
    // only after the server accepts this exact version. Blocked popups fall
    // back to the link in Approved.
    const tab=status==="approved" ? window.open("about:blank","_blank") : null;
    if (tab) tab.opener=null;
    setBusy(true);
    setError("");
    try {
      const updated=await rpc<Review>("ezjobs_admin_marketing_review",{
        p_id:item.id,p_revision:item.revision,p_status:status,p_title:title,p_body:body,p_result:url||null,
      });
      setEdit(false);
      changed(updated);
      if(tab && !tab.closed && updated.status==="approved") tab.location.replace(composer(updated));
    } catch { tab?.close(); setError("Decision not saved. Refresh to check for a newer version or sign in again."); }
    finally { setBusy(false); }
  }
  async function copy() {
    try { await navigator.clipboard.writeText(body); setCopied("Text copied"); }
    catch { setCopied("Select the text and copy manually"); }
  }
  return <section className="admin-card review-post">
    <div className="panel-title"><span>{item.channel} · {item.target}</span><span>{date(item.created)} UTC</span></div>
    <h2>{item.title}</h2>
    <p>{item.reason}{" "}<a className="admin-action" target="_blank" rel="noreferrer" href={item.evidence}>Source</a></p>
    {reddit && <p>Check the <a href={"https://www.reddit.com/"+item.target+"/"} className="admin-action" target="_blank" rel="noreferrer">community rules</a> before sharing. Attach an image only where allowed.</p>}
    {thread && <div className="admin-tools">
      <a className="admin-action" href={item.destination} target="_blank" rel="noreferrer">Read thread</a>
      <a className="admin-action" href={"https://www.reddit.com/"+item.target+"/about/rules/"} target="_blank" rel="noreferrer">Read rules</a>
      {pending && <label><input type="checkbox" checked={checked} onChange={e=>confirmRules(e.target.checked)}/> This thread is open and allows this reply</label>}
    </div>}
    {pending && <p>{thread ? "Approval opens the discussion. Copy your reply from Approved and paste it in the thread." : reddit ? "Approval sends this draft to Reddit’s composer. You make the final post." : "Approval opens "+destination+". Copy the text and finish there."}</p>}
    {ready && <p>{thread ? "Copy your reply, post it on Reddit, then record the full comment link." : reddit ? "If Reddit leaves the composer blank, copy the approved title and text here." :
      "Copy the approved text and open the destination to finish. Keep a public link once it appears."}</p>}
    <div className="admin-tools">
      {pending && <>
        <button disabled={busy || (!!thread && !checked)} className="marketing-primary" onClick={()=>decide("approved")}>Approve{edit ? " edits" : ""} and open {reddit ? "Reddit" : item.channel==="Outreach" ? "form" : "LinkedIn"}</button>
        {edit ? <button disabled={busy} onClick={()=>decide("pending")}>Save draft</button> :
          <button disabled={busy} onClick={()=>setEdit(true)}>Edit</button>}
        {edit && <button disabled={busy} onClick={()=>{setBody(item.body);setTitle(item.title);setEdit(false);}}>Cancel edit</button>}
        {!edit && <button disabled={busy} onClick={()=>decide("skipped")}>Skip</button>}
      </>}
      {ready && <>
        <a href={composer(item)} target="_blank" rel="noreferrer" className="marketing-primary">
          {thread ? "Open discussion" : reddit ? "Open Reddit composer" : item.channel==="LinkedIn" ? "Open LinkedIn" : "Open destination"}</a>
        {!thread && <button onClick={async()=>{try{await navigator.clipboard.writeText(title);setCopied("Title copied");}catch{setCopied("Select the title manually");}}}>Copy title</button>}
        <button onClick={copy}>{thread ? "Copy reply" : "Copy text"}</button><span role="status">{copied}</span>
      </>}
      {(ready || item.status==="skipped") && <button disabled={busy} onClick={()=>decide("pending")}>Return to review</button>}
      {item.result && <a className="admin-action" href={item.result} target="_blank" rel="noreferrer">View published link</a>}
    </div>
    <div className="review-content">
      {item.visual && <PostGraphic id={item.id} data={item.visual}/>}
      {edit ? <div>
        <label>Title<input value={title} maxLength={300} onChange={e=>setTitle(e.target.value)}/></label>
        <label>Draft<textarea rows={10} value={body} maxLength={6000} onChange={e=>setBody(e.target.value)}/></label>
      </div> : <div className="review-copy">{body}</div>}
    </div>
    {ready && <div className="review-result">
      <label>Published URL<input type="url" placeholder="https://" value={url} maxLength={500} onChange={e=>setUrl(e.target.value)}/></label>
      <button disabled={busy || !url.trim()} onClick={()=>decide("published")}>Record publication</button>
    </div>}
    {error && <p role="alert">{error}</p>}
  </section>;
}

export function Queue({data,update}:{data:Marketing;update:(next:Marketing)=>void}) {
  const [segment,setSegment]=useState<Segment>("pending");
  const [selected,select]=useState("");
  const [notice,setNotice]=useState("");
  const list=data.items.filter(x=>groups(x.status)===segment).sort((a,b)=>Number(!!threadId(b))-Number(!!threadId(a)) || Number(b.channel==="Reddit")-Number(a.channel==="Reddit"));
  const current=list.find(x=>x.id===selected) ?? list[0];
  function changed(item:Review) {
    update({...data,items:data.items.map(x=>x.id===item.id?item:x)});
    if(item.status==="approved"){setSegment("approved"); select(item.id);}
    else if(item.status==="pending"){setSegment("pending");select(item.id);}
    else select("");
    setNotice(({approved:"Approved. Finish on the destination site.",skipped:"Skipped. Find it in History.",pending:"Draft saved.",published:"Public link recorded."})[item.status]);
  }
  return <>
    <div className="panel-title">
      <div className="admin-segment" role="group" aria-label="Filter suggestions">
        {(Object.keys(labels) as Segment[]).map(s=><button key={s} aria-pressed={segment===s} onClick={()=>{setSegment(s);select("");setNotice("");}}>
          {labels[s]} · {data.items.filter(x=>groups(x.status)===s).length}
        </button>)}
      </div>
      <span role="status">{notice}</span>
    </div>
    {current ? <div className="marketing review-layout">
      <aside className="review-options" aria-label="Suggestions">
        {list.map(item=><button key={item.id} aria-pressed={item.id===current.id} onClick={()=>{select(item.id);setNotice("");}}>
          <span>{item.channel} · {segment==="history" ? item.status : item.target}</span>
          <strong>{item.title}</strong>
        </button>)}
      </aside>
      <Preview key={current.id+"-"+current.revision} item={current} changed={changed}/>
    </div> : <section className="admin-card">
      <h2>{segment==="pending"?"Review complete":segment==="approved"?"No approved drafts":"No decisions yet"}</h2>
      <p>{segment==="pending"?"New suggestions appear here after the next run.":"Review a suggestion to move it here."}</p>
    </section>}
  </>;
}

export default function MarketingQueue({analytics,redditOnly=false,scanAt}:{analytics?:Growth["analytics"];redditOnly?:boolean;scanAt?:string|null}) {
  const [data,update]=useState<Marketing>();
  const [failed,fail]=useState(false);
  const [rev,refresh]=useState(0);
  useEffect(()=>{
    let live=true;
    fail(false);
    void rpc<Marketing>("ezjobs_admin_marketing").then(d=>{if(live) update(d);}).catch(()=>{if(live) fail(true);});
    return ()=>{live=false;};
  },[rev,scanAt]);
  const last=redditOnly ? undefined : data?.days[0], report=last?.report;
  const channels=analytics?.status==="connected" ? analytics.channels : [];
  const visits=(key:string)=>channels.find(c=>c.source===key)?.visitors;
  const show=(n?:number|null)=>n==null?(analytics?"Unavailable":"Loading"):number(n);
  return <>
    <div className="monitor-controls">
      <span>{redditOnly ? "Google Alerts finds public invitations. Check each thread before replying." :
        (last?"Last run · "+date(last.checked)+" UTC":"Daily checks scheduled for 06:12 UTC")+" · Choose a draft, review the evidence and approve or skip."}</span>
      <a className="admin-action" target="_blank" rel="noreferrer" href="https://www.reddit.com/login/">Sign in on Reddit</a>
    </div>
    {failed && <div role="alert">Could not load the queue. <button onClick={()=>refresh(rev+1)}>Retry</button></div>}
    {!data && !failed && <p role="status">Loading suggestions</p>}
    {data && <>
      {redditOnly ? <section className="admin-card">
        <h2>Reddit discussions</h2>
        <p>Skip closed or repeated invitations. Approval opens Reddit so you can post the reply yourself.</p>
        <div className="admin-tools">
          <a className="admin-action" href="#marketing">All marketing</a>
          <a className="admin-action" href="https://www.reddit.com/r/startups/search/?q=share%20your%20startup&restrict_sr=1&sort=new" target="_blank" rel="noreferrer">Startup invitations</a>
          <a className="admin-action" href="https://www.reddit.com/r/smallbusiness/search/?q=promote%20your%20business&restrict_sr=1&sort=new" target="_blank" rel="noreferrer">Business promotions</a>
          <a className="admin-action" href="https://www.reddit.com/pro/" target="_blank" rel="noreferrer">Reddit Pro</a>
        </div>
      </section> : <div className="admin-kpis">
        {[
          ["Reddit",show(visits("reddit")),"Visitors · 14 days","#reddit"],
          ["Google",show(visits("google")),"Visitors · 14 days","#google"],
          ["Bing",show(visits("bing")),"Visitors · 14 days","#bing"],
          ["LinkedIn",show(visits("linkedin")),"Visitors · 14 days","#linkedin"],
        ].map(([name,value,detail,href])=><a key={name} className="admin-card" href={href}><span>{name}</span><strong>{value}</strong><small>{detail}</small></a>)}
      </div>}
      {last && Date.now()-Date.parse(last.checked)>36*3600000 && <p role="alert">The daily report is overdue. Showing the last available run.</p>}
      {report?.problems.map((issue,i)=><p role="alert" key={i}>{issue}</p>)}
      <Queue data={redditOnly ? {...data,items:data.items.filter(i=>i.channel==="Reddit")} : data}
        update={next=>update({...data,items:data.items.map(i=>next.items.find(n=>i.id===n.id)??i)})}/>
      {!redditOnly && <section className="admin-card">
        <div className="panel-title"><h2>Daily search checks</h2><a href="#growth-pages" className="admin-action">Landing page traffic</a></div>
        {report ? <>
          <p>{show(report.total)} Directory URLs · {number(report.added)} added · {number(report.removed)} removed · {report.checked.length} public pages passed · IndexNow accepted {number(report.received)} URLs yesterday.</p>
          <p>Visitor counts require consent. Only Google and Bing can confirm indexing. Topics below come from current listings. Open a topic to find recent discussions on Reddit.</p>
          <div className="admin-tools topic-links">
            {report.topics.map(t=><a className="admin-action" key={t.path} target="_blank" rel="noreferrer" href={"https://www.reddit.com/search/?sort=new&q="+encodeURIComponent(t.term)}>{t.term} · {t.count} jobs</a>)}
          </div>
          {data.days.length>1 && <div className="admin-table-wrap"><table className="admin-table">
            <thead><tr><th>Run · UTC</th><th>URL count</th><th>Added</th><th>Removed</th><th>IndexNow, day before</th><th>Issues</th></tr></thead>
            <tbody>{data.days.map(({day,report:r})=><tr key={day}><td>{day}</td><td>{show(r.total)}</td><td>{r.added}</td><td>{r.removed}</td><td>{r.received}</td><td>{r.problems.length}</td></tr>)}</tbody>
          </table></div>}
        </> : <p>Waiting for the first scheduled check. Visitor counts require consent.</p>}
      </section>}
    </>}
  </>;
}
