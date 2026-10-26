import {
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
  Landmark,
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
import { ago, FRESH_DAYS, isNew, postedLabel } from "../lib/freshness";
import { priorityFor, type Priority } from "../lib/shortlist";
import BrandMark from "./BrandMark";
import PhoneRoleCard from "./PhoneRoleCard";
import { SwipeCoach } from "./SwipeGuide";
import "../company-panel.css";

// A job board address is the employer's portal, not its website.
const JOB_BOARD =
  /(greenhouse\.io|ashbyhq\.com|lever\.co|smartrecruiters\.com|workable\.com|recruitee\.com|breezy\.hr|myworkdayjobs\.com|teamtailor\.com|bamboohr\.com)/i;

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
  phone = false,
  tracked = [],
  onApplyWeb,
  onTracked,
  onLater,
  onGuide,
  onArm,
  coach = false,
  onCoachDone,
}: {
  /** The phone companion: swipeable role cards with Save and Apply on web. */
  phone?: boolean;
  /** Roles that already have an application in the tracker. */
  tracked?: string[];
  onApplyWeb?: (job: Job, origin: HTMLElement | null) => void;
  onTracked?: (job: Job, anchor: HTMLElement) => void;
  onLater?: (job: Job) => void;
  onGuide?: () => void;
  onArm?: () => void;
  /** Show the one-time swipe tip above the first role. */
  coach?: boolean;
  onCoachDone?: () => void;
  /** The whole employer: what EzJobs lists, what it leaves out and what its own board lists. */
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
  const roleCount = summary?.fresh ?? company.roleCount ?? company.jobs.length;
  // What the employer's portal has that EzJobs deliberately leaves out.
  const olderHere = summary ? Math.max(0, summary.open - summary.fresh) : 0;
  const elsewhere = summary?.board_total ? Math.max(0, summary.board_total - summary.open) : 0;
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
  const body = useRef<HTMLDivElement>(null),
    about = useRef<HTMLElement>(null),
    roles = useRef<HTMLElement>(null);
  const [compact, setCompact] = useState(false);
  const [section, setSection] = useState<"about" | "roles">(phone ? "roles" : "about");
  const [expanded, setExpanded] = useState(false);
  // On the phone the roles come first and About follows; the tabs follow the reading order.
  const order: ("about" | "roles")[] = phone ? ["roles", "about"] : ["about", "roles"];
  function onScroll() {
    const el = body.current;
    if (!el) return;
    setCompact(el.scrollTop > 28);
    const second = (order[1] === "roles" ? roles : about).current?.offsetTop ?? Infinity;
    setSection(el.scrollTop + 96 >= second ? order[1] : order[0]);
  }
  function jump(to: "about" | "roles") {
    const target = to === "about" ? about.current : roles.current;
    if (!body.current || !target) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    body.current.scrollTo({
      top: to === order[0] ? 0 : target.offsetTop - 12,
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
      {phone && <div className="sheet-grabber" aria-hidden="true" />}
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
            {live ? " live" : " example"} {roleCount === 1 ? "role" : "roles"}
            {live ? ` from the last ${FRESH_DAYS} days` : ""}
          </span>
          {newest && <span>Newest {newest}</span>}
          {company.sponsor && (
            <span className="cp-sponsor-pill">
              <Landmark size={12} aria-hidden="true" />
              Visa sponsor
            </span>
          )}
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
          {order.map((to) => (
            <button key={to} aria-current={section === to ? "true" : undefined} onClick={() => jump(to)}>
              {to === "about" ? (
                "About"
              ) : (
                <>
                  Live roles <span>{roleCount.toLocaleString()}</span>
                </>
              )}
            </button>
          ))}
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
          {company.sponsor && (
            <div className="cp-sponsor">
              <strong>
                <Landmark size={14} aria-hidden="true" />
                Licensed visa sponsor
              </strong>
              <p>
                On the Home Office register as {company.sponsor.name}
                {company.sponsor.town ? `, ${company.sponsor.town}` : ""}
                {company.sponsor.rating ? `, ${company.sponsor.rating} rating` : ""}.
                {company.sponsor.routes.length > 0 && ` Licensed for ${company.sponsor.routes.join(", ")}.`}
              </p>
              <p className="cp-quiet">
                A licence means the employer can sponsor visas, not that every role is sponsored. Check each
                advert.{" "}
                <a
                  href="https://www.gov.uk/government/publications/register-of-licensed-sponsors-workers"
                  target="_blank"
                  rel="noreferrer"
                >
                  See the register on GOV.UK
                </a>
              </p>
            </div>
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
            <h3 id={`roles-${company.id}`}>Live roles</h3>
            <span>{live ? `Posted in the last ${FRESH_DAYS} days, newest first` : "Illustrative roles"}</span>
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
          {phone && (
            <p className="swipe-hint">
              <span>Swipe right to apply on web, left for later.</span>
              {onGuide && <button onClick={onGuide}>How it works</button>}
            </p>
          )}
          <div className="cp-role-list">
            {phone && coach && onCoachDone && onGuide && company.jobs.some(canOpen) && (
              <SwipeCoach onDone={onCoachDone} onGuide={onGuide} />
            )}
            {company.jobs.map((job, index) => {
              if (phone && onApplyWeb && onLater && onTracked)
                return (
                  <PhoneRoleCard
                    key={job.id}
                    company={company}
                    job={job}
                    index={index}
                    saved={saved.includes(job.id)}
                    priority={saved.includes(job.id) ? priorityFor(job.id, priorities) : null}
                    tracked={tracked.includes(job.id)}
                    locked={!canOpen(job)}
                    onSave={() => onSave(job)}
                    onApplyWeb={(origin) => onApplyWeb(job, origin)}
                    onTracked={(anchor) => onTracked(job, anchor)}
                    onLater={() => onLater(job)}
                    onOpenFull={() => onOpen(job)}
                    onLocked={() => onLocked?.(job)}
                    onArm={onArm}
                  />
                );
              const locked = !canOpen(job),
                fresh = isNew(job),
                order = { "--role-order": Math.min(index, 12) } as CSSProperties;
              if (locked)
                return (
                  <article className="cp-role is-locked" key={job.id} style={order}>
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
                );
              const isSaved = saved.includes(job.id),
                top = isSaved && priorityFor(job.id, priorities) === "top";
              return (
                <article className={`cp-role ${fresh ? "is-new" : ""}`} key={job.id} style={order}>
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
                    <span className="cp-role-buttons">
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
                      {job.posting?.url && job.status !== "closed" && (
                        <Button
                          size="small"
                          variant="contained"
                          className="cp-apply"
                          component="a"
                          href={job.posting.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Apply for ${job.title} at ${company.name} on the employer's site, opens in a new tab`}
                        >
                          Apply
                        </Button>
                      )}
                    </span>
                  </div>
                </article>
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
              Nothing posted here in the last {FRESH_DAYS} days.
              {portal && " Their job portal lists every opening."}
            </p>
          )}
          {hasMore && (
            <Button className="cp-load" onClick={onLoadMore} disabled={loading}>
              Load more roles
            </Button>
          )}
          {live && summary && (olderHere > 0 || elsewhere > 0) ? (
            <div className="cp-elsewhere">
              <h4>Not listed on EzJobs</h4>
              <p>
                EzJobs only lists roles posted in the last {FRESH_DAYS} days in {city?.label ?? "this city"}.
                {olderHere > 0 &&
                  ` ${olderHere.toLocaleString()} older ${olderHere === 1 ? "role is" : "roles are"} still on their portal here.`}
                {elsewhere > 0 &&
                  ` ${elsewhere.toLocaleString()} more ${elsewhere === 1 ? "is" : "are"} in other locations.`}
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
                  {summary.board_total
                    ? `See all ${summary.board_total.toLocaleString()} on their job portal`
                    : "Open their job portal"}
                </a>
              )}
            </div>
          ) : null}
        </section>
      </div>
    </aside>
  );
}
