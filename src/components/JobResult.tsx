import { Bookmark, MapPin } from "lucide-react";
import { IconButton, Tooltip } from "@mui/material";
import BrandMark from "./BrandMark";
import { salaryLabel, type Company, type Job } from "../data/companies";
export default function JobResult({
  company,
  job,
  saved,
  selected,
  onOpen,
  onCompany,
  onSave,
  onHover,
}: {
  company: Company;
  job: Job;
  saved: boolean;
  selected: boolean;
  onOpen: () => void;
  onCompany: () => void;
  onSave: () => void;
  onHover: (id: string | null) => void;
}) {
  return (
    <article
      className={`job-result ${selected ? "selected" : ""}`}
      onMouseEnter={() => onHover(company.id)}
      onMouseLeave={() => onHover(null)}
      data-company={company.id}
      data-job={job.id}
    >
      <div className="job-result-header">
        <BrandMark company={company} small />
        <button
          className="job-company-link"
          onClick={onCompany}
          aria-label={`Explore ${company.name}`}
        >
          <strong>{company.name}</strong>
          <span>
            <MapPin size={10} />
            {company.area}
          </span>
        </button>
        <Tooltip title={saved ? "Remove saved role" : "Save role"}>
          <IconButton
            size="small"
            aria-label={`${saved ? "Unsave" : "Save"} ${job.title} at ${company.name}`}
            onClick={onSave}
          >
            <Bookmark size={17} fill={saved ? "currentColor" : "none"} />
          </IconButton>
        </Tooltip>
      </div>
      <button
        className="job-result-main"
        onClick={onOpen}
        aria-label={`View ${job.title} at ${company.name}`}
      >
        <span className="job-result-team">{job.team}</span>
        <h2>{job.title}</h2>
        <div className="job-result-meta">
          <strong>{salaryLabel(job, company.city)}</strong>
          <span>{job.workplace}</span>
          <span>{job.days}d ago</span>
        </div>
        <span className="job-result-action">View role</span>
      </button>
    </article>
  );
}
