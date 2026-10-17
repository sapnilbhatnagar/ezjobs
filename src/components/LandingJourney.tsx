import { useState } from "react";
import { Button, ButtonBase } from "@mui/material";
import { Star, CalendarDays, NotebookPen, Plus } from "lucide-react";
import { companies } from "../data/companies";
import { AppLink } from "../lib/navigation";
import BrandMark from "./BrandMark";
const monzo = companies.find((c) => c.id === "london-monzo")!;
export default function LandingJourney() {
  const [step, setStep] = useState(0);
  const [applied, setApplied] = useState(false);
  return (
    <section
      className="landing-section workflow-feature"
      id="your-tracker"
      aria-labelledby="workflow-title"
    >
      <div className="workflow-heading">
        <div>
          <span className="feature-number">03 / TAKE IT FORWARD</span>
          <h2 id="workflow-title">
            Less tab juggling.
            <br />
            More applications moving.
          </h2>
        </div>
        <div>
          <p>
            Make a role a Top pick and it joins your tracker. Keep the next
            step, notes and application status with the job, from first interest
            to final decision.
          </p>
          <Button
            component={AppLink}
            href="/tracker?example=1"
            variant="outlined"
          >
            Explore the example tracker
          </Button>
        </div>
      </div>
      <div className="workflow-window" data-step={step}>
        <div className="workflow-topbar">
          <span>
            <Star size={18} /> Your application workspace
          </span>
          <span>Interactive demo</span>
        </div>
        <div className="workflow-layout">
          <aside className="workflow-sidebar">
            <strong>Try the journey</strong>
            {[
              "Choose a Top pick",
              "Prepare your application",
              "Update your stage",
            ].map((title, index) => (
              <ButtonBase
                key={title}
                aria-pressed={step === index}
                onClick={() => setStep(index)}
              >
                <span>0{index + 1}</span>
                {title}
              </ButtonBase>
            ))}
            <p>This demo stays separate from your saved roles.</p>
          </aside>
          <div className="workflow-board">
            <div className="workflow-board-heading">
              <h3>
                {step === 0 ? "A role to prioritise" : "Your applications"}
              </h3>
              <span>{step === 0 ? "London, UK" : "1 role in progress"}</span>
            </div>
            <div className="workflow-columns">
              <div>
                <span className="workflow-column-label">
                  <i />
                  Prioritised <b>{applied && step === 2 ? 0 : 1}</b>
                </span>
              </div>
              <div>
                <span className="workflow-column-label">
                  <i />
                  Applied <b>{applied && step === 2 ? 1 : 0}</b>
                </span>
              </div>
              <article
                className="workflow-job"
                data-applied={applied && step === 2}
              >
                <div className="workflow-job-brand">
                  <BrandMark company={monzo} small />
                  <span>
                    <strong>Monzo</strong>
                    <small>London · Remote</small>
                  </span>
                  <Star size={18} fill={step > 0 ? "currentColor" : "none"} />
                </div>
                <h4>Backend Engineer III</h4>
                <p>£85–110k · Engineering</p>
                {step > 0 && (
                  <span className="workflow-priority">Top pick</span>
                )}
                <div className="workflow-next">
                  <NotebookPen size={16} />
                  <span>
                    {step === 0
                      ? "Read the role and decide if it fits."
                      : applied
                        ? "Follow up with the hiring team"
                        : "Tailor CV for the backend team"}
                  </span>
                </div>
                <Button
                  className="workflow-action"
                  variant="contained"
                  onClick={() => {
                    if (step < 2) setStep(step + 1);
                    else setApplied(!applied);
                  }}
                >
                  {step === 0
                    ? "Try making it a Top pick"
                    : step === 1
                      ? "See it in the tracker"
                      : applied
                        ? "Reset the demo"
                        : "Try marking as applied"}
                </Button>
              </article>
              <div className="workflow-empty" aria-hidden="true">
                <Plus size={21} />
                <span>
                  {applied && step === 2
                    ? "Room for your next Top pick"
                    : "Your next stage starts here"}
                </span>
              </div>
            </div>
            <div className="workflow-status" role="status">
              <CalendarDays size={16} />
              {step === 0
                ? "Choose a Top pick to start planning."
                : step === 1
                  ? "Added to your tracker. Your next step has a home."
                  : applied
                    ? "Marked as applied. Keep your follow-up with the role."
                    : "Apply on the employer’s site, then update your stage here."}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
