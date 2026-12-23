import { memo, type ReactNode } from "react";
import { searchGroups } from "../../shared/siteLinks";
import { AppLink } from "../lib/navigation";

/** Every kind of list the Directory holds, in groups. The same links are in the page before JavaScript runs,
 *  so this part loads after the jobs. */
export default memo(function SiteLinks({ children }: { children?: ReactNode }) {
  return (
    <footer className="jl-foot">
      <div>
        {searchGroups.map(([title, links]) => (
          <nav key={title} aria-label={title}>
            <h2>{title}</h2>
            {/* Guides are separate pages. Job lists open inside the app. */}
            {links.map(([path, label]) => path.startsWith("/jobs") ? <AppLink key={path} href={path}>{label}</AppLink> : <a key={path} href={path}>{label}</a>)}
          </nav>
        ))}
      </div>
      <p>EzJobs reads jobs straight from employers’ own career pages. Previews are free.</p>
      <p>
        <AppLink href="/jobs">Browse jobs by location and team</AppLink>
        <AppLink href="/about">How EzJobs works</AppLink>
        <AppLink href="/pricing">Pricing</AppLink>
        <AppLink href="/privacy">Privacy</AppLink>
      </p>
      {children}
    </footer>
  );
});
