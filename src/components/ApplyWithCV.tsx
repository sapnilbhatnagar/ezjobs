import { useEffect, useMemo, useRef, useState, type ReactNode, type FormEvent } from "react";
import { FileText, Shield } from "lucide-react";
import { Button } from "@mui/material";
import { offerUrl, type ApplicationForm } from "../../shared/applicationForm";
import { extensionTarget } from "../../shared/extensionTarget";
import { useAuth } from "../lib/Auth";
import { useAccess } from "../lib/Access";
import { useWorkspace } from "../lib/Workspace";
import { fetchApplicationForm } from "../lib/useCatalogue";
import { contactDetails, readCV, sharedTerms, type Contact } from "../lib/cv";
import { submitApplication, type Outcome } from "../lib/submitApplication";
import type { Job } from "../data/companies";
import "../apply.css";

const messages: Record<Outcome, string> = {
  sent: "Recruitee accepted this application. Check your email for confirmation.",
  previous: "An application was already attempted in this browser. Check your email or the portal before applying again.",
  unconfirmed: "Receipt is uncertain. Check your email or contact the employer before reapplying.",
  rejected: "The portal did not accept the application. Check the employer’s form for details.",
  unavailable: "We couldn’t verify this form. Nothing was sent. Finish on the employer portal.",
};

export default function ApplyWithCV({ job, company, url, description, onDismiss, onSending, rolePicker }: {
  rolePicker?: ReactNode;
  job?: Job; onSending?: (sending: boolean) => void; company: string; url: string; description: string; onDismiss: () => void;
}) {
  const { user } = useAuth();
  const { active } = useAccess();
  const { applications, prioritise, move, loading, conflicts } = useWorkspace();
  const record = applications.find(r => r.jobId === job?.id);
  const eligible = !record || (!record.appliedAt && ["Prioritised", "Preparing", "Referral"].includes(record.stage));
  const [checked, setForm] = useState<ApplicationForm | null>();
  const form = job && checked;
  const [file, setFile] = useState<File>();
  const [details, setDetails] = useState<Contact>();
  const [text, setText] = useState("");
  const terms = useMemo(() => text && description ? sharedTerms(text, description) : [], [text, description]);
  const [cvStatus, setCVStatus] = useState("");
  const [status, setStatus] = useState("");
  const [sending, setSending] = useState(false);
  const [outcome, setOutcome] = useState<Outcome>();
  const attempt = useRef(false);
  const mounted = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  const fill = useRef<HTMLButtonElement>(null);
  const target = extensionTarget(url);
  const installed = document.documentElement.dataset.ezjobsApply === "1";
  const direct = job?.id.startsWith("recruitee-") && !!offerUrl(url);
  useEffect(() => {
    mounted.current = true;
    const controller = new AbortController();
    setForm(undefined);
    setStatus("");
    setOutcome(undefined);
    attempt.current = false;
    if (direct && job) {
      fetchApplicationForm(job.id, active, AbortSignal.any([controller.signal, AbortSignal.timeout(12000)])).then(result => {
        if (!controller.signal.aborted)
          setForm(result?.url === url && result.title === job.title ? result : null);
      }).catch(() => { if (!controller.signal.aborted) setForm(null); });
    }
    return () => { mounted.current = false; controller.abort(); };
  }, [active, job?.id, direct, url, job?.title]);

  useEffect(() => {
    const button = fill.current;
    function finish(event: Event) {
      setStatus((event as CustomEvent).detail === "opened"
        ? "Review the details and submit on the employer portal."
        : "Couldn’t fill this form. Open the employer portal to finish.");
    }
    button?.addEventListener("ezjobs-fill-status", finish);
    return () => button?.removeEventListener("ezjobs-fill-status", finish);
  }, [file, installed, target]);

  async function choose(selected?: File) {
    setText("");
    setFile(undefined);
    setDetails(undefined);
    setStatus("");
    if (!selected) return setCVStatus("");
    setCVStatus("Reading your CV on this device…");
    try {
      const text = await readCV(selected);
      if (input.current?.files?.[0] !== selected) return;
      setDetails(contactDetails(text));
      setText(text);
      setFile(selected);
      setCVStatus("");
    } catch (error) {
      if (input.current?.files?.[0] === selected) setCVStatus((error as Error).message);
    }
  }

  const blocked = !job || loading || !!conflicts?.[job.id] || !eligible || sending || !!outcome;
  const upload = file && /\.(pdf|docx)$/i.test(file.name);
  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!job || !form || form.url !== url || form.title !== job.title || !file || !details || !upload || blocked || attempt.current) return;
    attempt.current = true;
    const answers = new FormData(event.currentTarget);
    onSending?.(true);
    setSending(true);
    setStatus("");
    const result = await submitApplication(form, details, file, answers, user?.id ?? "guest", async () => {
      const latest = await fetchApplicationForm(job.id, active, AbortSignal.timeout(12000));
      return mounted.current ? latest : null;
    });
    setOutcome(result);
    setSending(false);
    onSending?.(false);
    if (result === "sent") {
      if (!record) prioritise(job);
      move(job.id, "Applied");
    }
    setDetails(undefined);
    setText("");
    setFile(undefined);
  }

  const chooser = <input ref={input} type="file" name="cv" required accept=".pdf,.docx,.txt" disabled={sending}
    aria-label={file ? "Replace CV" : "Choose your CV"}
    onChange={e => void choose(e.currentTarget.files?.[0])} />;

  return (
    <form id="ezjobs-cv" aria-label="Apply with your CV" className={"cv-apply ph-no-capture" + (rolePicker ? " aa-columns" : "")} onSubmit={send} autoComplete="off"
      onKeyDown={e => {
        if (e.key === "Enter" && e.target instanceof HTMLInputElement && e.target.type !== "file") e.preventDefault();
      }}>
      {rolePicker && !outcome && <>
        <section className="aa-cv">
          <div className="aa-heading">
            <h2><span>1</span> Add your CV</h2>
            {file && <button type="button" disabled={sending} onClick={() => {
              if (input.current) { input.current.value = ""; input.current.focus(); }
              void choose();
            }}>Remove CV</button>}
          </div>
          <label className="aa-drop">
            <FileText aria-hidden="true" />
            <strong>{file ? file.name : "Drop your CV here"}</strong>
            <span>{file ? upload ? "Ready to attach" : "Text only, for preparation" : "PDF, DOCX or TXT up to 5 MB"}</span>
            <span className="aa-choose">{file ? "Replace CV" : "Choose a file"}</span>
            {chooser}
          </label>
          {cvStatus && <p role="status">{cvStatus}</p>}
          <p className="aa-private"><Shield size={15} aria-hidden="true" /> Your CV stays on this device until you share it.</p>
        </section>
        {rolePicker}
      </>}
      <div className={rolePicker ? "aa-review" : undefined}>
        {rolePicker ? <h2>{!outcome && <span>3</span>}{outcome ? outcome === "sent" ? "Application sent" : "Application status" : "Review your application"}</h2> :
          <h3>{job ? form ? "Auto Apply" : "Prepare your application" : "Your CV"}</h3>}
        {outcome && <p role="status">{messages[outcome]}</p>}
        {!outcome && <>
          {rolePicker ? !job && <p role="status">Choose a role to see how to apply.</p> :
            <p>{job && <>For <strong>{job.title}</strong> at {company}. </>}Your CV stays on this device until you share it.</p>}
          {direct && form === undefined && <p role="status">Checking the employer’s form…</p>}
          {form ? <p>Review your details before sending them directly to {form.employer} through Recruitee.</p> :
            job && (!direct || form === null) && <p>Copy your details and finish on the employer’s site.</p>}
          <fieldset disabled={sending}>
            {!rolePicker && <label>Choose your CV · PDF, DOCX or TXT up to 5 MB
              {chooser}
            </label>}
            {!rolePicker && cvStatus && <p role="status">{cvStatus}</p>}
            {file && details && <>
              {terms.length > 0 && <p>Words in both your CV and this posting · {terms.join(", ")}</p>}
              <div className="cv-contact">
                {(["name", "email", "phone"] as const).map(field => field === "phone" && form?.phone === "off" ? null :
                  <label key={field}>
                    {{ name: "Full name", email: "Email", phone: "Phone" }[field]}
                    {field === "phone" && form?.phone !== "required" && " (optional)"}
                    <input name={field} type={field === "email" ? "email" : field === "phone" ? "tel" : "text"}
                      maxLength={180} required={field !== "phone" || form?.phone === "required"} pattern={field === "email" ? undefined : ".*\\S.*"}
                      value={details[field]} onChange={e => setDetails({ ...details, [field]: e.target.value })}/>
                  </label>)}
              </div>
              {!upload && (form || target) && <p>Attach a PDF or DOCX.</p>}
              {upload && form && <>
                {form.questions.map(q => <label key={url + ":" + q.id}>{q.label}{!q.required && " (optional)"}
                  {q.kind === "boolean" ? <select required={q.required} name={String(q.id)} defaultValue="">
                    <option value="">Choose an answer</option><option value="true">Yes</option><option value="false">No</option>
                  </select> : <textarea name={String(q.id)} required={q.required} maxLength={3000} rows={2}/>}
                </label>)}
                <p>Send {file.name}, your details and answers for this role only.</p>
                <Button type="submit" disabled={blocked} variant="contained">
                  {sending ? "Sending application…" : "Send application to " + form.employer}
                </Button>
                {sending && <p role="status">Keep this tab open until the employer responds.</p>}
              </>}
              {upload && target && (installed ? <>
                <p>Share your contact details and CV with the employer’s form. The portal may upload your CV immediately. Review and submit there.</p>
                <Button id="ezjobs-fill" type="button" ref={fill} data-url={target} disabled={blocked} variant="contained">
                  Fill employer form
                </Button>
              </> : <details>
                <summary>Fill this form with the EzJobs Chrome extension</summary>
                <p>It fills contact fields and attaches your CV where supported. Review and submit on the portal.</p>
                <p><a href="/ezjobs-apply.zip" download>Download the extension</a>, unzip it, then open chrome://extensions. Turn on Developer mode, choose Load unpacked and select the folder. Reload EzJobs and choose your CV again.</p>
              </details>)}
            </>}
          </fieldset>
          {status && <p role="status">{status}</p>}
        </>}
        <div className="cv-options">
          {url && outcome !== "sent" && <a href={url} target="_blank" rel="noopener noreferrer">Open employer form</a>}
          {(rolePicker ? !!outcome : job || file) && <Button type="button" disabled={sending} onClick={onDismiss}>{file && !outcome ? "Discard CV" : "Close"}</Button>}
        </div>
      </div>
    </form>
  );
}
