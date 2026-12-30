import { lazy, Suspense, useEffect, useRef, useState } from "react";
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
} from "@mui/material";
import {
  Bookmark,
  BriefcaseBusiness,
  Globe,
  MapPin,
  Link2,
  Star,
  X,
} from "lucide-react";
import { type Company, type Job, salaryLabel } from "../data/companies";
import { useWorkspace } from "../lib/Workspace";
import { AppLink } from "../lib/navigation";
import { priorityFor, priorityOptions, rolePath } from "../lib/shortlist";
import BrandMark from "./BrandMark";
import { useRoleDetail } from "../lib/useCatalogue";
import ApplicationPlan from "./ApplicationPlan";
import { PASS_BENEFIT, WEEKLY_OFFER } from "../lib/accessRules";
import { useAccess } from "../lib/Access";
import { backendConfigured } from "../lib/backend";
import { postedLabel } from "../lib/freshness";
import { track, trackRole } from "../lib/analytics";
import { offerUrl } from "../../shared/applicationForm";

const ApplyWithCV = lazy(() => import("./ApplyWithCV"));

/** "Shoreditch, London", or just "Manchester" for a city-wide employer. */
function placeLine(company: { area: string; city: string }) {
  const city = company.city.split("-").map((w) => (w ? w[0]!.toUpperCase() + w.slice(1) : w)).join(" ");
  if (!city) return company.area;
  return !company.area || company.area.toLowerCase() === city.toLowerCase() ? city : `${company.area}, ${city}`;
}

export default function JobDetail({
  company,
  job,
  open,
  onClose,
  workspace = false,
}: {
  company: Company;
  job: Job;
  open: boolean;
  onClose: () => void;
  workspace?: boolean;
}) {
  const { saved, setSaved, priorities, prioritise: savePriority, applications } =
    useWorkspace();
  const viewed = useRef<string | null>(null);
  useEffect(() => {
    if (open && viewed.current !== job.id) trackRole("role_opened", job, company);
    viewed.current = open ? job.id : null;
  }, [open, job.id, company.id]);
  const prioritise = (job: Job, priority?: import("../lib/shortlist").Priority) => {
    if (!saved.includes(job.id)) trackRole("role_saved", job, company);
    savePriority(job, priority);
  };
  const record = applications.find((r) => r.jobId === job.id),
    initialPosting = job.posting;
  const access = useAccess();
  const locked = job.live && !access.canOpen(job);
  // Paid members read every description; without the flag the proxy refuses locked roles.
  const detail = useRoleDetail(
    job.id,
    !!job.live && open && !locked && !job.posting?.fullDescription,
    backendConfigured && access.active ? "full" : undefined,
  );
  const full = detail.company?.jobs.find((j) => j.id === job.id);
  const posting = full?.posting ?? initialPosting;
  const pay = salaryLabel(job, company.city);
  const closed = job.status === "closed" || full?.status === "closed";
  const [copy, setCopy] = useState("Copy link");
  const link = "https://www.ezjobs.company" + rolePath(job.id);
  const [preparing, setPreparing] = useState(false);
  const cvButton = useRef<HTMLButtonElement>(null);
  const canPrepare = job.live && !locked && !closed && !!posting?.url &&
    (!record || (!record.appliedAt && ["Prioritised", "Preparing", "Referral"].includes(record.stage)));
  const [added, setAdded] = useState(false);
  useEffect(() => {
    setCopy("Copy link");
    setAdded(false);
    setPreparing(false);
  }, [job.id, open]);
  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth={workspace ? "lg" : "md"}
      className={`job-detail-dialog ${workspace ? "is-workspace" : ""}`}
    >
      <DialogTitle className="dialog-title">
        {workspace ? "Your application workspace" : "Job description"}
        {job.live && !workspace && !closed && (
          <Button size="small" sx={{marginLeft:"auto", color:"inherit", textTransform:"none"}}
            startIcon={<Link2 size={16}/>} onClick={async () => {
              try { await navigator.clipboard.writeText(link); setCopy("Copied"); }
              catch { setCopy("Select link"); }
            }}><span aria-live="polite">{copy}</span></Button>
        )}
        <IconButton aria-label="Close job details" onClick={onClose}>
          <X size={20} />
        </IconButton>
      </DialogTitle>
      <DialogContent>
        {copy === "Select link" && <input aria-label="Role link" style={{width:"100%"}} readOnly value={link} onFocus={e => e.target.select()}/>}
        <div className="jd-workspace">
          <article className="jd-reading">
            <div className="job-preview-company">
              <BrandMark company={company} />
              <span>
                {company.name}
                <small>{posting?.location || placeLine(company)}</small>
              </span>
              <span className="sample-job-chip">
                {job.live
                  ? closed
                    ? "Closed role"
                    : "Employer posting"
                  : posting
                    ? "Source snapshot"
                    : "Example role"}
              </span>
            </div>
            <h2 className="preview-title">{job.title}</h2>
            <div className="preview-meta">
              {job.live && job.team && <span>{job.team}</span>}
              {(job.locationScope === "country" || (company.area && company.area !== posting?.location)) && (
                <span>
                  <MapPin size={14} />
                  {job.locationScope === "country" ? "Country-wide" : company.area}
                </span>
              )}
              {job.workplace !== "Not stated" && (
                <span>
                  <BriefcaseBusiness size={14} />
                  {job.workplace}
                </span>
              )}
              {pay !== "Not listed" && <span>{pay}{job.salary ? " / year" : ""}</span>}
              {job.live && <span>{postedLabel(job)}</span>}
            </div>
            <div className="preview-priorities">
              <h3>Where does this role fit?</h3>
              <p>Top picks are added to your application tracker.</p>
              <div role="group" aria-label="Role priority">
                {priorityOptions.map((option) => (
                  <button
                    key={option.value}
                    aria-pressed={
                      saved.includes(job.id) &&
                      priorityFor(job.id, priorities) === option.value
                    }
                    onClick={() => {
                      prioritise(job, option.value);
                      if (option.value === "top") {
                        setAdded(true);
                        if (canPrepare) setPreparing(true);
                      }
                    }}
                  >
                    {option.value === "top" && <Star size={14} />}{" "}
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
            {canPrepare && posting?.url && !preparing && (
              <Button ref={cvButton} variant="outlined" onClick={() => setPreparing(true)}>
                {job.id.startsWith("recruitee-") && offerUrl(posting.url) ? "Check auto-apply availability" : "Prepare with CV"}
              </Button>
            )}
            {preparing && open && job.live && !locked && !closed && posting?.url && (
              <Suspense fallback={<p role="status">Opening application…</p>}>
                <ApplyWithCV key={job.id + posting.url} job={job} company={company.name}
                  onDismiss={() => {
                    setPreparing(false);
                    requestAnimationFrame(() => cvButton.current?.focus());
                  }}
                  url={posting.url} description={posting.fullDescription || posting.summary || ""} />
              </Suspense>
            )}
            <div className="jd-description">
              {locked ? (
                <>
                  <h3>Job preview</h3>
                  {closed ? (
                    <p>The employer has closed this posting. Your application plan stays available.</p>
                  ) : (
                    <>
                      <p>Your application plan stays available. {PASS_BENEFIT}</p>
                      <p><strong>{WEEKLY_OFFER}</strong></p>
                      <a href={link} target="_blank" rel="noopener noreferrer">Read the free preview</a>
                    </>
                  )}
                </>
              ) : job.live ? (
                <>
                  <h3>Job description</h3>
                  {detail.error && <p role="alert">{detail.error}</p>}
                  {!posting?.fullDescription && !detail.error && (
                    <p role="status">
                      {closed ? "The full description is no longer available here."
                        : posting?.url ? "You can also read the full description on the employer’s application page."
                        : "The full description is not available here."}
                    </p>
                  )}
                  <div className="live-job-description">
                    {(posting?.fullDescription ?? posting?.summary ?? "")
                      .split(/\n\n+/)
                      .map((text, index) => (
                        <p key={index}>{text}</p>
                      ))}
                  </div>
                </>
              ) : (
                <>
                  <h3>About the opportunity</h3>
                  <p>
                    {posting?.summary ||
                      `This example ${job.team.toLowerCase()} role at ${company.name} is included to review the EzJobs application journey. ${company.description}`}
                  </p>
                  <h3>What you would work on</h3>
                  <ul className="jd-bullets">
                    {(
                      posting?.responsibilities || [
                        "Plan and deliver projects with your team.",
                        "Collaborate across disciplines and explain your decisions.",
                        "Take ownership of quality and customer outcomes.",
                      ]
                    ).map((text) => (
                      <li key={text}>{text}</li>
                    ))}
                  </ul>
                  <h3>What the team is looking for</h3>
                  <ul className="jd-bullets">
                    {(
                      posting?.requirements || [
                        "Experience relevant to the role and its level.",
                        "Thoughtful communication and a collaborative approach.",
                        "These are example requirements for prototype review.",
                      ]
                    ).map((text) => (
                      <li key={text}>{text}</li>
                    ))}
                  </ul>
                </>
              )}
              {!locked && <div className="jd-source">
                <Globe size={17} />
                <div>
                  <strong>
                    {job.live || posting
                      ? closed
                        ? "This role is marked closed"
                        : "Employer posting"
                      : "Illustrative job description"}
                  </strong>
                  <p>
                    {closed
                      ? "This posting is no longer accepting applications."
                      : job.live
                      ? `${posting?.checkedAt ? "Refreshed " + posting.checkedAt.split("-").reverse().join("/") + ". " : ""}Check the employer posting for current availability.`
                      : posting
                        ? `EzJobs summary of the source posting, checked ${posting.checkedAt.split("-").reverse().join("/")}. Read the employer page for the full JD, current availability and application form.`
                        : "This role has no live application endpoint. The company website is available for independent research."}
                  </p>
                  {posting?.url ? (
                    <a
                      href={posting.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Read full employer posting
                    </a>
                  ) : company.website && (
                    <a
                      href={company.website}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Research this company
                    </a>
                  )}
                </div>
              </div>}
            </div>
            {added && (
              <p role="status" className="jd-added">
                Added to your tracker. Your next step is ready when you are.
              </p>
            )}
          </article>
          {workspace && record && (
            <ApplicationPlan key={record.jobId} record={record} postingClosed={closed} />
          )}
        </div>
      </DialogContent>
      <DialogActions className="jd-actions">
        <Button
          variant="outlined"
          startIcon={
            <Bookmark
              size={16}
              fill={saved.includes(job.id) ? "currentColor" : "none"}
            />
          }
          onClick={() => {
            if (!saved.includes(job.id)) trackRole("role_saved", job, company);
            setSaved((current) =>
              current.includes(job.id)
                ? current.filter((id) => id !== job.id)
                : [...current, job.id],
            );
          }}
        >
          {saved.includes(job.id) ? "Remove save" : "Save role"}
        </Button>
        {!workspace &&
          (record ? (
            <Button
              component={AppLink}
              href={`/tracker?role=${encodeURIComponent(job.id)}`}
              variant="contained"
            >
              Open in tracker
            </Button>
          ) : (
            <Button
              variant="contained"
              onClick={() => {
                prioritise(job);
                if (canPrepare) setPreparing(true);
                setAdded(true);
              }}
            >
              Prioritise for application
            </Button>
          ))}
        {locked && !closed ? (
          <Button variant="contained" onClick={() => {
            track("locked_role_clicked", { surface: "detail" });
            access.openPaywall(job.title, job.id);
          }}>
            View passes
          </Button>
        ) : !locked && posting?.url && (
          <Button
            component="a"
            className="employer-apply-action"
            onClick={() => track("employer_visit", { surface: "detail" })}
            href={posting.url}
            target="_blank"
            rel="noopener noreferrer"
            variant={workspace ? "contained" : "outlined"}
          >
            {closed
              ? "View employer posting"
              : "Apply on employer portal"}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
