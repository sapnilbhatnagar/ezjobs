import { useEffect, useState } from "react";
import { useAdminRead } from "./AdminData";
import { getBackend } from "../lib/backend";
import type { Audience, visitorSummary } from "../../server/posthogRead";
import Spinner from "./Spinner";

export interface Activity {
  days: { day: string; signups: number; active: number }[];
  active_today: number;
  active_week: number;
  new_week: number;
  saved: number;
  top_picks: number;
  applications: number;
  applied: number;
  members: Record<
    string,
    { saved: number; top_picks: number; applications: number; explored: number; last_active: string | null }
  >;
}
type Ranked = { label: string; count: number }[];
type Visitors = Awaited<ReturnType<typeof visitorSummary>>;

const n = (v: number) => v.toLocaleString("en-GB");
const shortDay = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const EVENT: Record<string, string> = {
  page_view: "Page views",
  directory_preview: "Directory previews",
  employer_visit: "Employer link clicks",
  hub_viewed: "City opened",
  company_opened: "Company opened",
  role_opened: "Role opened",
  role_saved: "Role saved",
  locked_role_clicked: "Locked role clicked",
  search_performed: "Searches",
  pass_viewed: "Pass seen",
  pass_clicked: "Pass clicked",
  checkout_started: "Checkout started",
  checkout_completed: "Checkout completed",
  subscription_cancelled: "Cancelled",
};

/** One series of daily bars with a hover label on each, and the numbers as a table for screen readers. */
function DailyBars({ label, data }: { label: string; data: { day: string; value: number; note?: string }[] }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const W = 100 / Math.max(1, data.length);
  return (
    <figure className="activity-chart">
      <figcaption>{label}</figcaption>
      <svg
        viewBox="0 0 100 40"
        preserveAspectRatio="none"
        role="img"
        aria-label={`${label}, last ${data.length} days`}
      >
        <line x1="0" x2="100" y1="39.75" y2="39.75" className="activity-base" />
        {data.map((d, i) => {
          const h = (d.value / max) * 36;
          return (
            <g key={d.day} className="activity-bar">
              <rect x={i * W} y="0" width={W} height="40" className="activity-hit">
                <title>{`${shortDay(d.day)}: ${n(d.value)}${d.note ? `, ${d.note}` : ""}`}</title>
              </rect>
              <rect
                x={i * W + W * 0.18}
                y={40 - Math.max(h, d.value ? 1.2 : 0)}
                width={W * 0.64}
                height={Math.max(h, d.value ? 1.2 : 0)}
                rx="0.8"
              />
            </g>
          );
        })}
      </svg>
      <div className="activity-axis" aria-hidden="true">
        <span>{data[0] && shortDay(data[0].day)}</span>
        <span>Peak {n(max === 1 && !data.some((d) => d.value) ? 0 : max)}</span>
        <span>{data.at(-1) && shortDay(data.at(-1)!.day)}</span>
      </div>
      <table className="sr-only">
        <caption>{label}</caption>
        <tbody>
          {data.map((d) => (
            <tr key={d.day}>
              <th scope="row">{shortDay(d.day)}</th>
              <td>{d.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

function RankedList({ title, rows, empty }: { title: string; rows: Ranked; empty: string }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <div className="activity-ranked">
      <h3>{title}</h3>
      {rows.length ? (
        <ol>
          {rows.map((r) => (
            <li key={r.label} style={{ "--share": r.count / max } as React.CSSProperties}>
              <span>{r.label}</span>
              <strong>{n(r.count)}</strong>
            </li>
          ))}
        </ol>
      ) : (
        <p>{empty}</p>
      )}
    </div>
  );
}

async function visitorsFetch(signal: AbortSignal): Promise<Visitors> {
  const { auth } = await getBackend();
  const token = (await auth.getSession()).data.session?.access_token;
  const response = await fetch("/api/admin?view=visitors", { signal: AbortSignal.any([signal, AbortSignal.timeout(20000)]), headers: { Authorization: `Bearer ${token}` } });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Error(data.error ?? "Visitor analytics could not be reached.");
  return data;
}

export function useActivity() {
  const { data: activity, error, reload: retry } = useAdminRead<Activity>("ezjobs_admin_activity", { p_days: 14 });
  return { activity, error, retry };
}

export function MemberActivity({ activity }: { activity: Activity }) {
  return (
    <section className="admin-card">
      <div className="panel-title">
        <h2>Member engagement</h2>
        <span>All registered accounts · UTC</span>
      </div>
      <div className="activity-figures">
        {(
          [
            [activity.active_today, "Active in 24 hours", "Includes sign-ins"],
            [activity.active_week, "Active in 7 days", n(activity.new_week) + " joined"],
            [activity.saved, "Roles saved", n(activity.top_picks) + " Top picks"],
            [activity.applications, "Applications tracked", n(activity.applied) + " marked applied"],
          ] as const
        ).map(([value, label, note]) => (
          <article key={label}>
            <strong>{n(value)}</strong>
            <span>{label}</span>
            <small>{note}</small>
          </article>
        ))}
      </div>
      <div className="activity-split">
        <DailyBars
          label="Active members per day"
          data={activity.days.map((d) => ({ day: d.day, value: d.active }))}
        />
        <DailyBars
          label="New accounts per day"
          data={activity.days.map((d) => ({ day: d.day, value: d.signups }))}
        />
      </div>
    </section>
  );
}

export function VisitorTotals({ data, details = false }: { data: Audience; details?: boolean }) {
  const last = data.lastEvent;
  return (
    <section className="admin-card admin-activity">
      <div className="panel-title">
        <h2>Visitors</h2>
        {!details && <a href="#activity" className="admin-action">Visitor details</a>}
      </div>
      <div className="activity-figures">
        <article><strong>{n(data.todayVisitors)}</strong><span>Today</span></article>
        <article><strong>{n(data.visitors)}</strong><span>7 days</span></article>
        <article><strong>{n(data.fortnight)}</strong><span>14 days</span></article>
        <article><strong>{n(data.views)}</strong><span>Views in 7 days</span></article>
      </div>
      <p role="status">
        PostHog connected · {last ? <>
          {Date.now() - Date.parse(last) > 86400000 && "Quiet for over 24 hours · "}
          Last visitor event <time dateTime={last}>{new Date(last).toLocaleString("en-GB", {
            timeZone: "UTC", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
          })} UTC</time>
        </> : "No visitor events in 14 days"}
      </p>
      <p>Distinct IDs with a page view. Includes today in UTC. Only visitors who accept analytics count.
        Signed-in admins, admin pages and consent tests are excluded. Signed-out staff may still count.</p>
    </section>
  );
}

export default function AdminVisitors() {
  const [visitors, setVisitors] = useState<Visitors | null>(null),
    [visitorError, setVisitorError] = useState(""),
    [revision, retry] = useState(0);
  useEffect(() => {
    setVisitorError("");
    const controller = new AbortController();
    visitorsFetch(controller.signal)
      .then((data) => { if (!controller.signal.aborted) setVisitors(data); })
      .catch((e) => { if (!controller.signal.aborted) setVisitorError((e as Error).message); });
    return () => controller.abort();
  }, [revision]);
  return (
    <>
    {visitors?.configured && <VisitorTotals data={visitors.summary} details />}
    <section className="admin-card admin-activity">
      <div className="panel-title">
        <h2>Visitor behaviour</h2>
        {visitors && <button className="admin-action" onClick={() => { setVisitors(null); retry((n) => n + 1); }}>Refresh</button>}
      </div>
      {!visitors ? (
        visitorError ? (
          <p role="alert">
            {visitorError}{" "}
            <button className="admin-action" onClick={() => retry((n) => n + 1)}>
              Retry
            </button>
          </p>
        ) : (
          <div className="admin-empty small">
            <Spinner size={24} label="Loading visitors" />
          </div>
        )
      ) : !visitors.configured ? (
        <div className="activity-setup">
          <p>
            Visitor analytics needs read access to PostHog. In PostHog, create a personal API key with only the{" "}
            <strong>Query: read</strong> scope for project {visitors.project}, then add it to Vercel as{" "}
            <code>POSTHOG_PERSONAL_API_KEY</code> (Production) and redeploy.
          </p>
          <a
            className="activity-link"
            href={`https://eu.posthog.com/project/${visitors.project}/activity/explore`}
            target="_blank"
            rel="noopener noreferrer"
          >
            Open PostHog
          </a>
        </div>
      ) : (
        <>
          <p className="activity-note">
            Last 7 days unless shown otherwise. A visitor can appear under more than one source.
          </p>
          <div className="activity-figures">
            {visitors.events
              .filter((e) =>
                [
                  "search_performed",
                  "company_opened",
                  "role_saved",
                  "pass_clicked",
                  "checkout_completed",
                ].includes(e.event),
              )
              .map((e) => (
                <article key={e.event}>
                  <strong>{n(e.count)}</strong>
                  <span>{EVENT[e.event] ?? e.event}</span>
                  <small>{n(e.people)} distinct IDs</small>
                </article>
              ))}
          </div>
          <div className="activity-split">
            <DailyBars
              label="Visitors per day, last 14 days"
              data={visitors.days.map((d) => ({
                day: d.day,
                value: d.visitors,
                note: `${d.views} page views`,
              }))}
            />
            <RankedList title="Where visitors come from" rows={visitors.sources} empty="No visits yet." />
          </div>
          <div className="activity-split">
            <RankedList title="Pages" rows={visitors.pages} empty="No page views yet." />
            <RankedList
              title="Companies opened most"
              rows={visitors.companies}
              empty="No companies opened yet."
            />
          </div>
          <a
            className="activity-link"
            href={`https://eu.posthog.com/project/${visitors.project}/activity/explore`}
            target="_blank"
            rel="noopener noreferrer"
          >
            Open PostHog for more
          </a>
        </>
      )}
    </section>
    </>
  );
}
