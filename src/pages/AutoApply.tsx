import { useMemo, useState } from "react";
import { Lock, Search } from "lucide-react";
import BrandMark from "../components/BrandMark";
import { ThemeProvider } from "@mui/material";
import ApplyWithCV from "../components/ApplyWithCV";
import Brand from "../components/Brand";
import ProductControls from "../components/ProductControls";
import { useAccess } from "../lib/Access";
import { useWorkspace } from "../lib/Workspace";
import { useWorkspaceAppearance } from "../lib/useWorkspaceAppearance";
import { useCatalogue, useRoleDetail, useSavedCatalogue } from "../lib/useCatalogue";
import { exampleJobIds } from "../data/companies";
import { priorityFor, priorityLabel, priorityRank } from "../lib/shortlist";
import { AppLink } from "../lib/navigation";
import { interpretQuery } from "../lib/queryIntent";
import "../joblist.css";
import "../auto-apply.css";

export default function AutoApply() {
  const appearance = useWorkspaceAppearance();
  const access = useAccess();
  const { saved, applications, priorities, loading } = useWorkspace();
  const tier = access.active ? "full" : undefined;
  const [query, setQuery] = useState("");
  const [selected, select] = useState("");
  const [sending, setSending] = useState(false);
  const [showSaved, setShowSaved] = useState<boolean>();
  const done = new Set(applications.filter(a => a.appliedAt || !["Prioritised", "Preparing", "Referral"].includes(a.stage)).map(a => a.jobId));
  const ids = saved.filter(id => !done.has(id) && !exampleJobIds.has(id)).sort((a, b) =>
    priorityRank[priorityFor(a, priorities)] - priorityRank[priorityFor(b, priorities)]);
  const ready = !loading && !access.loading;
  const search = !!query.trim();
  const savedOnly = !search && (showSaved ?? !!ids.length);
  const savedRoles = useSavedCatalogue(ids, ready && savedOnly, tier);
  const intent = useMemo(() => interpretQuery(query), [query]);
  const results = useCatalogue({ city: intent.city ?? "world", query: intent.keywords, roles: intent.roles.length ? intent.roles : undefined,
    workplace: intent.workplace, senior_only: intent.senior, sector: intent.sector, min_salary: intent.minSalary,
    tech_only: search ? undefined : true, sort: "recent", facets: search ? undefined : true, limit: 40, access: tier },
    ready && !savedOnly, 300, undefined, "both");
  const list = savedOnly ? savedRoles : results;
  const order = new Map(ids.map((id, i) => [id, i]));
  const rows = list.companies.flatMap(c => c.jobs.map(job => ({ job, company: c })))
    .filter(({job}) => job.live && job.status !== "closed" && !done.has(job.id))
    .sort((a, b) => (order.get(a.job.id) ?? Infinity) - (order.get(b.job.id) ?? Infinity)
      || Number(access.canOpen(b.job)) - Number(access.canOpen(a.job)));
  const detail = useRoleDetail(selected, !!selected && !access.loading, tier);
  const job = detail.company?.jobs.find(j => j.id === selected);
  const posting = job?.posting;
  const available = job?.live && job.status !== "closed" && access.canOpen(job) && !!posting?.url;
  const busy = !ready || list.loading;

  const picker = <section className="aa-picker" aria-label="Choose a role">
    <div className="aa-heading">
      <h2><span>2</span> Choose a role</h2>
      {selected ? <button type="button" autoFocus disabled={sending} onClick={() => select("")}>Change role</button> :
        <div className="aa-tabs" role="group" aria-label="Browse roles">
          <button type="button" aria-pressed={!search && !savedOnly} onClick={() => { setShowSaved(false); setQuery(""); }}>Recent</button>
          <button type="button" aria-pressed={savedOnly} onClick={() => { setShowSaved(true); setQuery(""); }}>Saved</button>
        </div>}
    </div>
    {selected ? available && detail.company ? <div className="aa-selected">
      <BrandMark company={detail.company} />
      <h3>{job.title}</h3>
      <p>{detail.company.name}{posting.location && " · " + posting.location}</p>
      {posting.summary && <p className="aa-summary">{posting.summary}</p>}
    </div> : <p role="status">{detail.error || (job ? "This role is unavailable. Choose another role." : "Opening role…")}</p> : <>
      <label className="aa-search">
        <Search size={18} aria-hidden="true" />
        <input type="search" aria-label="Search all jobs by title or employer" placeholder="Search all jobs by title or employer" value={query}
          maxLength={100} onChange={e => setQuery(e.target.value)} />
      </label>
      <div className="aa-roles" key={savedOnly ? "saved" : query} role="group" aria-label="Roles">
        {rows.map(({ job, company }) => <button key={job.id} type="button" className="aa-role"
          onClick={() => access.canOpen(job) ? select(job.id) : access.openPaywall()}>
          <BrandMark company={company} small />
          <span className="aa-info">
            <strong>{job.title}</strong>
            <span>{company.name}{job.posting?.location && " · " + job.posting.location}</span>
            {order.has(job.id) && <small>{priorityLabel(priorityFor(job.id, priorities))}</small>}
          </span>
          {!access.canOpen(job) ? <small><Lock size={12} aria-hidden="true" /> Pass required</small> :
            <small>{job.id.startsWith("recruitee-") ? "Check form" : "Select"}</small>}
        </button>)}
        {busy ? <p role="status">Loading roles…</p> : list.error ? <button type="button" onClick={list.retry}>{list.error}</button>
          : !rows.length ? <p role="status">{savedOnly ? "No open saved roles. Try Recent." : "No open matches. Try another title or employer."}</p>
          : !savedOnly && results.hasMore && <button type="button" onClick={results.loadMore}>{results.moreError ? "Retry loading roles" : "Show more roles"}</button>}
      </div>
    </>}
  </section>;

  return <ThemeProvider theme={appearance.theme}>
    <div className="jl auto-apply" style={appearance.style}>
      <header className="jl-top">
        <div className="product-brand"><Brand /></div>
        <ProductControls current="auto-apply" palette={appearance.paletteId} onPalette={appearance.choosePalette} />
      </header>
      <main>
        <div className="aa-intro">
          <h1>Auto <em>Apply</em></h1>
          <p>We’ll fill in your contact details from your CV. You decide when to send.</p>
        </div>
        <ApplyWithCV rolePicker={picker} job={available ? job : undefined} company={detail.company?.name ?? ""}
          url={available ? posting.url : ""} description={posting?.fullDescription || posting?.summary || ""}
          onSending={setSending} onDismiss={() => select("")} />
        <div className="aa-help">
          <h2>Which applications can I send here?</h2>
          <p>Apply here on supported Recruitee forms. Confirmed applications appear in <AppLink href="/tracker">Job Tracker</AppLink>. Otherwise, finish on the employer’s site.</p>
        </div>
      </main>
    </div>
  </ThemeProvider>;
}
