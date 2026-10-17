import { useState } from "react";
import { Button, ButtonBase } from "@mui/material";
import { MapPin, Star, CalendarDays, PanelsTopLeft } from "lucide-react";
import { companies } from "../data/companies";
import { AppLink } from "../lib/navigation";
import BrandMark from "./BrandMark";
const monzo = companies.find((company) => company.id === "london-monzo")!;
const steps = [
  {
    label: "Find your fit",
    title: "The right role.\nIn the right place.",
    text: "Explore the map, filter for your kind of work and get to know the role before you make a move.",
    icon: MapPin,
  },
  {
    label: "Make it a priority",
    title: "Found a good one?\nKeep it close.",
    text: "Give a role Top pick status. It lands in your application tracker, ready when you are.",
    icon: Star,
  },
  {
    label: "Take it forward",
    title: "A little structure.\nA lot of possibility.",
    text: "Read the job description, apply on the employer’s site and keep your notes, next steps and application status together.",
    icon: PanelsTopLeft,
  },
];
export default function LandingJourney() {
  const [step, setStep] = useState(0);
  const [applied, setApplied] = useState(false);
  return (
    <section
      id="how-it-works"
      className="landing-section passage"
      aria-labelledby="passage-title"
    >
      <div className="passage-heading">
        <span className="landing-eyebrow">
          A GOOD FIND IS JUST THE BEGINNING
        </span>
        <h2 id="passage-title">
          From possibility.
          <br />
          <span>To a plan.</span>
        </h2>
        <p>One connected space for your next move.</p>
      </div>
      <div
        className="passage-tabs"
        role="group"
        aria-label="Explore the job journey"
      >
        {steps.map((item, index) => (
          <ButtonBase
            key={item.label}
            aria-pressed={step === index}
            onClick={() => setStep(index)}
          >
            <span>0{index + 1}</span>
            {item.label}
            <i />
          </ButtonBase>
        ))}
      </div>
      <div className="passage-body" data-step={step}>
        <div className="passage-copy" key={step}>
          <span className="passage-step-icon">
            {(() => {
              const Icon = steps[step].icon;
              return <Icon size={25} />;
            })()}
          </span>
          <h3>{steps[step].title}</h3>
          <p>{steps[step].text}</p>
          <Button
            component={AppLink}
            href={
              step === 2
                ? "/tracker?example=1"
                : `/map?job=${monzo.jobs[0].id}&view=jobs`
            }
            variant="outlined"
          >
            {step === 2
              ? "Open the example tracker"
              : "Explore the real preview"}
          </Button>
        </div>
        <div
          className="passage-demo"
          aria-label="Interactive application journey demo"
        >
          <div className="passage-demo-bar">
            <span className="passage-window-dots">
              <i />
              <i />
              <i />
            </span>
            <span>
              {step === 0
                ? "Discover / London"
                : step === 1
                  ? "Your priorities"
                  : "Application tracker"}
            </span>
            <span>TRY IT</span>
          </div>
          <div className="passage-demo-content">
            <div className="passage-board-head">
              <span>
                {step === 0
                  ? "A role worth a closer look"
                  : step === 1
                    ? "Your next opportunity"
                    : "Your next steps"}
              </span>
              <span>{step === 2 ? "1 application" : "London, UK"}</span>
            </div>
            <div className="passage-track-labels" aria-hidden={step !== 2}>
              <span>Prioritised</span>
              <span>Applied</span>
            </div>
            <div className="passage-job" data-applied={applied && step === 2}>
              <div className="passage-job-brand">
                <BrandMark company={monzo} small />
                <div>
                  <strong>Monzo</strong>
                  <span>London · Remote</span>
                </div>
                <Star size={19} fill={step > 0 ? "currentColor" : "none"} />
              </div>
              <h4>Backend Engineer III</h4>
              <span className="passage-salary">
                £85–110k <span>Engineering</span>
              </span>
              {step === 0 && (
                <p className="passage-job-description">
                  Build the systems behind a bank used by millions. Explore the
                  team, the role and what comes next.
                </p>
              )}
              {step === 1 && (
                <div className="passage-priority">
                  <Star size={15} fill="currentColor" />
                  <span>Top pick</span>
                  <span>In your tracker</span>
                </div>
              )}
              {step === 2 && (
                <div className="passage-next-step">
                  <CalendarDays size={16} />
                  <span>
                    {applied
                      ? "Follow up with the team"
                      : "Tailor CV for the backend team"}
                  </span>
                </div>
              )}
              <Button
                className="passage-demo-action"
                variant="contained"
                onClick={() => {
                  if (step < 2) setStep(step + 1);
                  else setApplied((value) => !value);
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
            </div>
            {step === 1 && (
              <div className="passage-saved-note">
                <Star size={15} />
                <span>A good find, with a place to go next.</span>
              </div>
            )}
            {step === 2 && (
              <div className="passage-activity" role="status">
                <span />
                {applied
                  ? "Marked as applied. Your next step is ready."
                  : "Ready when you are. Apply on the employer’s site."}
              </div>
            )}
          </div>
          <p className="passage-demo-disclaimer">
            Interactive demo. Your saved roles stay untouched.
          </p>
        </div>
      </div>
    </section>
  );
}
