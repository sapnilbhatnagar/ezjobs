// Visitor analytics for administrators (10 November 2026), read from PostHog with a personal API
// key that has only the "query:read" scope. It needs POSTHOG_PERSONAL_API_KEY in the server
// environment (never a VITE_ variable, never in the browser). PostHog only holds visits whose
// visitors accepted analytics, so these are consented visits, not every visit.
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

export async function visitorSummary() {
  if (!process.env.POSTHOG_PERSONAL_API_KEY) return { configured: false as const, project: PROJECT };
  const [days, events, pages, sources, companies] = await Promise.all([
    hogql<[string, number, number]>(
      "select toDate(timestamp) as d, count(distinct person_id), countIf(event = 'page_view') from events where timestamp > now() - interval 14 day group by d order by d",
    ),
    hogql<[string, number, number]>(
      "select event, count(), count(distinct person_id) from events where timestamp > now() - interval 7 day and event not like '$%' group by event order by count() desc limit 20",
    ),
    hogql<[string, number]>(
      "select properties.page, count() from events where event = 'page_view' and timestamp > now() - interval 7 day group by properties.page order by count() desc limit 8",
    ),
    hogql<[string, number]>(
      "select coalesce(properties.utm_source, 'direct or untagged'), count(distinct person_id) from events where event = 'page_view' and timestamp > now() - interval 7 day group by 1 order by 2 desc limit 6",
    ),
    hogql<[string, number]>(
      "select properties.company, count() from events where event in ('company_opened', 'role_opened') and timestamp > now() - interval 7 day and properties.company is not null group by 1 order by 2 desc limit 8",
    ),
  ]);
  return {
    configured: true as const,
    project: PROJECT,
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
