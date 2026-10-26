import { useId, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { IconButton } from "@mui/material";
import { Bookmark, Laptop, Lock, MapPin } from "lucide-react";
import { salaryLabel, workplaceLabel, type Company, type Job } from "../data/companies";
import { isNew, postedLabel } from "../lib/freshness";
import { useRoleDetail } from "../lib/useCatalogue";
import { useAccess } from "../lib/Access";
import { backendConfigured } from "../lib/backend";
import type { Priority } from "../lib/shortlist";
import BrandMark from "./BrandMark";
import SwipeRow from "./SwipeRow";

/** One role on the phone (26 October 2026): the title on the left, Save and Apply on web on the
 *  right, pay, workplace and posting time underneath. Tapping opens it in place. Apply on web
 *  saves it and puts it in the tracker at Prioritised, never Applied; Later keeps it saved and
 *  leaves any application work untouched. */
export default function PhoneRoleCard({
  company,
  job,
  saved,
  priority,
  tracked,
  locked = false,
  lockedCompany,
  showCompany = false,
  index = 0,
  onSave,
  onApplyWeb,
  onTracked,
  onLater,
  onOpenFull,
  onCompany,
  onLocked,
  onArm,
}: {
  company: Company;
  job: Job;
  saved: boolean;
  priority: Priority | null;
  /** The role already has an application in the tracker. */
  tracked: boolean;
  locked?: boolean;
  lockedCompany?: string;
  showCompany?: boolean;
  index?: number;
  onSave: () => void;
  onApplyWeb: (origin: HTMLElement | null) => void;
  /** Options for a role that is already in the tracker. */
  onTracked: (anchor: HTMLElement) => void;
  onLater: () => void;
  onOpenFull: () => void;
  onCompany?: () => void;
  onLocked: () => void;
  onArm?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const logo = useRef<HTMLSpanElement>(null);
  const access = useAccess();
  const detail = useRoleDetail(
    job.id,
    open && !!job.live && !locked,
    backendConfigured && access.active ? "full" : undefined,
  );
  const posting = detail.company?.jobs.find((j) => j.id === job.id)?.posting ?? job.posting;
  const excerpt = (posting?.fullDescription ?? posting?.summary ?? "").trim();
  const inTracker = tracked || (saved && priority === "top");
  const later = saved && priority === "later";
  const pay = job.live && job.salaryMin == null && job.salaryMax == null ? null : salaryLabel(job, company.city);
  const where = workplaceLabel(job, company.city);
  const posted = !job.live && job.posting ? "Employer snapshot" : postedLabel(job);
  const order = { "--role-order": Math.min(index, 10) } as CSSProperties;
  const name = lockedCompany ?? company.name;

  if (locked)
    return (
      <article className="pr-card is-locked" style={order} data-job={job.id}>
        {showCompany && (
          <div className="pr-company">
            <span className="lock-tile small" aria-hidden="true">
              <Lock size={13} />
            </span>
            <span>
              <strong>{name}</strong>
              <small>{company.area}</small>
            </span>
          </div>
        )}
        <div className="pr-top">
          <button
            className="pr-title"
            onClick={onLocked}
            aria-label={`Locked ${job.team || ""} role at ${name}. See plans to unlock`}
          >
            <span className="pr-team">{job.team}</span>
            <strong className="locked-title">{lockedCompany ? "Locked role" : job.title}</strong>
          </button>
          <button className="pr-web is-unlock" onClick={onLocked}>
            <Lock size={14} aria-hidden="true" />
            Unlock
          </button>
        </div>
        <p className="pr-meta">
          {pay && <strong>{pay}</strong>}
          <span>{posted}</span>
        </p>
      </article>
    );

  function keys(e: KeyboardEvent<HTMLButtonElement>) {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      if (inTracker) onTracked(e.currentTarget);
      else onApplyWeb(logo.current);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      onLater();
    }
  }

  return (
    <SwipeRow
      className={`pr-swipe ${open ? "is-open" : ""}`}
      style={order}
      rightLabel={inTracker ? "In tracker" : "Apply on web"}
      leftLabel="Later"
      onRight={() => (inTracker ? onApplyWeb(null) : onApplyWeb(logo.current))}
      onLeft={onLater}
      onArm={onArm}
    >
      <article
        className={`pr-card ${open ? "is-open" : ""} ${inTracker ? "is-tracked" : ""} ${later ? "is-later" : ""}`}
        data-job={job.id}
        data-company={company.id}
      >
        {showCompany && (
          <button className="pr-company" onClick={onCompany} aria-label={`Explore ${company.name}`}>
            <span ref={logo} className="pr-logo">
              <BrandMark company={company} small />
            </span>
            <span>
              <strong>{company.name}</strong>
              <small>
                <MapPin size={10} aria-hidden="true" />
                {company.area}
              </small>
            </span>
          </button>
        )}
        <div className="pr-top">
          <button
            className="pr-title"
            aria-expanded={open}
            aria-controls={`${id}-more`}
            aria-keyshortcuts="ArrowRight ArrowLeft"
            aria-describedby={`${id}-hint`}
            onClick={() => setOpen((v) => !v)}
            onKeyDown={keys}
          >
            <span className="pr-team">
              {job.team}
              {isNew(job) && <b className="fresh-badge">New</b>}
              {later && <em className="pr-state">Later</em>}
            </span>
            <strong>{job.title}</strong>
          </button>
          <span className="pr-actions">
            <IconButton
              className={`pr-save ${saved ? "is-saved" : ""}`}
              aria-label={`${saved ? "Unsave" : "Save"} ${job.title} at ${company.name}`}
              aria-pressed={saved}
              onClick={onSave}
            >
              <Bookmark size={18} fill={saved ? "currentColor" : "none"} />
            </IconButton>
            <button
              className={`pr-web ${inTracker ? "is-on" : ""}`}
              aria-pressed={inTracker}
              aria-haspopup={inTracker ? "menu" : undefined}
              aria-label={
                inTracker
                  ? `${job.title} is in your tracker. Options`
                  : `Apply on web: add ${job.title} at ${company.name} to your tracker`
              }
              onClick={(e) => (inTracker ? onTracked(e.currentTarget) : onApplyWeb(logo.current))}
            >
              <Laptop size={15} aria-hidden="true" />
              <span>{inTracker ? "In tracker" : "Apply on web"}</span>
            </button>
          </span>
        </div>
        <p className="pr-meta">
          {pay && <strong>{pay}</strong>}
          {where && <span>{where}</span>}
          <span>{posted}</span>
        </p>
        <span id={`${id}-hint`} className="sr-only">
          Right arrow applies on web. Left arrow keeps it for later.
        </span>
        <div className="pr-more" id={`${id}-more`} inert={!open} aria-hidden={!open}>
          <div>
            <dl className="pr-facts">
              {job.seniority && (
                <div>
                  <dt>Level</dt>
                  <dd>{job.seniority}</dd>
                </div>
              )}
              <div>
                <dt>Team</dt>
                <dd>{job.team}</dd>
              </div>
              {where && (
                <div>
                  <dt>Workplace</dt>
                  <dd>{where}</dd>
                </div>
              )}
              <div>
                <dt>Pay</dt>
                <dd>{pay ?? "Not listed"}</dd>
              </div>
            </dl>
            {job.live ? (
              detail.error ? (
                <p className="pr-quiet" role="alert">
                  {detail.error}
                </p>
              ) : !detail.company && open ? (
                <p className="pr-quiet" role="status">
                  Loading the description...
                </p>
              ) : excerpt ? (
                <p className="pr-excerpt">{excerpt.slice(0, 520)}</p>
              ) : (
                <p className="pr-quiet">The employer keeps the full description on its own posting.</p>
              )
            ) : (
              <p className="pr-excerpt">{posting?.summary || company.description}</p>
            )}
            <p className="pr-note">
              {inTracker
                ? "In your tracker at its current stage. Finish the application on the web, with the full posting, notes and follow-ups."
                : "Apply on web adds it to your tracker at Prioritised. Opening the employer posting never counts as applying."}
            </p>
            <div className="pr-more-actions">
              <button className="pr-link" onClick={onOpenFull}>
                Read full description
              </button>
              {!later && (
                <button className="pr-link" onClick={onLater}>
                  Keep for later
                </button>
              )}
            </div>
          </div>
        </div>
      </article>
    </SwipeRow>
  );
}
