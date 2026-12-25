import { Parser } from "htmlparser2";
import { offerUrl, type ApplicationForm } from "../shared/applicationForm.ts";

// The offers API alone omits some mandatory fields, notably privacy agreements.
// Compare it with the hosted form. Leave unfamiliar fields to the employer.
function supported(html: string, form: ApplicationForm) {
  const expected = new Set(["candidate.name", "candidate.email", "candidate.cv"]);
  if (form.phone !== "off") expected.add("candidate.phone");
  // The portal uses different internal IDs from the public API. Compare the
  // question text and control types, then send only the public IDs.
  const questionFields = new Map<string, string>();
  let visibleText = "";
  const missing = new Set(expected);
  let inside = false, closed = false, unknown = false;
  const parser = new Parser({
    onopentag(tag, attrs) {
      if (tag === "form") inside = attrs.id === "offer-application-form";
      if (!inside) return;
      if (attrs["data-testid"] === "segment-legal-agreements") unknown = true;
      if (!["input", "select", "textarea"].includes(tag)) return;
      if (attrs.name === "candidate.coverLetterFile" && !("required" in attrs)) return;
      const answer = /^candidate\.openQuestionAnswers\.(\d+)\.(openQuestionId|content|flag)$/.exec(attrs.name);
      if (answer) {
        if (answer[2] === "openQuestionId") questionFields.set(answer[1], "");
        else {
          const previous = questionFields.get(answer[1]);
          if (previous === undefined || previous && previous !== answer[2]) unknown = true;
          questionFields.set(answer[1], answer[2]);
        }
        return;
      }
      if (!expected.has(attrs.name)) unknown = true;
      missing.delete(attrs.name);
    },
    ontext(text) {
      if (inside) visibleText += text;
    },
    onclosetag(tag) {
      if (tag === "form" && inside) {
        closed = true;
        inside = false;
      }
    },
  });
  parser.end(html);
  const types = [...questionFields.values()];
  return closed && !unknown && missing.size === 0 && types.length === form.questions.length &&
    form.questions.every((q, i) => visibleText.includes(q.label.trim()) &&
      types[i] === (q.kind === "boolean" ? "flag" : "content"));
}

async function read(url: string, type: string, signal: AbortSignal) {
  const response = await fetch(url, { signal, redirect: "error", cache: "no-store" });
  const reader = response.body?.getReader();
  if (!response.ok || !reader || !response.headers.get("content-type")?.startsWith(type)) {
    await reader?.cancel();
    throw Error("Unavailable form");
  }
  const chunks = [];
  let size = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    if ((size += value.length) > 2_000_000) {
      await reader.cancel();
      throw Error("Oversize form");
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

export async function applicationForm(role: { status: string; source_url: string; title: string } | null) {
  if (role?.status !== "open") return null;
  const target = offerUrl(role.source_url);
  if (!target) return null;
  try {
    const signal = AbortSignal.timeout(4500);
    const { offer } = JSON.parse(await read(target.api, "application/json", signal));
    if (offer?.status !== "published" || !Number.isSafeInteger(offer.id) ||
      offer.slug !== target.slug || offer.careers_url !== target.page ||
      offer.careers_apply_url !== target.page + "/c/new" || offer.title !== role.title ||
      !offer.company_name || (offer.close_at && !(Date.parse(offer.close_at) > Date.now())) ||
      !["required", "optional"].includes(offer.options_cv) ||
      !["required", "optional", "off"].includes(offer.options_phone) ||
      !["optional", "off"].includes(offer.options_cover_letter) ||
      offer.location_question_visible !== false || offer.dynamic_fields?.length !== 0 ||
      !Array.isArray(offer.open_questions) || offer.open_questions.length > 12) return null;
    const form: ApplicationForm = {
      id: offer.id, url: role.source_url, title: offer.title, employer: offer.company_name,
      phone: offer.options_phone, questions: [],
    };
    for (const q of offer.open_questions) {
      if (!Number.isSafeInteger(q.id) || !["boolean", "text", "string"].includes(q.kind) ||
          typeof q.required !== "boolean" || typeof q.body !== "string" ||
          !q.body.trim() || q.body.length > 1000 || /[<>]/.test(q.body)) return null;
      form.questions.push({ id: q.id, label: q.body, required: q.required, kind: q.kind });
    }
    return supported(await read(offer.careers_apply_url, "text/html", signal), form) ? form : null;
  } catch {
    return null;
  }
}
