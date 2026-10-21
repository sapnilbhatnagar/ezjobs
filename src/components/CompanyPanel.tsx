import {
  Fragment,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from "react";
import { Button, IconButton, Tooltip } from "@mui/material";
import {
  Bookmark,
  BriefcaseBusiness,
  Globe,
  House,
  Lock,
  MapPin,
  Star,
  X,
} from "lucide-react";
import {
  cities,
  salaryLabel,
  workplaceLabel,
  type Company,
  type Job,
} from "../data/companies";
import type { CompanySummary } from "../lib/catalogueTypes";
import { logoDomains } from "../data/logoDomains";
import { companyInsights } from "../lib/companyInsights";
import { ago, FRESH_DAYS, isNew, isOlder, postedLabel } from "../lib/freshness";
import { priorityFor, type Priority } from "../lib/shortlist";
import BrandMark from "./BrandMark";
import "../company-panel.css";

// A job board address is the employer's portal, not its website.
const JOB_BOARD =
  /(greenhouse\.io|ashbyhq\.com|lever\.co|smartrecruiters\.com|workable\.com|recruitee\.com|breezy\.hr|myworkdayjobs\.com)/i;

/** Counts up to a new number once, unless motion is reduced. */
function useCountUp(value: number) {
  const [shown, setShown] = useState(value);
  const from = useRef(0);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(value);
      from.current = value;
      return;
    }
    const start = performance.now(),
      origin = from.current;
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 520);
      setShown(Math.round(origin + (value - origin) * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(tick);
      else from.current = value;
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return shown;
}

/** The company sheet (21 October 2026): who they are, where, how many roles are live and how
 *  fresh, then About and the live roles as one scrolling read. The header tightens as you read. */
export default function CompanyPanel({
  company,
  inspectorRef,
  saved,
  priorities,
  onClose,
  onOpen,
  onSave,
  onPrioritise,
  canOpen = () => true,
  onLocked,
  explored = false,
  onExplored,
  distance,
  hasMore = false,
  loading = false,
  onLoadMore,
  loadError = "",
  summary = null,
}: {
  /** The whole employer: open roles at any age, fresh ones and what its own board lists. */
  summary?: CompanySummary | null;
  hasMore?: boolean;
  loading?: boolean;
  onLoadMore?: () => void;
  loadError?: string;
  company: Company;
  inspectorRef: RefObject<HTMLElement | null>;
  saved: string[];
  priorities: Record<string, Priority>;
  onClose: () => void;
  onOpen: (job: Job) => void;
  onSave: (job: Job) => void;
  onPrioritise: (job: Job) => void;
  canOpen?: (job: Job) => boolean;
  onLocked?: (job: Job) => void;
  explored?: boolean;
  onExplored?: (value: boolean) => void;
  /** Straight-line distance and rough travel times from the person's home point. */
  distance?: string;
}) {
  const insight = companyInsights(company);
  const live = company.jobs.some((j) => j.live);
  const roleCount = summary?.open ?? company.roleCount ?? company.jobs.length;
  const freshCount = summary?.fresh ?? null;
  const shownCount = useCountUp(roleCount);
  const lockedCount = company.jobs.filter((j) => !canOpen(j)).length;
  const city = cities.find((c) => c.id === company.city);
  const place =
    company.area && company.area !== city?.label
      ? `${company.area}, ${city?.label ?? ""}`.replace(/, $/, "")
      : (city?.label ?? company.area);
  const website =
    company.website && !JOB_BOARD.test(company.website)
      ? company.website
      : logoDomains[company.name]
        ? `https://${logoDomains[company.name]}`
        : null;
  const portal =
    company.careersUrl ??
    (company.website && JOB_BOARD.test(company.website) ? company.website : null);
  const newest = insight.newestAt
    ? ago(insight.newestAt)
    : insight.newestDays === null
      ? null
      : insight.newestDays === 0
        ? "today"
        : insight.newestDays === 1
          ? "yesterday"
          : `${insight.newestDays} days ago`;

  // Pay and workplace only when the employer states them; "not stated" twice is noise.
  const meta = (job: Job) => {
    const pay =
      job.live && job.salaryMin == null && job.salaryMax == null
        ? null
        : salaryLabel(job, company.city);
    const where = workplaceLabel(job, company.city);
    return pay || where ? (
      <p className="cp-role-meta">
        {pay && <strong>{pay}</strong>}
        {pay && where && <span aria-hidden="true">·</span>}
        {where}
      </p>
    ) : null;
  };
  const firstOlder = company.jobs.findIndex((job) => isOlder(job));
  const body = useRef<HTMLDivElement>(null),
    about = useRef<HTMLElement>(null),
    roles = useRef<HTMLElement>(null);
  const [compact, setCompact] = useState(false);
  const [section, setSection] = useState<"about" | "roles">("about");
  const [expanded, setExpanded] = useState(false);
  function onScroll() {
    const el = body.current;
    if (!el) return;
    setCompact(el.scrollTop > 28);
    const rolesTop = roles.current?.offsetTop ?? Infinity;
    setSection(el.scrollTop + 96 >= rolesTop ? "roles" : "about");
  }
  function jump(to: "about" | "roles") {
    const target = to === "about" ? about.current : roles.current;
    if (!body.current || !target) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    body.current.scrollTo({
      top: to === "about" ? 0 : target.offsetTop - 12,
      behavior: reduce ? "auto" : "smooth",
    });
    setSection(to);
  }
  const facts = [
    company.industry && { term: "Sector", value: company.industry },
    insight.facts.includes(company.stage) && { term: "Stage", value: company.stage },
    insight.facts.includes(company.size) && { term: "Size", value: `${company.size} people` },
    insight.teams.length > 0 && { term: "Teams hiring", value: insight.teams.join(", ") },
    insight.workplaces.length > 0 && {
      term: "Workplace",
      value: insight.workplaces.map((w) => `${w.workplace} ${w.count}`).join(", "),
    },
    insight.salary && { term: "Pay listed", value: insight.salary },
  ].filter((f): f is { term: string; value: string } => !!f);

  return (
    <aside
      ref={inspectorRef}
      tabIndex={-1}
      className={`company-detail material company-role-panel company-sheet ${compact ? "is-compact" : ""}`}
      aria-label={`${company.name} company details`}
      style={{ "--brand": company.color } as CSSProperties}
    >
      <header className="cp-head">
        <div className="cp-identity">
          <span className="cp-logo">
            <BrandMark company={company} />
          </span>
          <div className="cp-title">
            <h2>{company.name}</h2>
            <p>
              <MapPin size={13} aria-hidden="true" />
              {place}
            </p>
          </div>
          <Tooltip title="Close company">
            <IconButton className="cp-close" aria-label="Close company details" onClick={onClose}>
              <X size={18} />
            </IconButton>
          </Tooltip>
        </div>
        <div className="cp-stats" aria-live="polite">
          <span className="cp-live">
            <i aria-hidden="true" />
            <strong>{shownCount.toLocaleString()}</strong>
            {live ? " open" : " example"} {roleCount === 1 ? "role" : "roles"}
            {live && city ? ` in ${city.label}` : ""}
          </span>
          {live && freshCount !== null && (
            <span>
              {freshCount.toLocaleString()} in the last {FRESH_DAYS} days
            </span>
          )}
          {newest && <span>Newest {newest}</span>}
          {distance && (
            <span className="cp-distance" title={`${distance}. Straight-line estimate`}>
              <House size={12} aria-hidden="true" />
              {distance.split(" · ")[0]}
            </span>
          )}
        </div>
        <div className="cp-actions">
          {onExplored && (
            <button
              className={`cp-chip cp-explored ${explored ? "selected" : ""}`}
              aria-pressed={explored}
              onClick={() => onExplored(!explored)}
            >
              <span className="cp-dot" aria-hidden="true" />
              {explored ? "Explored" : "Mark explored"}
            </button>
          )}
          {website && (
            <a className="cp-chip" href={website} target="_blank" rel="noreferrer">
              <Globe size={14} aria-hidden="true" />
              Website
            </a>
          )}
          {portal && (
            <a className="cp-chip" href={portal} target="_blank" rel="noreferrer">
              <BriefcaseBusiness size={14} aria-hidden="true" />
              Job portal
            </a>
          )}
        </div>
        <nav className="cp-tabs" aria-label="Company sections">
          <button aria-current={section === "about" ? "true" : undefined} onClick={() => jump("about")}>
            About
          </button>
          <button aria-current={section === "roles" ? "true" : undefined} onClick={() => jump("roles")}>
            Open roles <span>{roleCount.toLocaleString()}</span>
          </button>
        </nav>
      </header>
      <div className="cp-body" ref={body} onScroll={onScroll}>
        <section className="cp-about" ref={about} aria-labelledby={`about-${company.id}`}>
          <h3 id={`about-${company.id}`}>About {company.name}</h3>
          {insight.description ? (
            <>
              <p className={expanded ? undefined : "cp-clamp"}>{insight.description}</p>
              {insight.description.length > 220 && (
                <button className="cp-more" onClick={() => setExpanded((v) => !v)}>
                  {expanded ? "Show less" : "Read more"}
                </button>
              )}
            </>
          ) : (
            <p className="cp-quiet">
              {portal || website
                ? "The employer has not shared a description with us yet. Their own pages say more."
                : "The employer has not shared a description with us yet."}
            </p>
          )}
          {facts.length > 0 && (
            <dl className="cp-facts">
              {facts.map((f) => (
                <div key={f.term}>
                  <dt>{f.term}</dt>
                  <dd>{f.value}</dd>
                </div>
              ))}
            </dl>
          )}
          {live && (
            <p className="cp-note">
              {company.locationPrecision === "city"
                ? `City-wide hiring. The pin is spread across ${city?.label ?? "the city"} for browsing; the office is not confirmed.`
                : "Approximate office area from the employer's listing. Confirm the address before you travel."}
            </p>
          )}
        </section>
        <section className="cp-roles" ref={roles} aria-labelledby={`roles-${company.id}`}>
          <div className="cp-roles-head">
            <h3 id={`roles-${company.id}`}>Open roles</h3>
            <span>{live ? "Newest first" : "Illustrative roles"}</span>
          </div>
          {lockedCount > 0 && onLocked && (
            <button
              className="free-banner compact"
              onClick={() => onLocked(company.jobs.find((j) => !canOpen(j))!)}
            >
              <span className="free-banner-icon" aria-hidden="true">
                <Lock size={14} />
              </span>
              <span>
                <strong>
                  {company.jobs.length - lockedCount} of {company.jobs.length} roles open on Free.
                </strong>
                Unlock the rest from £3.99
              </span>
              <em>See plans</em>
            </button>
          )}
          <div className="cp-role-list">
            {company.jobs.map((job, index) => {
              const locked = !canOpen(job),
                fresh = isNew(job),
                order = { "--role-order": Math.min(index, 12) } as CSSProperties,
                // Newest first: the first older role starts the "still open" group.
                divider = live && index === firstOlder && (
                  <div className="cp-older" role="presentation">
                    <span>Still open, posted more than {FRESH_DAYS} days ago</span>
                  </div>
                );
              if (locked)
                return (
                  <Fragment key={job.id}>
                  {divider}
                  <article className="cp-role is-locked" style={order}>
                    <div className="cp-role-top">
                      <span className="cp-role-team">{job.team}</span>
                      <Lock size={15} aria-hidden="true" />
                    </div>
                    <button
                      className="cp-role-title locked-title"
                      aria-label={`Locked ${job.team || ""} role at ${company.name}. See plans to unlock`}
                      onClick={() => onLocked?.(job)}
                    >
                      {job.title}
                    </button>
                    {meta(job)}
                    <div className="cp-role-actions">
                      <span className="cp-role-time">{postedLabel(job)}</span>
                      <Button size="small" className="cp-pick" onClick={() => onLocked?.(job)}>
                        <Lock size={14} />
                        Unlock
                      </Button>
                    </div>
                  </article>
                  </Fragment>
                );
              const isSaved = saved.includes(job.id),
                top = isSaved && priorityFor(job.id, priorities) === "top";
              return (
                <Fragment key={job.id}>
                {divider}
                <article className={`cp-role ${fresh ? "is-new" : ""}`} style={order}>
                  <div className="cp-role-top">
                    <span className="cp-role-team">{job.team}</span>
                    {fresh && <b className="fresh-badge">New</b>}
                    <Tooltip title={isSaved ? "Remove from saved" : "Save for later"}>
                      <IconButton
                        className="cp-save"
                        aria-label={`${isSaved ? "Unsave" : "Save"} ${job.title} at ${company.name}`}
                        aria-pressed={isSaved}
                        onClick={() => onSave(job)}
                      >
                        <Bookmark size={17} fill={isSaved ? "currentColor" : "none"} />
                      </IconButton>
                    </Tooltip>
                  </div>
                  <button className="cp-role-title" onClick={() => onOpen(job)}>
                    {job.title}
                  </button>
                  {meta(job)}
                  <div className="cp-role-actions">
                    <span className="cp-role-time">
                      {!job.live && job.posting ? "Employer snapshot" : postedLabel(job)}
                    </span>
                    <Button
                      size="small"
                      className="cp-pick"
                      aria-label={`${top ? "Remove Top pick from" : "Make Top pick:"} ${job.title}`}
                      aria-pressed={top}
                      onClick={() => onPrioritise(job)}
                    >
                      <Star size={14} fill={top ? "currentColor" : "none"} />
                      {top ? "Top pick" : "Make Top pick"}
                    </Button>
                  </div>
                </article>
                </Fragment>
              );
            })}
            {loading && !company.jobs.length &&
              Array.from({ length: 3 }, (_, i) => (
                <div className="cp-role cp-skeleton" key={i} aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </div>
              ))}
          </div>
          {loading && company.jobs.length > 0 && <p className="cp-status" role="status">Loading more roles...</p>}
          {loadError && <p className="cp-status" role="alert">{loadError}</p>}
          {!loading && live && roleCount === 0 && (
            <p className="cp-quiet">
              No open roles in {city?.label ?? "this city"} right now.
              {portal && " Their job portal lists every opening."}
            </p>
          )}
          {hasMore && (
            <Button className="cp-load" onClick={onLoadMore} disabled={loading}>
              Load more roles
            </Button>
          )}
          {live && summary?.board_total && summary.board_total > roleCount ? (
            <div className="cp-elsewhere">
              <h4>Also hiring elsewhere</h4>
              <p>
                Their job portal lists {summary.board_total.toLocaleString()} roles,{" "}
                {(summary.board_total - roleCount).toLocaleString()} of them outside{" "}
                {city?.label ?? "this city"}.
              </p>
              {summary.places.length > 0 && (
                <ul>
                  {summary.places.map((p) => (
                    <li key={p.place}>
                      <span>{p.place}</span>
                      <b>{p.count}</b>
                    </li>
                  ))}
                </ul>
              )}
              {portal && (
                <a className="cp-chip" href={portal} target="_blank" rel="noreferrer">
                  <BriefcaseBusiness size={14} aria-hidden="true" />
                  See all {summary.board_total.toLocaleString()} on their job portal
                </a>
              )}
            </div>
          ) : null}
        </section>
      </div>
    </aside>
  );
}
