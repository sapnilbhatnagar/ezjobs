import {
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type RefObject,
} from "react";
import { Button, ButtonBase, IconButton, Tooltip } from "@mui/material";
import {
  Bookmark,
  MapPin,
  Star,
  X,
  Globe,
  Users,
  Info,
  BriefcaseBusiness,
  House,
  Lock,
} from "lucide-react";
import { salaryLabel, type Company, type Job } from "../data/companies";
import { priorityFor, type Priority } from "../lib/shortlist";
import BrandMark from "./BrandMark";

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
}: {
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
  canOpen?: (roleId: string) => boolean;
  onLocked?: (job: Job) => void;
  explored?: boolean;
  onExplored?: (value: boolean) => void;
  /** Straight-line distance and rough travel times from the person's home point. */
  distance?: string;
}) {
  const lockedCount = company.jobs.filter((j) => !canOpen(j.id)).length;
  const [tab, setTab] = useState<"roles" | "about">("roles");
  function changeTab(event: KeyboardEvent, current: "roles" | "about") {
    if (!["Home", "End", "ArrowRight", "ArrowLeft"].includes(event.key)) return;
    event.preventDefault();
    const next =
      event.key === "Home"
        ? "roles"
        : event.key === "End"
          ? "about"
          : current === "roles"
            ? "about"
            : "roles";
    setTab(next);
    document.getElementById(`${next}-tab-${company.id}`)?.focus();
  }

  return (
    <aside
      ref={inspectorRef}
      tabIndex={-1}
      className="company-detail material company-role-panel"
      aria-label={`${company.name} company details`}
    >
      <header className="company-panel-header">
        <div className="company-panel-kicker">
          <span>
            <i /> COMPANY SPOTLIGHT
          </span>
          <Tooltip title="Close company">
            <IconButton aria-label="Close company details" onClick={onClose}>
              <X size={19} />
            </IconButton>
          </Tooltip>
        </div>
        <div className="company-panel-identity">
          <BrandMark company={company} />
          <div>
            <h2>{company.name}</h2>
            <span>
              {[company.industry, company.area].filter(Boolean).join(" · ")}
            </span>
          </div>
        </div>
        {onExplored && (
          <button
            className={`explored-toggle ${explored ? "selected" : ""}`}
            aria-pressed={explored}
            onClick={() => onExplored(!explored)}
          >
            <span className="map-tour-dot" aria-hidden="true" />
            {explored ? "Explored" : "Mark explored"}
          </button>
        )}
        <div className="company-panel-summary">
          <span>
            <MapPin size={14} /> London, UK
          </span>
          <span>
            <BriefcaseBusiness size={14} />
            {company.roleCount ?? company.jobs.length}{" "}
            {company.jobs.some((j) => j.live) ? "roles" : "example roles"}
          </span>
        </div>
        {distance && (
          <p className="company-distance" title="Straight-line estimate">
            <House size={13} aria-hidden="true" /> {distance}
          </p>
        )}
        {company.jobs.some((j) => j.live) && (
          <p className="company-location-note">
            {company.locationPrecision === "city"
              ? "City-wide hiring. This pin is spread across London for browsing; the office location is unconfirmed."
              : "Approximate office area from source information. Confirm the address with the employer."}
          </p>
        )}
        <div
          className="company-panel-tabs"
          role="tablist"
          aria-label="Company information"
        >
          <ButtonBase
            id={`roles-tab-${company.id}`}
            role="tab"
            aria-controls={`company-roles-${company.id}`}
            aria-selected={tab === "roles"}
            tabIndex={tab === "roles" ? 0 : -1}
            onClick={() => setTab("roles")}
            onKeyDown={(event) => changeTab(event, "roles")}
          >
            Roles{" "}
            <span className="company-panel-tab-count">
              {company.roleCount ?? company.jobs.length}
            </span>
          </ButtonBase>
          <ButtonBase
            id={`about-tab-${company.id}`}
            role="tab"
            aria-controls={`company-about-${company.id}`}
            aria-selected={tab === "about"}
            tabIndex={tab === "about" ? 0 : -1}
            onClick={() => setTab("about")}
            onKeyDown={(event) => changeTab(event, "about")}
          >
            About
          </ButtonBase>
        </div>
      </header>
      <div className="detail-body company-panel-content">
        {tab === "roles" ? (
          <div
            id={`company-roles-${company.id}`}
            role="tabpanel"
            aria-labelledby={`roles-tab-${company.id}`}
          >
            <div className="company-panel-role-heading">
              <h3>Find your fit.</h3>
              <p>
                Open a role to read the details. A Top pick joins your tracker.
              </p>
            </div>
            {lockedCount > 0 && onLocked && (
              <button
                className="free-banner compact"
                onClick={() => onLocked(company.jobs.find((j) => !canOpen(j.id))!)}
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
            <div className="company-panel-jobs">
              {company.jobs.map((job, index) => {
                const locked = !canOpen(job.id);
                if (locked)
                  return (
                    <article
                      className="job-row company-panel-job is-locked"
                      key={job.id}
                      style={{ "--role-order": index } as CSSProperties}
                    >
                      <div className="company-role-topline">
                        <span className="job-team">{job.team}</span>
                        <Lock size={15} aria-hidden="true" />
                      </div>
                      <button
                        className="job-title locked-title"
                        aria-label={`Locked ${job.team || ""} role at ${company.name}. See plans to unlock`}
                        onClick={() => onLocked?.(job)}
                      >
                        {job.title}
                      </button>
                      <p>
                        <strong>{salaryLabel(job, company.city)}</strong>
                        <span>·</span>
                        {job.workplace}
                      </p>
                      <div className="company-role-bottom">
                        <span>Included with a pass</span>
                        <Button
                          size="small"
                          className="company-role-priority"
                          onClick={() => onLocked?.(job)}
                        >
                          <Lock size={14} />
                          Unlock
                        </Button>
                      </div>
                    </article>
                  );
                const top =
                  saved.includes(job.id) &&
                  priorityFor(job.id, priorities) === "top";
                return (
                  <article
                    className="job-row company-panel-job"
                    key={job.id}
                    style={{ "--role-order": index } as CSSProperties}
                  >
                    <div className="company-role-topline">
                      <span className="job-team">{job.team}</span>
                      <Tooltip
                        title={
                          saved.includes(job.id)
                            ? "Remove from saved"
                            : "Save for later"
                        }
                      >
                        <IconButton
                          aria-label={`${saved.includes(job.id) ? "Unsave" : "Save"} ${job.title} at ${company.name}`}
                          onClick={() => onSave(job)}
                        >
                          <Bookmark
                            size={18}
                            fill={
                              saved.includes(job.id) ? "currentColor" : "none"
                            }
                          />
                        </IconButton>
                      </Tooltip>
                    </div>
                    <button className="job-title" onClick={() => onOpen(job)}>
                      {job.title}
                    </button>
                    <p>
                      <strong>{salaryLabel(job, company.city)}</strong>
                      <span>·</span>
                      {job.workplace}
                    </p>
                    <div className="company-role-bottom">
                      <span>
                        {job.live
                          ? "Employer posting"
                          : job.posting
                            ? "Employer snapshot"
                            : "Illustrative role"}
                      </span>
                      <Button
                        size="small"
                        className="company-role-priority"
                        aria-label={`${top ? "Remove Top pick from" : "Make Top pick:"} ${job.title}`}
                        aria-pressed={top}
                        onClick={() => onPrioritise(job)}
                      >
                        <Star size={14} fill={top ? "currentColor" : "none"} />
                        {top ? "Top pick" : "Make Top pick"}
                      </Button>
                    </div>
                  </article>
                );
              })}
            </div>
            {loading && <p role="status">Loading company roles...</p>}
            {loadError && <p role="alert">{loadError}</p>}
            {hasMore && (
              <Button onClick={onLoadMore} disabled={loading}>
                Load more company roles
              </Button>
            )}
            <div className="company-panel-footnote">
              <Info size={14} />
              <span>
                {company.jobs.some((j) => j.live)
                  ? "Refreshed from employer postings. Pins show city-level locations until office addresses are verified."
                  : "Prototype roles and dated posting snapshots. Check the employer posting before applying."}
              </span>
            </div>
          </div>
        ) : (
          <div
            id={`company-about-${company.id}`}
            role="tabpanel"
            aria-labelledby={`about-tab-${company.id}`}
            className="company-about"
          >
            <span className="detail-eyebrow">
              {[company.industry, company.stage].filter(Boolean).join(" · ") ||
                "Company information"}
            </span>
            <h3>A closer look at {company.name}.</h3>
            <p>
              {company.description ||
                "Visit the company website to learn more about this employer."}
            </p>
            <div className="detail-tags">
              <span>
                <MapPin size={14} />
                {company.area}
              </span>
              <span>
                <Users size={14} />
                {company.size ? `${company.size} people` : "Size not listed"}
              </span>
            </div>
            <a
              className="company-website"
              href={company.website}
              target="_blank"
              rel="noreferrer"
            >
              <Globe size={16} />
              Explore company website
            </a>
            {loading && <p role="status">Loading company roles...</p>}
            {loadError && <p role="alert">{loadError}</p>}
            {hasMore && (
              <Button onClick={onLoadMore} disabled={loading}>
                Load more company roles
              </Button>
            )}
            <div className="company-panel-footnote">
              <Info size={14} />
              <span>
                Approximate location. Office address and company metadata are
                illustrative.
              </span>
            </div>
          </div>
        )}
      </div>
      <footer className="company-panel-footer">
        <span>
          <Star size={14} /> Good finds deserve a next step.
        </span>
        <span>London first</span>
      </footer>
    </aside>
  );
}
