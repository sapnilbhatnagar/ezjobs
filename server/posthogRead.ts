// Visitor analytics for administrators (10 November 2026), read from PostHog with a personal API
// key that has only the "query:read" scope. It needs POSTHOG_PERSONAL_API_KEY in the server
// environment (never a VITE_ variable, never in the browser). PostHog only holds visits whose
// visitors accepted analytics, so these are consented visits, not every visit.
import { serviceRpc } from "./serviceRpc.ts";
import { analyticsEvents } from "../shared/analytics.ts";

const PROJECT = process.env.POSTHOG_PROJECT_ID ?? "339484";
const APP = (process.env.POSTHOG_APP_HOST ?? "https://eu.posthog.com").replace(/\/$/, "");

export async function hogql<T extends unknown[]>(query: string): Promise<T[]> {
  const response = await fetch(`${APP}/api/projects/${PROJECT}/query/`, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.POSTHOG_PERSONAL_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query: { kind: "HogQLQuery", query } }),
    signal: AbortSignal.timeout(9000),
  });
  if (!response.ok) throw Error(`posthog_${response.status}`);
  const { results } = await response.json() as { results?: T[] };
  if (!Array.isArray(results)) throw Error("posthog_missing_results");
  return results;
}

const text = (v: unknown) => (typeof v === "string" && v ? v.slice(0, 120) : "(none)");
const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);

// An Admin page view can precede identification. Keep those visitor IDs out of
// the same 14-day window even when they later browse the public site.
const windowUTC = "timestamp >= toStartOfDay(now(), 'UTC') - interval 13 day and timestamp <= now()";
const publicScope = `from events where ${windowUTC}
    and coalesce(properties.utm_campaign, '') != 'consent_verification'
    and coalesce(properties.page, '') != '/admin'
    and coalesce(properties.landing_page, '') != '/admin'
    and distinct_id not in (
      select distinct_id from events where ${windowUTC} and event='page_view'
        and (properties.page='/admin' or properties.landing_page='/admin')
    )`;

// Open a read-only query with the operator's PostHog session. Never encode
// staff IDs or API credentials in a browser link.
export function dailyReportLink() {
  const query = `SELECT toDate(timestamp, 'UTC') as day_utc, uniqExact(distinct_id) as visitors, count() as page_views,
    uniqExactIf(distinct_id, properties.utm_source='bing') as bing_visitors,
    uniqExactIf(distinct_id, properties.utm_source='google') as google_visitors
    ${publicScope} and event='page_view' group by 1 order by 1 desc limit 14`;
  return `https://eu.posthog.com/project/${encodeURIComponent(PROJECT)}/sql#q=${encodeURIComponent(query.replace(/\s+/g, " "))}`;
}

// Fail closed if the roster is unavailable. Never return account IDs to the client.
export async function publicEvents() {
  const staff = await serviceRpc<string[]>("ezjobs_analytics_staff", {}, 4000);
  if (!staff.every(id => /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id)))
    throw Error("invalid_staff_roster");
  return `${publicScope} and event in (${analyticsEvents.map(e => `'${e}'`).join(",")})
    ${staff.length ? `and distinct_id not in (${staff.map(id => `'${id}'`).join(",")})` : ""}`;
}

const today = "toStartOfDay(now(), 'UTC')";
const yesterday = `timestamp >= ${today} - interval 1 day and timestamp < ${today}`;
const week = `timestamp >= ${today} - interval 6 day`;
export async function audience(period: string) {
  const [row] = await hogql<number[]>(`
    select uniqExactIf(distinct_id, event='page_view' and timestamp >= ${today}),
      countIf(event='page_view' and timestamp >= ${today}),
      uniqExactIf(distinct_id, event='page_view' and ${yesterday}),
      countIf(event='page_view' and ${yesterday}),
      uniqExactIf(distinct_id, event='page_view' and ${week}),
      countIf(event='page_view' and ${week}),
      uniqExactIf(distinct_id, event='page_view' and timestamp < ${today} - interval 6 day),
      countIf(event='page_view' and timestamp < ${today} - interval 6 day),
      uniqExactIf(distinct_id, event='page_view'),
      countIf(event='page_view'),
      toUnixTimestamp(max(timestamp)), toUnixTimestamp(now())
    ${period}`);
  if (!row || row.length !== 12 || !row.every(value => /^\d+$/.test(String(value)) && Number.isSafeInteger(Number(value)))) throw Error("missing_audience");
  // The same PostHog clock defines the UTC day and dates the report, even for a cached result.
  const [todayVisitors, todayViews, yesterdayVisitors, yesterdayViews, visitors, views, previousVisitors, previousViews, fortnight, fortnightViews, last, checked] = row.map(Number);
  if (!checked || checked < last) throw Error("missing_audience");
  return { todayVisitors, todayViews, yesterdayVisitors, yesterdayViews, visitors, views, previousVisitors, previousViews,
    fortnight, fortnightViews, asOf: new Date(checked * 1000).toISOString(), lastEvent: last ? new Date(last * 1000).toISOString() : null };
}
export type Audience = Awaited<ReturnType<typeof audience>>;

export async function visitorSummary() {
  if (!process.env.POSTHOG_PERSONAL_API_KEY) return { configured: false as const, project: PROJECT, link: dailyReportLink() };
  const period = await publicEvents();
  const recent = `${period} and ${week}`;
  const [summary, days, events, pages, sources, companies] = await Promise.all([
    audience(period),
    hogql<[string, number, number]>(
      `select toDate(timestamp,'UTC'), uniqExact(distinct_id), count() ${period} and event='page_view' group by 1 order by 1 limit 14`,
    ),
    hogql<[string, number, number]>(
      `select event, count(), uniqExact(distinct_id) ${recent} group by event order by count() desc limit 20`,
    ),
    hogql<[string, number]>(
      `select properties.page, count() ${recent} and event='page_view' group by 1 order by 2 desc limit 8`,
    ),
    hogql<[string, number]>(
      `select coalesce(properties.utm_source, 'direct or untagged'), uniqExact(distinct_id) ${recent} and event='page_view' group by 1 order by 2 desc limit 6`,
    ),
    hogql<[string, number]>(
      `select properties.company, count() ${recent} and event in ('company_opened','role_opened') and properties.company is not null group by 1 order by 2 desc limit 8`,
    ),
  ]);
  return {
    configured: true as const,
    project: PROJECT,
    summary,
    // Every one of the 14 days, quiet ones as zero, so the chart's spacing means time.
    days: Array.from({ length: 14 }, (_, i) => {
      const day = new Date(Date.now() - (13 - i) * 86_400_000).toISOString().slice(0, 10);
      const row = days.find(([d]) => String(d).slice(0, 10) === day);
      return { day, visitors: num(row?.[1]), views: num(row?.[2]) };
    }),
    events: events.map(([event, count, people]) => ({ event: text(event), count: num(count), people: num(people) })),
    pages: pages.map(([page, count]) => ({ label: text(page), count: num(count) })),
    sources: sources.map(([source, count]) => ({ label: text(source), count: num(count) })),
    companies: companies.map(([company, count]) => ({ label: text(company), count: num(count) })),
  };
}
