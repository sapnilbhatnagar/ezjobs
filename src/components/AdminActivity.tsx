import { useEffect, useState } from "react";
import { getBackend, rpc } from "../lib/backend";
import { ago } from "../lib/freshness";
import Spinner from "./Spinner";

// Activity for administrators (10 November 2026): how members use EzJobs, from the work they keep
// in their accounts (no new tracking), the state of collection, and, when PostHog read access is
// set up, consented visitor analytics. One card, two tabs, nothing else.

export interface Activity {
  days: { day: string; signups: number; active: number }[];
  active_today: number;
  active_week: number;
  new_week: number;
  saved: number;
  top_picks: number;
  applications: number;
  applied: number;
  members: Record<string, { saved: number; top_picks: number; applications: number; explored: number; last_active: string | null }>;
  recent: { at: string; email: string; kind: string; title: string | null; company: string | null }[];
  health: { collected_at: string | null; boards: number; failing: number; stale: number; posted_today: number; map_loads: number };
}
type Ranked = { label: string; count: number }[];
type Visitors =
  | { configured: false; project: string }
  | {
      configured: true;
      project: string;
      days: { day: string; visitors: number; views: number }[];
      events: { event: string; count: number; people: number }[];
      pages: Ranked;
      sources: Ranked;
      companies: Ranked;
    };

const n = (v: number) => v.toLocaleString("en-GB");
const shortDay = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const KIND: Record<string, string> = { saved: "saved", top_pick: "made a Top pick of", unsaved: "removed", stage: "moved", plan: "planned" };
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
      <svg viewBox="0 0 100 40" preserveAspectRatio="none" role="img" aria-label={`${label}, last ${data.length} days`}>
        <line x1="0" x2="100" y1="39.75" y2="39.75" className="activity-base" />
        {data.map((d, i) => {
          const h = (d.value / max) * 36;
          return (
            <g key={d.day} className="activity-bar">
              <rect x={i * W} y="0" width={W} height="40" className="activity-hit">
                <title>{`${shortDay(d.day)}: ${n(d.value)}${d.note ? `, ${d.note}` : ""}`}</title>
              </rect>
              <rect x={i * W + W * 0.18} y={40 - Math.max(h, d.value ? 1.2 : 0)} width={W * 0.64} height={Math.max(h, d.value ? 1.2 : 0)} rx="0.8" />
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

async function visitorsFetch(): Promise<Visitors> {
  const { auth } = await getBackend();
  const token = (await auth.getSession()).data.session?.access_token;
  const response = await fetch("/api/admin?view=visitors", { headers: { Authorization: `Bearer ${token}` } });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Error(data.error ?? "Visitor analytics could not be reached.");
  return data;
}

export function useActivity(enabled: boolean) {
  const [activity, setActivity] = useState<Activity | null>(null),
    [error, setError] = useState("");
  useEffect(() => {
    if (!enabled) return;
    rpc<Activity>("ezjobs_admin_activity", { p_days: 14 })
      .then(setActivity)
      .catch((e) => setError((e as Error).message));
  }, [enabled]);
  return { activity, error };
}

export default function AdminActivity({ activity, error }: { activity: Activity | null; error: string }) {
  const [tab, setTab] = useState<"members" | "visitors">("members");
  const [visitors, setVisitors] = useState<Visitors | null>(null),
    [visitorError, setVisitorError] = useState("");
  useEffect(() => {
    if (tab !== "visitors" || visitors) return;
    visitorsFetch()
      .then(setVisitors)
      .catch((e) => setVisitorError((e as Error).message));
  }, [tab, visitors]);

  const h = activity?.health;
  const stale = h?.collected_at ? Date.now() - Date.parse(h.collected_at) > 2 * 3600_000 : true;
  return (
    <section className="admin-card admin-activity" id="activity" aria-labelledby="activity-title">
      <div className="admin-card-head">
        <h2 id="activity-title">Activity</h2>
        <div className="admin-segment" role="group" aria-label="Show activity for">
          {(
            [
              ["members", "Members"],
              ["visitors", "Visitors"],
            ] as const
          ).map(([value, label]) => (
            <button key={value} aria-pressed={tab === value} onClick={() => setTab(value)}>
              {label}
            </button>
          ))}
        </div>
      </div>
      {h && (
        <p className={`activity-health ${stale || h.failing ? "warn" : ""}`} role="status">
          <i aria-hidden="true" />
          Last collection {h.collected_at ? ago(h.collected_at) : "never"} · {n(h.boards)} boards
          {h.failing ? ` · ${n(h.failing)} failing` : ""}
          {h.stale ? ` · ${n(h.stale)} not read in 12 hours` : ""} · {n(h.posted_today)} roles posted today · {n(h.map_loads)} Mapbox loads this month
        </p>
      )}
      {error && (
        <p role="alert" className="paywall-error">
          {error}
        </p>
      )}
      {tab === "members" ? (
        !activity ? (
          !error && (
            <div className="admin-empty small">
              <Spinner size={24} label="Loading activity" />
            </div>
          )
        ) : (
          <>
            <div className="activity-figures">
              {(
                [
                  [activity.active_today, "Active today", "members who saved, planned or signed in"],
                  [activity.active_week, "Active this week", `${n(activity.new_week)} joined this week`],
                  [activity.saved, "Roles saved", `${n(activity.top_picks)} Top picks`],
                  [activity.applications, "Applications tracked", `${n(activity.applied)} marked applied`],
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
                data={activity.days.map((d) => ({ day: d.day, value: d.active, note: `${d.signups} joined` }))}
              />
              <div className="activity-feed">
                <h3>Latest</h3>
                {activity.recent.length ? (
                  <ol>
                    {activity.recent.slice(0, 8).map((r, i) => (
                      <li key={`${r.at}-${i}`}>
                        <span>
                          <strong>{r.email}</strong> {KIND[r.kind] ?? r.kind} {r.title ?? "a role"}
                          {r.company ? ` at ${r.company}` : ""}
                        </span>
                        <time dateTime={r.at}>{ago(r.at)}</time>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p>Nothing saved or planned yet.</p>
                )}
              </div>
            </div>
          </>
        )
      ) : !visitors ? (
        visitorError ? (
          <p role="alert" className="paywall-error">
            {visitorError}
          </p>
        ) : (
          <div className="admin-empty small">
            <Spinner size={24} label="Loading visitors" />
          </div>
        )
      ) : !visitors.configured ? (
        <div className="activity-setup">
          <p>
            Visitor analytics needs read access to PostHog. In PostHog, create a personal API key with only the <strong>Query: read</strong> scope
            for project {visitors.project}, then add it to Vercel as <code>POSTHOG_PERSONAL_API_KEY</code> (Production) and redeploy.
          </p>
          <a className="activity-link" href={`https://eu.posthog.com/project/${visitors.project}/activity/explore`} target="_blank" rel="noopener noreferrer">
            Open PostHog
          </a>
        </div>
      ) : (
        <>
          <p className="activity-note">Only visitors who accepted analytics are counted. Last 7 days unless shown otherwise.</p>
          <div className="activity-figures">
            {visitors.events
              .filter((e) => ["page_view", "search_performed", "company_opened", "role_saved", "pass_clicked", "checkout_completed"].includes(e.event))
              .map((e) => (
                <article key={e.event}>
                  <strong>{n(e.count)}</strong>
                  <span>{EVENT[e.event] ?? e.event}</span>
                  <small>{n(e.people)} people</small>
                </article>
              ))}
          </div>
          <div className="activity-split">
            <DailyBars label="Visitors per day, last 14 days" data={visitors.days.map((d) => ({ day: d.day, value: d.visitors, note: `${d.views} page views` }))} />
            <RankedList title="Where visitors come from" rows={visitors.sources} empty="No visits yet." />
          </div>
          <div className="activity-split">
            <RankedList title="Pages" rows={visitors.pages} empty="No page views yet." />
            <RankedList title="Companies opened most" rows={visitors.companies} empty="No companies opened yet." />
          </div>
          <a className="activity-link" href={`https://eu.posthog.com/project/${visitors.project}/activity/explore`} target="_blank" rel="noopener noreferrer">
            Open PostHog for more
          </a>
        </>
      )}
    </section>
  );
}
