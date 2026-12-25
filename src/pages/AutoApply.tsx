import { useState } from "react";
import { ThemeProvider } from "@mui/material";
import ApplyWithCV from "../components/ApplyWithCV";
import Brand from "../components/Brand";
import ProductControls from "../components/ProductControls";
import { useAccess } from "../lib/Access";
import { useWorkspace } from "../lib/Workspace";
import { useWorkspaceAppearance } from "../lib/useWorkspaceAppearance";
import { useCatalogue, useRoleDetail, useSavedCatalogue } from "../lib/useCatalogue";
import { offerUrl } from "../../shared/applicationForm";
import { exampleJobIds } from "../data/companies";
import { priorityFor, priorityLabel, priorityRank } from "../lib/shortlist";
import { AppLink } from "../lib/navigation";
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
  const [reset, setReset] = useState(0);
  const done = new Set(applications.filter(a => a.appliedAt || !["Prioritised", "Preparing", "Referral"].includes(a.stage)).map(a => a.jobId));
  const ids = saved.filter(id => !done.has(id) && !exampleJobIds.has(id)).sort((a, b) =>
    priorityRank[priorityFor(a, priorities)] - priorityRank[priorityFor(b, priorities)]);
  const ready = !loading && !access.loading;
  const search = !!query.trim();
  const savedRoles = useSavedCatalogue(ids, ready && !search, tier);
  const results = useCatalogue({ city: "world", query: query.trim(), tech_only: search ? undefined : true, sort: "recent", facets: true, limit: 40, access: tier },
    ready && (search || !ids.length), 300, undefined, "both");
  const list = !search && ids.length ? savedRoles : results;
  const order = new Map(ids.map((id, i) => [id, i]));
  const rows = list.companies.flatMap(c => c.jobs.map(job => ({ job, company: c.name })))
    .filter(({job}) => job.live && job.status !== "closed" && !done.has(job.id))
    .sort((a, b) => (order.get(a.job.id) ?? Infinity) - (order.get(b.job.id) ?? Infinity));
  const detail = useRoleDetail(selected, !!selected && !access.loading, tier);
  const job = detail.company?.jobs.find(j => j.id === selected);
  const posting = job?.posting;
  const available = job?.live && job.status !== "closed" && access.canOpen(job) && !!posting?.url;
  const busy = !ready || list.loading;

  return <ThemeProvider theme={appearance.theme}>
    <div className="jl auto-apply" style={appearance.style}>
      <header className="jl-top">
        <div className="product-brand"><Brand /></div>
        <ProductControls current="auto-apply" palette={appearance.paletteId} onPalette={appearance.choosePalette} />
      </header>
      <main>
        <h1>Auto Apply</h1>
        <p>Choose a role and a CV in either order. Review your details before sending anything to an employer.</p>
        <div className="aa-columns">
          <section aria-label="Choose a role">
            <label>Find a role
              <input type="search" className="ph-no-capture" placeholder="Job title or employer" value={query}
                maxLength={100} onChange={e => setQuery(e.target.value)} />
            </label>
            <h2>{search ? "Search results" : ids.length ? "Your saved roles" : "Recent tech jobs"}</h2>
            <div className="aa-roles">
              {rows.map(({ job, company }) => <button key={job.id} type="button" disabled={sending}
                aria-pressed={selected === job.id} onClick={() => access.canOpen(job) ? select(job.id) : access.openPaywall()}>
                <strong>{job.title}</strong>
                <span>{company}{job.posting?.location && " · " + job.posting.location}</span>
                {order.has(job.id) && <small>{priorityLabel(priorityFor(job.id, priorities))}</small>}
                {!access.canOpen(job) ? <small>Requires a pass</small> :
                  job.id.startsWith("recruitee-") && offerUrl(job.posting?.url ?? "") && <small>Check direct submission</small>}
              </button>)}
              {busy ? <p role="status">Loading roles…</p> : list.error ? <button type="button" onClick={list.retry}>{list.error}</button>
                : !rows.length ? <p role="status">No open matches. Try a different title or browse <AppLink href="/">Job List</AppLink>.</p>
                : list === results && results.hasMore && <button type="button" onClick={results.loadMore}>Show more roles</button>}
            </div>
          </section>
          <section aria-label="Application">
            {selected && !available && <p role="status">{detail.error || (job ? "This role is unavailable. Choose another role." : "Opening role…")}</p>}
            <ApplyWithCV key={reset} job={available ? job : undefined} company={detail.company?.name ?? ""}
              url={available ? posting.url : ""} description={posting?.fullDescription || posting?.summary || ""}
              onSending={setSending} onDismiss={() => { select(""); setReset(n => n + 1); }} />
            <h2>How does Auto Apply work?</h2>
            <p>On supported Recruitee forms you can send one application here. Once the employer confirms receipt, it appears as Applied in <AppLink href="/tracker">Job Tracker</AppLink>.</p>
            <p>For other roles, finish on the employer’s site. Use a PDF or DOCX to attach your CV. Text files are for preparation only.</p>
          </section>
        </div>
      </main>
    </div>
  </ThemeProvider>;
}
