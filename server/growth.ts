import { hogql } from "./posthogRead.ts";
import { discovery, latest } from "./worldStorage.ts";

const sources = ["reddit", "chatgpt", "google", "bing"] as const;
const dayMs = 86400000;
const scope = `from events where timestamp >= toStartOfDay(now(), 'UTC') - interval 13 day
  and timestamp <= now() and properties.utm_source in (${sources.map(s => `'${s}'`).join(',')})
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
      ${scope} group by 1 limit ${sources.length}`),
    hogql<[string,string,number]>(`
      select properties.utm_source, toDate(timestamp,'UTC'), count()
      ${scope} and event='page_view' group by 1,2 order by 2 limit ${sources.length * 14}`),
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

export async function growthSummary() {
  const at = Date.now();
  const [analytics,index,report] = await Promise.all([
    referrals(at).catch(() => ({ status: "unavailable" as const })),
    latest().catch(() => null),
    discovery().catch(() => null),
  ]);
  const world=index ? {created:new Date(index.created).toISOString(), ...index.stats}:null;
  const leads=report ? {created:new Date(report.created).toISOString(),checked:report.checked,limited:report.limited?.join(', '),available:report.available,shortlisted:report.matches.length,top:report.matches.slice(0,3)}:null;
  return { checkedAt: new Date(at).toISOString(), analytics, world, leads };
}

export type Growth = Awaited<ReturnType<typeof growthSummary>>;
