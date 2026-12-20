import { Bookmark, Lock, MapPin, Star, Ellipsis } from "lucide-react";
import { isNew, postedLabel } from "../lib/freshness";
import { IconButton } from "@mui/material";
import Tooltip from "./Tooltip";
import BrandMark from "./BrandMark";
import { salaryLabel, workplaceLabel, type Company, type Job } from "../data/companies";
import { priorityLabel, type Priority } from "../lib/shortlist";
export default function JobResult({
  company,
  job,
  saved,
  locked = false,
  lockedCompany,
  selected,
  onOpen,
  onCompany,
  onSave,
  onHover,
  priority,
  onPriority,
}: {
  company: Company;
  job: Job;
  saved: boolean;
  locked?: boolean;
  /** Set when the whole company is hidden on Free: its name, logo and title stay masked. */
  lockedCompany?: string;
  selected: boolean;
  onOpen: () => void;
  onCompany: () => void;
  onSave: () => void;
  onHover: (id: string | null) => void;
  priority?: Priority;
  onPriority?: (anchor: HTMLElement) => void;
}) {
  return (
    <article
      className={`job-result ${selected ? "selected" : ""} ${saved ? "is-saved" : ""} ${locked ? "is-locked" : ""}`}
      onMouseEnter={() => onHover(company.id)}
      onMouseLeave={() => onHover(null)}
      data-company={company.id}
      data-job={job.id}
    >
      <div className="job-result-header">
        {lockedCompany ? (
          <span className="lock-tile small" aria-hidden="true">
            <Lock size={14} />
          </span>
        ) : (
          <BrandMark company={company} small />
        )}
        <button
          className="job-company-link"
          onClick={onCompany}
          aria-label={lockedCompany ? `${lockedCompany}, locked on Free` : `Explore ${company.name}`}
        >
          <strong>{lockedCompany ?? company.name}</strong>
          <span>
            <MapPin size={10} />
            {company.area}
          </span>
        </button>
        <Tooltip title={locked ? "Unlock to save" : saved ? "Remove saved role" : "Save role"}>
          <IconButton
            size="small"
            aria-label={`${saved ? "Unsave" : "Save"} ${job.title} at ${company.name}`}
            onClick={onSave}
          >
            {locked ? (
              <Lock size={16} />
            ) : (
              <Bookmark size={17} fill={saved ? "currentColor" : "none"} />
            )}
          </IconButton>
        </Tooltip>
      </div>
      <button
        className="job-result-main"
        onClick={locked && !lockedCompany ? () => window.location.assign("/job/" + encodeURIComponent(job.id)) : onOpen}
        aria-label={
          locked && !lockedCompany ? `Preview ${job.title} at ${company.name}` : locked
            ? `Locked role at ${lockedCompany ?? company.name}. See plans to unlock`
            : `View ${job.title} at ${company.name}`
        }
      >
        <span className="job-result-team">{job.team}</span>
        <h2 className={locked ? "locked-title" : undefined}>
          {lockedCompany ? "Locked role" : job.title}
        </h2>
        {isNew(job) && <b className="fresh-badge">New</b>}
        <div className="job-result-meta">
          {!(job.live && job.salaryMin == null && job.salaryMax == null) && (
            <strong>{salaryLabel(job, company.city)}</strong>
          )}
          {workplaceLabel(job, company.city) && <span>{workplaceLabel(job, company.city)}</span>}
          <span className="job-result-posted">
            {!job.live && job.posting ? "Source snapshot" : postedLabel(job)}
          </span>
        </div>
        <span className="job-result-action">
          {lockedCompany ? "Unlock role" : locked ? "Preview role" : "View role"}
        </span>
      </button>
      {!locked && job.posting?.url && job.status !== "closed" && (
        // Straight to the employer's own posting; the description stays one click away.
        <a
          className="job-apply"
          href={job.posting.url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Apply for ${job.title} at ${company.name} on the employer's site, opens in a new tab`}
        >
          Apply
        </a>
      )}
      {priority && onPriority && (
        <button
          className={`priority-control priority-${priority}`}
          aria-label={`Change priority for ${job.title} at ${company.name}`}
          aria-haspopup="menu"
          onClick={(event) => onPriority(event.currentTarget)}
        >
          <Star size={14} fill={priority === "top" ? "currentColor" : "none"} />
          {priorityLabel(priority)}
          <Ellipsis size={16} />
        </button>
      )}
    </article>
  );
}
