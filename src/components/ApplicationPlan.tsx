import { useEffect, useRef, useState } from "react";
import { Button, MenuItem, Select } from "@mui/material";
import { stages, stageHints, type ApplicationRecord } from "../lib/tracker";
import { useWorkspace } from "../lib/Workspace";
export default function ApplicationPlan({
  record,
}: {
  record: ApplicationRecord;
}) {
  const { move, update } = useWorkspace();
  const [nextStep, setNextStep] = useState(record.nextStep),
    [notes, setNotes] = useState(record.notes),
    [due, setDue] = useState(
      record.followUp ? record.followUp.split("-").reverse().join("/") : "",
    ),
    [error, setError] = useState("");
  const latest = useRef({ nextStep, notes });
  latest.current = { nextStep, notes };
  useEffect(() => {
    const timer = setTimeout(
      () => update(record.jobId, { nextStep, notes }),
      500,
    );
    return () => clearTimeout(timer);
  }, [nextStep, notes, record.jobId]);
  useEffect(() => () => update(record.jobId, latest.current), [record.jobId]);
  function saveDate() {
    if (!due.trim()) {
      setError("");
      update(record.jobId, { followUp: "" });
      return;
    }
    const parts = due.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (parts) {
      const iso = `${parts[3]}-${parts[2]}-${parts[1]}`;
      const date = new Date(`${iso}T12:00:00Z`);
      if (!isNaN(date.getTime()) && date.toISOString().startsWith(iso)) {
        setError("");
        update(record.jobId, { followUp: iso });
        return;
      }
    }
    setError("Use a valid date in DD/MM/YYYY format.");
  }
  return (
    <section className="application-plan" aria-label="Application plan">
      <span className="mini-eyebrow">YOUR NEXT STEP</span>
      <h3>Make this one count.</h3>
      <p>{stageHints[record.stage]}</p>
      <label>
        Application stage
        <Select
          size="small"
          value={record.stage}
          inputProps={{ "aria-label": "Application stage" }}
          onChange={(e) =>
            move(record.jobId, e.target.value as ApplicationRecord["stage"])
          }
        >
          {stages.map((s) => (
            <MenuItem key={s} value={s}>
              {s}
            </MenuItem>
          ))}
        </Select>
      </label>
      {record.stage !== "Applied" &&
        record.stage !== "Interview" &&
        record.stage !== "Offer" &&
        record.stage !== "Closed" && (
          <Button
            variant="contained"
            onClick={() => move(record.jobId, "Applied")}
          >
            Mark as applied
          </Button>
        )}
      <small className="submission-note">
        Open the employer posting to apply. Mark applied after you have
        submitted.
      </small>
      <label>
        Next step
        <input
          value={nextStep}
          maxLength={240}
          onChange={(e) => setNextStep(e.target.value)}
          onBlur={() => update(record.jobId, { nextStep })}
          placeholder="e.g. Adapt my CV to this role"
        />
      </label>
      <label>
        Follow-up date
        <input
          value={due}
          onChange={(e) => setDue(e.target.value)}
          onBlur={saveDate}
          placeholder="DD/MM/YYYY"
          inputMode="numeric"
          maxLength={10}
          aria-invalid={!!error}
          aria-describedby="followup-help"
        />
      </label>
      <small id="followup-help" role={error ? "alert" : undefined}>
        {error || "Optional. Use DD/MM/YYYY."}
      </small>
      <label>
        My notes
        <textarea
          value={notes}
          maxLength={5000}
          rows={4}
          onChange={(e) => setNotes(e.target.value)}
          onBlur={() => update(record.jobId, { notes })}
          placeholder="Contacts, preparation, questions to ask..."
        />
      </label>
      <span className="plan-save-state" role="status">
        {notes === record.notes && nextStep === record.nextStep
          ? "Saved in this browser"
          : "Saving changes..."}
      </span>
      <h4>Activity</h4>
      <ol className="application-history">
        {record.events.slice(0, 5).map((event, i) => (
          <li key={`${event.at}-${i}`}>
            <span>{event.text}</span>
            <time dateTime={event.at}>
              {new Date(event.at).toLocaleDateString("en-GB", {
                day: "numeric",
                month: "short",
              })}
            </time>
          </li>
        ))}
      </ol>
    </section>
  );
}
