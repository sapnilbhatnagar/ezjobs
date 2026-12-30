import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import BrandMark from "../components/BrandMark";
import { salaryLabel } from "../data/companies";
import { PASS_BENEFIT, WEEKLY_OFFER } from "../lib/accessRules";
import { useAccess } from "../lib/Access";
import { track } from "../lib/analytics";
import { asCompanies, type CatalogueRole } from "../lib/catalogueTypes";
import { directoryPage } from "../lib/directoryPage";
import { postedLabel } from "../lib/freshness";
import { rolePath } from "../lib/shortlist";
import { useCatalogue } from "../lib/useCatalogue";
import type { City, Filters, Firm } from "../lib/atlasData";
import { browseMarkets } from "../../shared/browseMarkets";
import { DEFAULT_POSTED, type PostedWindow } from "../../shared/postingWindows";
import { placeName } from "../../shared/placeName";

const JobDetail = lazy(() => import("../components/JobDetail"));

// Reuse the same gated, public document as the Directory. Only read its preview
// paragraphs as text. Never request a paid description for a locked role.
function Preview({ path }: { path: string }) {
  const [lines, setLines] = useState<string[]>();
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      const html = await directoryPage(path, controller.signal);
      if (controller.signal.aborted) return;
      const doc = new DOMParser().parseFromString(html, "text/html");
      const paragraphs = doc.querySelectorAll("[data-role-preview] p");
      setLines(
        [...paragraphs].map((p) => p.textContent?.trim() || "").filter(Boolean),
      );
      if (doc.querySelector('a.action[href^="/?job="]'))
        track("directory_preview", { locked: true, surface: "map" });
    }
    // Skip transient selections (including the development mount replay).
    const pending = window.setTimeout(() => {
      void load().catch(() => {
        if (!controller.signal.aborted) setLines([]);
      });
    }, 50);
    return () => {
      clearTimeout(pending);
      controller.abort();
    };
  }, [path]);
  if (!lines) return <p role="status">Loading preview…</p>;
  return lines.length ? (
    lines.map((line, i) => <p key={i}>{line}</p>)
  ) : (
    <p>No description preview available. Check the job page for updates.</p>
  );
}

export default function MapRoles({
  firm,
  scope,
  filters,
  posted,
  close,
  city,
  inspect,
  locate,
}: {
  firm?: Firm;
  locate: (role?: CatalogueRole) => void;
  inspect: (id: string) => void;
  scope: string;
  filters: Filters;
  posted: PostedWindow;
  close: () => void;
  city?: City;
}) {
  const { team, workplace, country } = filters, tech_only = !filters.industry || undefined;
  const access = useAccess();
  const label =
    city?.label ||
    (country
      ? new Intl.DisplayNames("en", { type: "region" }).of(country)
      : "Worldwide");
  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState("");
  const [id, setId] = useState("");
  const origin = useRef<HTMLAnchorElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  // Reuse Job List's exact shared cache keys for anonymous first pages.
  const shared =
    !firm &&
    !query &&
    !team &&
    !workplace &&
    posted === DEFAULT_POSTED &&
    !access.active &&
    [...browseMarkets.values()].includes(scope);
  const roles = useCatalogue(
    shared
      ? { city: scope, tech_only, sort: "recent", facets: true, limit: 40 }
      : {
          company: firm?.id,
          city: scope,
          team,
          workplace,
          tech_only,
          posted_days: posted === DEFAULT_POSTED ? undefined : posted,
          query,
          limit: 20,
          access: access.active ? "full" : undefined,
        },
    true,
    0,
    undefined,
    city?.indexOnly ? "index" : "both",
    city?.country_code,
  );
  const rows = useMemo(
    () =>
      roles.items.map((role) => {
        const company = asCompanies([role], city?.id)[0];
        const job = company?.jobs[0];
        const pay = job && salaryLabel(job, company.city);
        const work = role.workplace !== "Not stated" && role.workplace;
        const place =
          placeName(role.location_label ?? "") ||
          (role.location_scope === "country" ? "Country-wide" : label);
        const open = !!job && !role.locked && access.canOpen(job);
        const tags = [
          work,
          role.team,
          pay && pay !== "Not listed" && pay,
        ].filter(Boolean);
        return {
          role,
          company,
          job,
          open,
          place,
          tags,
          path: rolePath(role.id),
        };
      }),
    [roles.items, city?.id, label, access],
  );
  const where = (row: (typeof rows)[number]) =>
    city && row.role.location_scope === "city" ? row.role.company.id : "";
  const index = rows.findIndex((row) => row.role.id === id);
  const current = rows[index];
  const preview = current && !current.open ? current : null;
  useEffect(() => {
    locate(current?.role);
    return () => locate();
  }, [current?.role, locate]);
  const list = useRef<HTMLDivElement>(null);
  function moveTo(i: number) {
    const anchor =
      list.current?.querySelectorAll<HTMLAnchorElement>(".atlas-role")[i];
    if (anchor && rows[i]) {
      origin.current = anchor;
      setId(rows[i].role.id);
    }
  }
  function returnToList() {
    setId("");
    requestAnimationFrame(() => {
      origin.current?.focus({ preventScroll: true });
      origin.current?.scrollIntoView({ block: "nearest" });
    });
  }
  useEffect(() => {
    if (!preview) return;
    back.current?.focus({ preventScroll: true });
    function escape(e: KeyboardEvent) {
      if (e.key !== "Escape" || document.querySelector('[role="dialog"]'))
        return;
      e.preventDefault();
      returnToList();
    }
    window.addEventListener("keydown", escape, true);
    return () => window.removeEventListener("keydown", escape, true);
  }, [preview?.role.id]);
  return (
    <>
      <section
        className="atlas-card atlas-detail"
        aria-label={firm?.name || "Find jobs"}
      >
        <div className="atlas-employer">
          {firm && <BrandMark company={firm} />}
          <div>
            <small aria-live="polite">
              {label} ·{" "}
              {roles.loading && !rows.length
                ? "Loading jobs"
                : roles.error && !roles.moreError
                  ? "Jobs unavailable"
                  : roles.total.toLocaleString("en-GB") +
                    (roles.total === 1 ? " job" : " jobs")}
            </small>
            <h2>{firm?.name || "Find jobs"}</h2>
          </div>
          <button
            autoFocus={!!firm}
            className="atlas-close"
            aria-label={firm ? "Close employer" : "Close jobs"}
            onClick={close}
          >
            <X size={16} />
          </button>
        </div>
        <div hidden={!!preview}>
          {(!firm || roles.total > 8 || query || draft) && (
            <form
              className="atlas-role-search"
              onSubmit={(e) => {
                e.preventDefault();
                setQuery(draft.trim());
              }}
            >
              <Search size={15} aria-hidden />
              <input
                autoFocus={!firm}
                type="search"
                maxLength={160}
                aria-label={
                  firm
                    ? "Search jobs at this employer"
                    : "Search jobs in " + label
                }
                placeholder={
                  firm ? "Search these jobs" : "Job title or keyword"
                }
                value={draft}
                onChange={(e) => {
                  setDraft(e.target.value);
                  if (!e.target.value) setQuery("");
                }}
              />
              <button>Search</button>
            </form>
          )}
          <div
            ref={list}
            className="atlas-role-list"
            key={query}
            aria-busy={roles.loading}
          >
            {rows.map((row) => {
              const { role, job, open, path, place, tags } = row;
              return (
                <a
                  key={role.id}
                  className="atlas-role"
                  href={path}
                  onMouseEnter={() => inspect(where(row))}
                  onMouseLeave={() => inspect("")}
                  onFocus={() => inspect(where(row))}
                  onBlur={() => inspect("")}
                  onClick={(e) => {
                    if (
                      e.button ||
                      e.metaKey ||
                      e.ctrlKey ||
                      e.shiftKey ||
                      e.altKey
                    )
                      return;
                    e.preventDefault();
                    origin.current = e.currentTarget;
                    setId(role.id);
                  }}
                >
                  <small>
                    {job && postedLabel(job)}
                    <b>
                      {open
                        ? access.active
                          ? "Full access"
                          : "Free to apply"
                        : "Preview"}
                    </b>
                  </small>
                  <strong>{role.title}</strong>
                  <span>
                    {[!firm && role.company.name, place, ...tags]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </a>
              );
            })}
            {roles.error ? (
              <button onClick={roles.retry}>
                {roles.moreError ? "Retry more jobs" : "Retry jobs"}
              </button>
            ) : roles.hasMore ? (
              <button disabled={roles.loading} onClick={roles.loadMore}>
                More jobs
              </button>
            ) : (
              !rows.length && (
                <p role="status">
                  {roles.loading
                    ? "Loading roles…"
                    : "No matching jobs. Try another search or change your filters."}
                </p>
              )
            )}
          </div>
        </div>
        {preview && (
          <div className="atlas-read">
            <nav aria-label="Job previews">
              <button ref={back} onClick={returnToList}>
                All roles
              </button>
              <span>
                {index + 1} of {roles.total.toLocaleString("en-GB")}
              </span>
              <button disabled={index <= 0} onClick={() => moveTo(index - 1)}>
                Previous
              </button>
              {index === rows.length - 1 && roles.hasMore ? (
                <button disabled={roles.loading} onClick={roles.loadMore}>
                  {roles.loading
                    ? "Loading…"
                    : roles.moreError
                      ? "Retry"
                      : "Load more"}
                </button>
              ) : (
                <button
                  disabled={index >= rows.length - 1}
                  onClick={() => moveTo(index + 1)}
                >
                  Next
                </button>
              )}
            </nav>
            <div key={id} className="atlas-reading" aria-live="polite">
              <h3>{preview.role.title}</h3>
              <small>
                {!firm && preview.role.company.name + " · "}
                {preview.place} · {preview.job && postedLabel(preview.job)}
              </small>
              <div className="atlas-tags">
                {preview.tags.map((tag) => (
                  <span key={String(tag)}>{tag}</span>
                ))}
              </div>
              <Preview key={id} path={preview.path} />
            </div>
            <footer>
              <p>{PASS_BENEFIT} <strong>{WEEKLY_OFFER}</strong></p>
              <a href={preview.path} target="_blank" rel="noopener">
                Job page
              </a>
              <button
                onClick={() => {
                  track("locked_role_clicked", { surface: "map" });
                  access.openPaywall(preview.role.title, id);
                }}
              >
                Unlock full role
              </button>
            </footer>
          </div>
        )}
      </section>
      {current?.open && (
        <Suspense
          fallback={
            <span className="jl-opening" role="status">
              Opening role…
            </span>
          }
        >
          <JobDetail
            company={current.company}
            job={current.job}
            open
            onClose={returnToList}
          />
        </Suspense>
      )}
    </>
  );
}
