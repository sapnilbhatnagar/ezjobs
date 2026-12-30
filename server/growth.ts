import { audience, dailyReportLink, hogql, publicEvents } from "./posthogRead.ts";
import { discovery, latest } from "./worldStorage.ts";
import { collectionReaders, siteArrivals, siteReaders } from "./siteReaders.ts";
import { guidePaths } from "../shared/analytics.ts";
import { trackedCollections } from "../shared/searchPilot.ts";

const sources = ["reddit", "chatgpt", "google", "bing", "claude", "linkedin", "perplexity"] as const;
const dayMs = 86400000;
// Search pages only. Never group arbitrary URLs or send visitor IDs to the admin UI.
async function consentedLandings() {
  if (!process.env.POSTHOG_PERSONAL_API_KEY) return { status: "disconnected" as const };
  const period = await publicEvents();
  const paths = ["/", "/map", "/jobs", "/job", "/auto-apply", ...guidePaths, ...trackedCollections];
  const channels = ["chatgpt", "bing", "google"];
  const metrics = channels.map(source => {
    const match = `properties.utm_source='${source}' and properties.source_evidence in ('referrer','both','tag')`;
    return [
      `uniqExactIf(distinct_id, event='page_view' and ${match})`,
      ...["event in ('directory_preview','role_opened')", "event='role_saved'", "event='pass_clicked'",
        "event='signup_requested'", "event='checkout_started'", "event='checkout_completed'",
        "event='checkout_completed' and properties.plan='lifetime'"].map(condition => `countIf(${condition} and ${match})`),
    ].join(",");
  });
  const rows = await hogql<[string, number, number, number, number, number, ...number[]]>(`
    select properties.landing_page,
      uniqExactIf(distinct_id, event='page_view'),
      uniqExactIf(distinct_id, event='page_view' and properties.source_evidence in ('referrer','both')
        and properties.utm_source in ('google','bing')),
      uniqExactIf(distinct_id, event='page_view' and properties.source_evidence in ('referrer','both')
        and properties.utm_source in ('chatgpt','perplexity','gemini','claude','copilot')),
      countIf(event in ('directory_preview','role_opened')),
      countIf(event='checkout_started'), ${metrics.join(",")}
    ${period} and event in ('page_view','directory_preview','role_opened','role_saved','pass_clicked',
      'signup_requested','checkout_started','checkout_completed')
      and properties.landing_page in (${paths.map(p => `'${p}'`).join(",")})
    group by 1 order by 2 desc, 1 limit ${paths.length}`);
  const pages = rows.filter(([path]) => paths.includes(path)).map(
    ([path, visitors, search, ai, previews, checkouts, ...counts]) => ({
      path, visitors, search, ai, previews, checkouts,
      channels: channels.map((source, i) => {
        const [visitors, previews, saves, selections, signups, starts, purchases, lifetime] = counts.slice(i * 8, i * 8 + 8);
        return { source, visitors, previews, saves, selections, signups, starts, purchases, lifetime };
      }),
    }),
  );
  return { status: "connected" as const, pages };
}

export async function searchLandings() {
  const [activity, crawlers] = await Promise.all([
    consentedLandings().catch(() => ({ status: "unavailable" as const })),
    collectionReaders().catch(() => undefined),
  ]);
  return { ...activity, crawlers };
}

export type SearchLandings = Awaited<ReturnType<typeof searchLandings>>;

async function referrals(at: number) {
  if (!process.env.POSTHOG_PERSONAL_API_KEY) return { status: "disconnected" as const, link: dailyReportLink() };
  const period = await publicEvents();
  const scope = `${period} and properties.utm_source in (${sources.map(s => `'${s}'`).join(',')})`;
  const [summary, totals, days] = await Promise.all([
    audience(period),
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
  return { status: "connected" as const, channels, summary };
}

export async function growthSummary(authorization = "") {
  const at = Date.now();
  const [analytics,readers,arrivals,index,report] = await Promise.all([
    referrals(at).catch(() => ({ status: "unavailable" as const })),
    siteReaders(at).catch(() => ({ status: "unavailable" as const })),
    siteArrivals(authorization, at).catch(() => ({ status: "unavailable" as const })),
    latest().catch(() => null),
    discovery().catch(() => null),
  ]);
  const world=index ? {created:new Date(index.created).toISOString(), ...index.stats}:null;
  const leads=report ? {created:new Date(report.created).toISOString(),checked:report.checked,limited:report.limited?.join(', '),available:report.available,shortlisted:report.matches.length,top:report.matches.slice(0,3)}:null;
  return { checkedAt: new Date(at).toISOString(), analytics, readers, arrivals, world, leads };
}

export type Growth = Awaited<ReturnType<typeof growthSummary>>;
