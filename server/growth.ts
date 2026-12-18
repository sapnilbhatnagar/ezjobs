import { pilotPaths } from "../shared/searchPilot.ts";
import { hogql } from "./posthogRead.ts";

const sources = ["reddit", "chatgpt"] as const;
const dayMs = 86400000;
const scope = `from events where timestamp >= toStartOfDay(now(), 'UTC') - interval 13 day
  and timestamp <= now() and properties.utm_source in ('reddit','chatgpt')
  and coalesce(properties.utm_campaign, '') != 'consent_verification'`;

async function referrals(at: number) {
  if (!process.env.POSTHOG_PERSONAL_API_KEY) return { status: "disconnected" as const };
  const [totals, days] = await Promise.all([
    hogql<[string, number, number, number, number, number, number, number, number]>(`
      select properties.utm_source,
        uniqExactIf(distinct_id, event='page_view'),
        countIf(event in ('directory_preview','role_opened')),
        countIf(event='role_saved'), countIf(event='checkout_started'),
        countIf(event='checkout_completed'),
        countIf(event='page_view' and properties.source_evidence='tag'),
        countIf(event='page_view' and properties.source_evidence='referrer'),
        countIf(event='page_view' and properties.source_evidence='both')
      ${scope} group by 1 limit 2`),
    hogql<[string,string,number]>(`
      select properties.utm_source, toDate(timestamp,'UTC'), count()
      ${scope} and event='page_view' group by 1,2 order by 2 limit 28`),
  ]);
  const channels = sources.map(source => {
    const [, visitors, previews, saves, checkouts, payments, tags, referrers, both] =
      totals.find(row => row[0] === source) ?? [source,0,0,0,0,0,0,0,0];
    const daily = Array.from({length:14}, (_, i) => {
      const date = new Date(at - (13-i)*dayMs).toISOString().slice(0,10);
      return { date, views: Number(days.find(row => row[0] === source && row[1] === date)?.[2] ?? 0) };
    });
    return { source, visitors, previews, saves, checkouts, payments, tags, referrers, both, daily };
  });
  return { status: "connected" as const, channels };
}

// Only check the fixed public pilot. Do not forward cookies or admin credentials.
async function checkPage(path: string) {
  const url = "https://www.ezjobs.company" + path;
  try {
    const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(7500) });
    const html = await response.text();
    const title = html.match(/<title>([^<]+)<\/title>/i)?.[1] ?? "";
    const count = title.match(/^(\d+) /);
    const ok = response.ok && html.includes(`rel="canonical" href="${url}"`) &&
      !!count && html.includes('href="/job/') && !/name="robots" content="noindex/.test(html);
    return { path, status: response.status, roles: ok ? Number(count![1]) : null };
  } catch {
    return { path, status: null, roles: null };
  }
}

export async function growthSummary() {
  const at = Date.now();
  const [analytics, pages] = await Promise.all([
    referrals(at).catch(() => ({ status: "unavailable" as const })),
    Promise.all(pilotPaths.map(checkPage)),
  ]);
  return { checkedAt: new Date(at).toISOString(), analytics, pages };
}

export type Growth = Awaited<ReturnType<typeof growthSummary>>;
