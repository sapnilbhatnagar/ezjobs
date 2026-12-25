import { offerUrl, type ApplicationForm } from "../../shared/applicationForm";
import type { Contact } from "./cv";

export type Outcome = "sent" | "unconfirmed" | "rejected" | "previous" | "unavailable";
export async function submitApplication(
  form: ApplicationForm,
  contact: Contact,
  file: File,
  answers: FormData,
  account: string,
  recheck: () => Promise<ApplicationForm | null>,
): Promise<Outcome> {
  const target = offerUrl(form.url);
  if (!target || !contact.name.trim() || !contact.email.trim() ||
      (form.phone === "required" && !contact.phone.trim()) ||
      !/\.(pdf|docx)$/i.test(file.name) || !file.size || file.size > 5 * 1024 * 1024) return "unavailable";
  const payload = new FormData();
  payload.set("candidate[name]", contact.name.trim());
  payload.set("candidate[email]", contact.email.trim());
  if (form.phone !== "off" && contact.phone.trim()) payload.set("candidate[phone]", contact.phone.trim());
  payload.set("candidate[cv]", file);
  let index = 0;
  for (const q of form.questions) {
    const value = answers.get(String(q.id));
    if (typeof value !== "string" || !value.trim()) {
      if (q.required) return "unavailable";
      continue;
    }
    if (q.kind === "boolean" && !["true", "false"].includes(value)) return "unavailable";
    const field = "candidate[open_question_answers_attributes][" + index++ + "]";
    payload.set(field + "[open_question_id]", String(q.id));
    payload.set(field + (q.kind === "boolean" ? "[flag]" : "[content]"), value.trim());
  }
  // Coordinate browser tabs, including uncertain outcomes where a second POST
  // could duplicate a successful one. Never put the CV or contact data in storage.
  const key = "ezjobs.submission." + account + "." + form.id;
  try {
    return await navigator.locks.request<Promise<Outcome>>(key, { ifAvailable: true }, async lock => {
      if (!lock || localStorage.getItem(key)) return "previous";
      if (JSON.stringify(await recheck()) !== JSON.stringify(form)) return "unavailable";
      localStorage.setItem(key, "pending");
      try {
        const result = await fetch(target.api + "/candidates?async=true", {
          method: "POST", body: payload, redirect: "error", credentials: "omit",
          referrerPolicy: "no-referrer", signal: AbortSignal.timeout(30000),
        });
        if (result.status === 201) {
          try { localStorage.setItem(key, "accepted"); } catch { /* Receipt still stands. */ }
          return "sent";
        }
        if (result.status === 422 || result.status === 404) {
          localStorage.removeItem(key);
          return "rejected";
        }
      } catch { /* The portal may have received the upload. Never retry. */ }
      return "unconfirmed";
    });
  } catch {
    return "unavailable";
  }
}
