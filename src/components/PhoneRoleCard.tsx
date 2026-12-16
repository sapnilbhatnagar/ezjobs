import { useId, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { IconButton } from "@mui/material";
import { Bookmark, Clock3, Laptop, Lock } from "lucide-react";
import { salaryLabel, workplaceLabel, type Company, type Job } from "../data/companies";
import { isNew, postedLabel } from "../lib/freshness";
import { useRoleDetail } from "../lib/useCatalogue";
import { useAccess } from "../lib/Access";
import { backendConfigured } from "../lib/backend";
import type { Priority } from "../lib/shortlist";
import BrandMark from "./BrandMark";
import SwipeRow from "./SwipeRow";

/** One role on the phone (26 October 2026, laid out again on 16 November 2026): who is hiring and
 *  Save on the first line, the title across the full width, team, workplace and pay as quiet tags,
 *  then the posting time with Later and Apply on web. Tapping the title opens it in place. Apply
 *  on web saves it and puts it in the tracker at Prioritised, never Applied; Later keeps it saved
 *  and leaves any application work untouched. Swipes do the same as the two buttons. */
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
  // "Posted 2 days ago" reads as "2 days ago" beside the buttons; "Spotted" keeps its word.
  const when = posted.replace(/^Posted (.)/, (_, first: string) => first.toUpperCase());
  const fresh = isNew(job);
  const order = { "--role-order": Math.min(index, 10) } as CSSProperties;
  const name = lockedCompany ?? company.name;
  // The team sits in the first line when the company is not shown there.
  const tags = [showCompany ? job.team : null, where].filter((tag): tag is string => !!tag);

  if (locked) {
    const about = [showCompany ? name : null, job.team ? `${job.team} role` : null, pay, when].filter(Boolean).join(" · ");
    return (
      <article className="pr-card is-locked" style={order} data-job={job.id}>
        <button
          className="pr-locked"
          onClick={lockedCompany ? onLocked : () => window.location.assign("/job/" + encodeURIComponent(job.id))}
          aria-label={lockedCompany ? "See plans" : `Preview ${job.title} at ${name}`}
        >
          <span className="lock-tile small" aria-hidden="true">
            <Lock size={14} />
          </span>
          <span className="pr-locked-text">
            <strong className="locked-title">{lockedCompany ? "Locked role" : job.title}</strong>
            <small>{about}</small>
          </span>
          <span className="pr-unlock">{lockedCompany ? "Unlock" : "Preview"}</span>
        </button>
      </article>
    );
  }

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
      rightArmed={inTracker ? "Already in tracker" : "Release to add"}
      leftLabel="Later"
      leftArmed="Release for later"
      onRight={() => (inTracker ? onApplyWeb(null) : onApplyWeb(logo.current))}
      onLeft={onLater}
      onArm={onArm}
    >
      <article
        className={`pr-card ${open ? "is-open" : ""} ${inTracker ? "is-tracked" : ""} ${later ? "is-later" : ""}`}
        data-job={job.id}
        data-company={company.id}
      >
        <div className="pr-head">
          {showCompany ? (
            <button className="pr-company" onClick={onCompany} aria-label={`Explore ${company.name}`}>
              <span ref={logo} className="pr-logo">
                <BrandMark company={company} small />
              </span>
              <span>
                <strong>{company.name}</strong>
                <small>{company.area}</small>
              </span>
            </button>
          ) : (
            <span className="pr-team">{job.team || "Role"}</span>
          )}
          <IconButton
            className={`pr-save ${saved ? "is-saved" : ""}`}
            aria-label={`${saved ? "Unsave" : "Save"} ${job.title} at ${company.name}`}
            aria-pressed={saved}
            onClick={onSave}
          >
            <Bookmark size={18} fill={saved ? "currentColor" : "none"} />
          </IconButton>
        </div>
        <button
          className="pr-title"
          aria-expanded={open}
          aria-controls={`${id}-more`}
          aria-keyshortcuts="ArrowRight ArrowLeft"
          aria-describedby={`${id}-hint`}
          onClick={() => setOpen((v) => !v)}
          onKeyDown={keys}
        >
          <strong>{job.title}</strong>
        </button>
        {(tags.length > 0 || pay || fresh) && (
          <p className="pr-tags">
            {fresh && <b className="fresh-badge">New</b>}
            {tags.map((tag) => (
              <span key={tag}>{tag}</span>
            ))}
            {pay && <strong>{pay}</strong>}
          </p>
        )}
        <div className="pr-foot">
          <span className="pr-when">{when}</span>
          <span className="pr-actions">
            <button
              className={`pr-later ${later ? "is-on" : ""}`}
              aria-pressed={later}
              aria-label={later ? `${job.title} is kept for later` : `Keep ${job.title} at ${company.name} for later`}
              onClick={onLater}
            >
              <Clock3 size={15} aria-hidden="true" />
              <span>Later</span>
            </button>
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
              {inTracker ? (
                <span>In tracker</span>
              ) : (
                <span>
                  Apply<i> on web</i>
                </span>
              )}
            </button>
          </span>
        </div>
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
            </div>
          </div>
        </div>
      </article>
    </SwipeRow>
  );
}
