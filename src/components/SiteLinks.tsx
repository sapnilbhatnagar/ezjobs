import { memo, startTransition, useEffect, useState } from "react";
import { AppLink } from "../lib/navigation";

type Groups = [title: string, links: [path: string, label: string][]][];
type Footer = { searchGroups: Groups; more: Groups };
let every: Promise<Footer> | undefined;
// Build the footer with the page. Keep the original lists.json for older tabs.
const readLists = () => every ??= fetch("/browse-links.json", { signal: AbortSignal.timeout(8000) })
  .then(async r => {
    if (!r.ok) throw Error();
    return r.json();
  }).catch(() => { every = undefined; return { searchGroups: [], more: [] }; });
// Guides are separate pages. Job lists open inside the app.
const Links = ({ links }: { links: [path: string, label: string][] }) => links.map(([path, label]) => path.startsWith("/jobs") ? <AppLink key={path} href={path}>{label}</AppLink> : <a key={path} href={path}>{label}</a>);

/** Every kind of list the Directory holds, in groups. The same links are in the page before JavaScript runs,
 *  so this part loads after the jobs. */
export default memo(function SiteLinks() {
  const [{ searchGroups, more }, setGroups] = useState<Footer>({ searchGroups: [], more: [] });
  useEffect(() => { let here = true; void readLists().then((groups) => { if (here) startTransition(() => setGroups(groups)); }); return () => { here = false; }; }, []);
  return (
    <footer className="jl-foot">
      <div>
        {searchGroups.map(([title, links]) => (
          <nav key={title} aria-label={title}>
            <h2>{title}</h2>
            <Links links={links} />
          </nav>
        ))}
      </div>
      {more.length > 0 && (
        <section className="jl-every" aria-labelledby="jl-every">
          <h2 id="jl-every">Browse every kind of job</h2>
          {more.map(([title, links]) => (
            <details key={title}>
              <summary>{title}<span>{links.length}</span></summary>
              <nav aria-label={title}><Links links={links} /></nav>
            </details>
          ))}
        </section>
      )}
      <p>
        <AppLink href="/jobs">Browse jobs by location and team</AppLink>
        <AppLink href="/about">How EzJobs works</AppLink>
        <AppLink href="/pricing">Pricing</AppLink>
        <AppLink href="/privacy">Privacy</AppLink>
      </p>
    </footer>
  );
});
