import type { IncomingMessage, ServerResponse } from "node:http";
import { rolePath } from "../shared/rolePath.ts";
import { serviceRpc } from "./serviceRpc.ts";

const site = "https://www.ezjobs.company", index = "https://ezjobs-index.sapnilbhatnagar07.workers.dev";
// One index request per search plus the database and email batch calls must fit
// in 50 Worker subrequests. Remaining searches stay due, oldest first.
const EACH_RUN = 40, SHOWN = 10, WEEK = 7 * 86400_000;
/** What a followed search may ask the index. The browser wrote it, so nothing else is passed on. */
const KEYS = ["city", "country", "query", "roles", "team", "workplace", "company", "min_salary", "senior_only", "sponsor_only", "tech_only"];
interface Due { id: string; email: string; label: string; ask: string; search: string }
interface Role { id: string; title: string; location_label: string; workplace: string; company: { name: string } }

const esc = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const line = (text: string) => text.replace(/\s+/g, " ").trim();

/** New jobs of the past week for one search, from both the live catalogue's roles and the wider index. */
export async function newRoles(ask: string, now = Date.now()) {
  const asked = new URLSearchParams(ask), query = new URLSearchParams({ all: "true", limit: String(SHOWN), since: new Date(now - WEEK).toISOString() });
  for (const key of KEYS) if (asked.has(key)) query.set(key, asked.get(key)!);
  const response = await fetch(`${index}/roles?${query}`, { signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw Error("index_unavailable");
  const page = await response.json();
  return { total: page.total as number, roles: page.items as Role[] };
}

export function jobEmail(alert: Due, total: number, roles: Role[]) {
  // Reopen the same rolling week, even when the original session had a job open or a different date filter.
  const saved = new URLSearchParams(alert.search);
  const params = new URLSearchParams({ posted: "7", utm_source: "job-email" });
  for (const key of ["city", "country", "q", "role", "department", "work", "employer", "industry", "visa", "senior", "sort"])
    if (saved.has(key)) params.set(key, saved.get(key)!);
  const label = line(alert.label), all = `${site}/?${params}`, stop = `${site}/api/account?stop=${alert.id}`, count = `${total.toLocaleString("en-GB")} new ${total === 1 ? "job" : "jobs"} this week`;
  const rows = roles.map((r) => ({ link: `${site}${rolePath(r.id)}?utm_source=job-email`, title: line(r.title), where: [r.company.name, r.location_label, r.workplace === "Not stated" ? "" : r.workplace].map((x) => line(x ?? "")).filter((x, i, a) => x && a.indexOf(x) === i).join(" · ") }));
  const why = "You get this once a week because you asked EzJobs to email you new jobs for this search.";
  return {
    from: "EzJobs <ezjobs@ezpost.tech>", to: [alert.email], subject: `${count}: ${label}`.slice(0, 180),
    headers: { "List-Unsubscribe": `<${stop}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
    text: [`${count}`, label, "", ...rows.flatMap((r) => [r.title, r.where, r.link, ""]), `See all of them: ${all}`, "", why, `Stop this email: ${stop}`].join("\n"),
    html: `<!doctype html><html lang="en"><body style="margin:0;background:#f4ecdf;color:#26241f;font:16px/1.5 -apple-system,Segoe UI,Arial,sans-serif"><div style="max-width:560px;margin:0 auto;padding:28px 18px">
<p style="margin:0 0 18px;font-weight:700">EzJobs</p><h1 style="margin:0;font-size:24px;line-height:1.25">${esc(count)}</h1><p style="margin:4px 0 20px;color:#6b6456">${esc(label)}</p>
<div style="background:#fff;border:1px solid #e2d6c3;border-radius:12px;padding:4px 18px">${rows.map((r, i) => `<p style="margin:0;padding:14px 0;${i ? "border-top:1px solid #eee4d4" : ""}"><a href="${esc(r.link)}" style="color:#26241f;font-weight:600">${esc(r.title)}</a><br><span style="color:#6b6456;font-size:14px">${esc(r.where)}</span></p>`).join("")}</div>
<p style="margin:22px 0"><a href="${esc(all)}" style="display:inline-block;background:#83643a;color:#fff;text-decoration:none;font-weight:600;border-radius:8px;padding:11px 18px">See all of them</a></p>
<p style="margin:0;color:#6b6456;font-size:13px">${why} <a href="${stop}" style="color:#6b6456">Stop this email</a></p></div></body></html>`,
  };
}

/** One run a day. A search is marked only after its email was accepted, so a failed run is tried again the next day. */
export async function sendJobAlerts() {
  const key = process.env.RESEND_API_KEY;
  if (!key) throw Error("email_not_configured");
  const due = await serviceRpc<Due[]>("ezjobs_due_job_alerts", { p_limit: EACH_RUN });
  const emails: ReturnType<typeof jobEmail>[] = [], done: string[] = [];
  let failed = 0;
  for (let at = 0; at < due.length; at += 8)
    await Promise.all(due.slice(at, at + 8).map(async (alert) => {
      try {
        const { total, roles } = await newRoles(alert.ask);
        // A week without anything new is a week without an email.
        if (roles.length) emails.push(jobEmail(alert, total, roles));
        done.push(alert.id);
      } catch { failed++; }
    }));
  if (emails.length) {
    const response = await fetch("https://api.resend.com/emails/batch", {
      method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "Idempotency-Key": "job-emails-" + new Date().toISOString().slice(0, 10) },
      body: JSON.stringify(emails), signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) throw Error("email_refused_" + response.status);
  }
  if (done.length) await serviceRpc("ezjobs_sent_job_alerts", { p_ids: done });
  return { due: due.length, sent: emails.length, failed };
}

/** The "stop" link. Mail scanners open links, so opening it only asks, and the button or the mail app's own button stops it. */
export async function stopJobAlert(req: IncomingMessage, res: ServerResponse, id: string) {
  const page = (status: number, title: string, body: string) => {
    res.statusCode = status;
    for (const [name, value] of [["Content-Type", "text/html; charset=utf-8"], ["Cache-Control", "no-store"], ["X-Robots-Tag", "noindex"], ["Referrer-Policy", "no-referrer"], ["X-Content-Type-Options", "nosniff"]]) res.setHeader(name, value);
    res.end(`<!doctype html><html lang="en"><meta name="viewport" content="width=device-width"><title>${title} | EzJobs</title><body style="margin:0;background:#f4ecdf;color:#26241f;font:17px/1.5 -apple-system,Segoe UI,Arial,sans-serif"><main style="max-width:460px;margin:12vh auto;padding:0 20px"><p style="font-weight:700">EzJobs</p><h1 style="font-size:26px;line-height:1.25">${title}</h1>${body}</main></body></html>`);
  };
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id)) return page(400, "This link is not complete", "<p>Open it again from the email.</p>");
  if (req.method === "GET") return page(200, "Stop this job email?", `<p>You will get no more emails for this search. Your account and saved jobs stay as they are.</p><form method="post"><button style="font:600 16px/1 inherit;color:#fff;background:#83643a;border:0;border-radius:8px;padding:13px 20px;cursor:pointer">Stop this email</button></form>`);
  if (req.method !== "POST") return page(405, "This link cannot do that", "");
  try { await serviceRpc("ezjobs_stop_job_alert", { p_id: id }, 8000); } catch { return page(503, "This could not be saved", "<p>Please try again in a minute.</p>"); }
  return page(200, "This job email has stopped", `<p><a href="${site}/" style="color:#26241f">Go to EzJobs</a></p>`);
}
