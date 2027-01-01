import { readReport, useReport } from "./AdminData";
import { DailyTraffic, VisitorTotals } from "./AdminActivity";
import MarketingQueue from "./MarketingQueue";
import AdminMarketing, { SearchTools } from "./AdminMarketing";
import { useEffect, useState } from "react";
import {
  Activity,
  Bot,
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  Coins,
  Database,
  Globe,
  MapPin,
  MessageCircleMore,
  RefreshCw,
  Search,
  Users,
} from "lucide-react";
import { getBackend, rpc } from "../lib/backend";
import { guidePaths } from "../../shared/analytics";
import { catalogueIntake, INTAKE_LIMIT_BYTES } from "../../shared/catalogueIntake";
import { internationalPairs, pilotPaths, trackedCollections } from "../../shared/searchPilot";
import { checkPage } from "../lib/checkPilot";
import { ago } from "../lib/freshness";
import type { SearchReport } from "../../server/searchConsole";
import type { Growth, SearchLandings } from "../../server/growth";
import Spinner from "./Spinner";
import { dashboards, Doors } from "./Dashboards";

type Channel = Extract<Growth["analytics"], { status: "connected" }>["channels"][number];
export const channels = {
  reddit: {
    name: "Reddit",
    icon: MessageCircleMore,
    link: "#marketing",
    action: "Open Marketing",
  },
  linkedin: { name: "LinkedIn", icon: BriefcaseBusiness, link: "#marketing", action: "Open Marketing" },
  chatgpt: { name: "ChatGPT", icon: Bot, link: "#growth-pages", action: "Inspect search pages" },
  perplexity: { name: "Perplexity", icon: Bot, link: "#growth-pages", action: "Inspect search pages" },
  claude: { name: "Claude", icon: Bot, link: "#growth-pages", action: "Inspect search pages" },
  google: {
    name: "Google",
    icon: Search,
    link: "https://search.google.com/search-console/performance/search-analytics?resource_id=https%3A%2F%2Fwww.ezjobs.company%2F",
    action: "Open Search Console",
  },
  bing: {
    name: "Bing",
    icon: Globe,
    link: "https://www.bing.com/webmasters/?siteUrl=https%3A%2F%2Fwww.ezjobs.company%2F",
    action: "Open Webmaster Tools",
  },
} satisfies Record<Channel["source"], unknown>;
type Monitor = {
  checked_at: string;
  status: "ok" | "degraded";
  catalogue: { fresh_roles: number; employers: number };
  sources: { due: number; overdue_24h: number; retry: number; last_success: string | null };
  days: { date: string; posted: number; spotted: number }[];
  boards: number;
  collector?: {
    edge: boolean;
    dispatches: number;
    vercel: number;
    checked: number | null;
    last_vercel: string | null;
  };
  stale: number;
  map_loads: number;
  database_bytes: number;
  registered: number;
  joined: number;
  paid: number;
  renewing: number;
  retries: {
    name: string;
    provider: string;
    fail_streak: number;
    last_ok_at: string | null;
    next_poll_at: string | null;
  }[];
  scheduler_runs: { jobname: string; status: string; start_time: string; end_time: string | null }[];
  scheduled_http: { created: string; status_code: number | null; timed_out: boolean }[];
};
const n = (value: number) => value.toLocaleString("en-GB");
const date = (value: string | null, time = true) =>
  value
    ? new Date(value).toLocaleString("en-GB", {
        day: "numeric",
        month: "short",
        timeZone: "UTC",
        ...(time ? { hour: "2-digit", minute: "2-digit" } : {}),
      })
    : "Unavailable";
const views = (data: Channel) => data.daily.reduce((sum, d) => sum + d.views, 0);

const referrals = (signal: AbortSignal): Promise<Growth> => readReport("growth", signal);
const search = (signal: AbortSignal): Promise<SearchReport> => readReport("search", signal);
const landings = (signal: AbortSignal): Promise<SearchLandings> => readReport("landings", signal);
type RedditCheck = {checked:string|null;feeds:number;total:number;matches:number;queued:number};
const redditCheck = (signal: AbortSignal): Promise<RedditCheck> => readReport("reddit",signal);
const monitor = () => rpc<Monitor>("ezjobs_admin_monitor");
async function pages(signal: AbortSignal) {
  const results = [];
  for (const path of pilotPaths) {
    if (signal.aborted) break;
    const start = performance.now();
    const page = await checkPage(path, signal);
    results.push({ ...page, ms: Math.round(performance.now() - start) });
    if (page.status === null || page.status >= 500) break;
  }
  return results;
}

function Trend({
  items,
  names,
}: {
  items: { date: string; value: number; extra?: number }[];
  names?: [value: string, extra: string];
}) {
  if (!items.length) return <p>No daily figures available.</p>;
  const peak = Math.max(1, ...items.map((d) => d.value + (d.extra ?? 0)));
  return (
    <div className="admin-trend">
      {items.map(({ date: day, value, extra = 0 }, i) => {
        const label = date(day, false);
        const tip = names
          ? label + " · " + n(value) + " " + names[0] + " · " + n(extra) + " " + names[1]
          : label + " · " + n(value) + " views";
        return (
          <div key={day} title={tip} aria-label={tip} role="img">
            <div className="trend-stack">
              <b>{n(value + extra)}</b>
              <i style={{ height: (75 * extra) / peak + "%" }} />
              <i style={{ height: (75 * value) / peak + "%" }} />
            </div>
            <span>{i === items.length - 1 && day === new Date().toISOString().slice(0, 10) ? "Today" : day.slice(8)}</span>
          </div>
        );
      })}
    </div>
  );
}

function capacity(bytes: number) {
  const intake = catalogueIntake(bytes);
  if (intake === "unknown")
    return { used: "Unavailable", paused: true, detail: "Check catalogue capacity" };
  const remaining = Math.floor((INTAKE_LIMIT_BYTES - bytes) / 100_000) / 10;
  return {
    used: (bytes / 1_000_000).toFixed(1) + " MB",
    paused: intake === "paused",
    detail: intake === "paused"
      ? "New catalogue jobs paused at " + INTAKE_LIMIT_BYTES / 1_000_000 + " MB"
      : (remaining || "Under 0.1") + " MB before new jobs pause",
  };
}

function Overview({ data: d }: { data: Monitor }) {
  const storage = capacity(d.database_bytes);
  const attention = storage.paused || d.status !== "ok" || d.sources.retry > 0 || d.stale > 0;
  return (
    <>
      <div className="admin-kpis">
        {(
          [
            [
              BriefcaseBusiness,
              "Fresh jobs",
              d.catalogue.fresh_roles,
              "Open roles · Last 21 days",
              "#job-sources",
            ],
            [
              Building2,
              "Hiring employers",
              d.catalogue.employers,
              n(d.boards) + " enabled boards",
              "#job-sources",
            ],
            [Users, "Members", d.registered, n(d.joined) + " joined in 7 days", "#members"],
            [
              Coins,
              "Paid accounts",
              d.paid,
              n(d.renewing) + " renewing · excludes staff",
              "#payments",
            ],
          ] as const
        ).map(([Icon, label, value, detail, href]) => (
          <a key={label} href={href} className="admin-card">
            <span>
              <Icon size={17} />
              {label}
            </span>
            <strong>{n(value)}</strong>
            <small>{detail}</small>
          </a>
        ))}
      </div>
      <div className="monitor-grid">
        <section className="admin-card">
          <div className="panel-title">
            <h2>Open jobs by date</h2>
            <span className="trend-key">
              Posted <i /> Spotted
            </span>
          </div>
          {d.days[0] && <p>{date(d.days[0].date, false)} to today · UTC · Spotted uses the first sighting</p>}
          <Trend names={["posted", "spotted"]} items={d.days.map((day) => ({ ...day, value: day.posted, extra: day.spotted }))} />
        </section>
        <section className="admin-card">
          <div className="panel-title">
            <h2>Operations</h2>
            <span className={attention ? "state warn" : "state"}>{attention ? "Review" : "Healthy"}</span>
          </div>
          <dl className="monitor-list">
            <div>
              <dt>Last collection</dt>
              <dd>{ago(d.sources.last_success) ?? "Unavailable"}</dd>
            </div>
            <div>
              <dt>Due now</dt>
              <dd>{n(d.sources.due)}</dd>
            </div>
            <div>
              <dt>{d.sources.retry ? <a className="admin-action" href="#failing">Failing boards</a> : "Failing boards"}</dt>
              <dd>{n(d.sources.retry)}</dd>
            </div>
            <div>
              <dt>No success in 12h</dt>
              <dd>{n(d.stale)}</dd>
            </div>
            <div>
              <dt>Database<small>{storage.detail}</small></dt>
              <dd>{storage.used}</dd>
            </div>
          </dl>
          <a href="#operations" className="admin-action">
            View operations
          </a>
        </section>
      </div>
    </>
  );
}

function Operations({ data: d }: { data: Monitor }) {
  const storage = capacity(d.database_bytes);
  return (
    <>
      <div className="admin-kpis">
        {(
          [
            [Activity, "Collection", ago(d.sources.last_success) ?? "Unknown", n(d.sources.due) + " due now"],
            [Building2, "Enabled boards", n(d.boards), n(d.stale) + " without success in 12h"],
            [Database, "Database · 500 MB plan", storage.used, storage.detail],
            [MapPin, "Mapbox loads", n(d.map_loads), "This month · 45,000 cap"],
          ] as const
        ).map(([Icon, label, value, detail]) => (
          <article key={label} className="admin-card">
            <span>
              <Icon size={17} />
              {label}
            </span>
            <strong>{value}</strong>
            <small>{detail}</small>
          </article>
        ))}
      </div>
      <section className="admin-card">
        <div className="panel-title">
          <h2>Board failures · {d.sources.retry}</h2>
          <a className="admin-action" href="#failing">
            Review boards
          </a>
        </div>
        <p>
          {d.sources.overdue_24h} overdue by 24 hours · Showing up to 10 boards with the most consecutive
          failures
        </p>
        {d.retries.length > 0 && (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Employer</th>
                  <th>Provider</th>
                  <th>Failures</th>
                  <th>Last success · UTC</th>
                  <th>Next poll · UTC</th>
                </tr>
              </thead>
              <tbody>
                {d.retries.map((r, i) => (
                  <tr key={i}>
                    <td>
                      <strong>{r.name}</strong>
                    </td>
                    <td>{r.provider}</td>
                    <td>{r.fail_streak}</td>
                    <td>{date(r.last_ok_at)}</td>
                    <td>{date(r.next_poll_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <div className="monitor-grid">
        <section className="admin-card">
          <div className="panel-title">
            <h2>Scheduler</h2>
            <span className={d.status === "ok" ? "state" : "state warn"}>Health · {d.status}</span>
          </div>
          <p>Latest run per task · UTC</p>
          <dl className="monitor-list">
            {d.scheduler_runs.map((r) => (
              <div key={r.jobname}>
                <dt>
                  {r.jobname === "ezjobs-sources" ? "Board collection" : "Private maintenance"}
                  <small>{date(r.start_time)}</small>
                </dt>
                <dd>{r.status}</dd>
              </div>
            ))}
          </dl>
          {!d.scheduler_runs.length && <p>No scheduler results available.</p>}
          {d.collector && (
            <>
              <h3>Scheduled feed batches</h3>
              <dl className="monitor-list">
                <div>
                  <dt>Primary collector</dt>
                  <dd>{d.collector.edge ? "Supabase Edge" : "Vercel"}</dd>
                </div>
                <div>
                  <dt>Edge dispatches
                    <small>Last checked delivery · {d.collector.checked == null
                      ? "Pending" : d.collector.checked ? "HTTP " + d.collector.checked : "No response"}</small>
                  </dt>
                  <dd>{n(d.collector.dispatches)}</dd>
                </div>
                <div>
                  <dt>Vercel dispatches
                    {d.collector.last_vercel && <small>Last sent · {date(d.collector.last_vercel)}</small>}
                  </dt>
                  <dd>{n(d.collector.vercel)}</dd>
                </div>
              </dl>
            </>
          )}
          <p>Dispatch totals count scheduled requests. Check board failures for individual outcomes.</p>
        </section>
        <section className="admin-card">
          <h2>Scheduled requests</h2>
          <dl className="monitor-list">
            {d.scheduled_http.map((r, i) => (
              <div key={i}>
                <dt>{date(r.created)} UTC</dt>
                <dd
                  className={
                    r.timed_out || Math.floor((r.status_code ?? 0) / 100) !== 2 ? "state warn" : "state"
                  }
                >
                  {r.timed_out ? "Timed out" : r.status_code ? "HTTP " + r.status_code : "No response"}
                </dd>
              </div>
            ))}
          </dl>
          {!d.scheduled_http.length && <p>No request results available.</p>}
        </section>
      </div>
    </>
  );
}

type Reading = Extract<Growth["readers"], { status: "connected" }>;
type Arrivals = Extract<Growth["arrivals"], { status: "connected" }>;
const cameNote = "Referrers and tags identify requests. Repeats, bots and failed loads can count. Cached pages can be missed.";
function failures(counts: NonNullable<Reading["availability"]>[number]["bingbot"]) {
  if (!counts) return "Unavailable";
  const { requests, failed, http402 } = counts;
  return requests ? n(failed) + " of " + n(requests) + (http402 ? " · " + n(http402) + " HTTP 402" : "") : "No requests observed";
}

export function Indexing({ arrivals, coverage, loading, searching }: {
  arrivals?: Arrivals;
  coverage?: SearchReport["coverage"];
  loading: boolean;
  searching: boolean;
}) {
  const bing = arrivals?.bingStats?.indexed;
  return (
    <section className="admin-card admin-indexing">
      <div className="panel-title">
        <h2>Search indexing</h2>
        <a href="#growth-pages" className="admin-action">Inspect search pages</a>
      </div>
      <div className="admin-table-wrap">
        <table className="admin-table channel-table">
          <thead>
            <tr>
              <th>Engine</th><th>Pages indexed</th><th>Snapshot</th><th>Sent today</th><th>Waiting</th><th>Last submission</th>
            </tr>
          </thead>
          <tbody>
            {(["google", "bing"] as const).map((source) => {
              const sent = arrivals?.[source];
              const count = source === "google" ? coverage?.indexed : bing?.value;
              const day = source === "google" ? coverage?.date : bing?.date;
              const pending = source === "google" ? searching : loading;
              return (
                <tr key={source}>
                  <td><a href={"#" + source}>{channels[source].name}</a></td>
                  <td><strong>{count == null ? pending ? "Loading" : "Unavailable" : n(count)}</strong>{source === "bing" && bing?.comparison && <small>{bing.comparison}</small>}</td>
                  <td>{day ? searchDate(day) : "No date"}</td>
                  {sent ? <>
                    <td>{n(sent.today)}</td>
                    <td>{n(sent.waiting)}</td>
                    <td>{sent.failed ? <span className="state warn">Failed</span> : sent.last ? date(sent.last) + " UTC" : "None yet"}</td>
                  </> : <td colSpan={3}>{loading ? "Loading submissions" : "Submissions unavailable"}</td>}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p>Only the engine confirms indexing. Submission counts reset at midnight Pacific time for Google and UTC for Bing.</p>
    </section>
  );
}
/** Requests from crawlers and referring sites are measured independently of visitor analytics. */
export function Readers({ reading, arrivals, source }: { reading?: Reading; arrivals?: Arrivals; source?: Channel["source"] }) {
  const came = (id: string) => (arrivals ? n(arrivals.people[id] ?? 0) : "Unavailable");
  const referred = (arrivals?.period ?? "Up to 14 days") + " · UTC";
  const since = reading?.since ? "Cloudflare · " + date(reading.since, false) + " to today · UTC" : "Cloudflare · UTC";
  if (!source)
    return (
      <section className="admin-card">
        <div className="panel-title">
          <h2>AI and search activity</h2>
          <span>{since}</span>
        </div>
        {!reading && <p role="status">Cloudflare could not return its counts.</p>}
        {(reading || arrivals) && <div className="admin-table-wrap">
          <table className="admin-table channel-table">
            <thead>
              <tr>
                <th>Service</th>
                <th>Opened for a person</th>
                <th>Read for search</th>
                <th>Read for training</th>
                <th>Turned away</th>
                <th>Referred requests</th>
              </tr>
            </thead>
            <tbody>
              {(["chatgpt", "perplexity", "claude", "google", "bing", "exa"] as const).map((id) => {
                const row = reading?.readers.find((r) => r.source === id);
                return (
                  <tr key={id}>
                    <td>{id === "exa" ? "Exa" : <a href={"#" + id}>{channels[id].name}</a>}</td>
                    {row ? [row.asked, row.search, row.training, row.refused].map((v, i) => (
                      <td key={i}>{n(v)}</td>
                    )) : <td colSpan={4}>Unavailable</td>}
                    <td>{id === "exa" ? "Not counted" : came(id)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>}
        <p>
          Opened for a person counts assistant requests to answer a question. Perplexity requests are unverified.
          {arrivals && ` AI apps connected to EzJobs asked ${n(arrivals.assistants.today)} questions today and ${n(arrivals.assistants.yesterday)} yesterday.`}
        </p>
        {arrivals && <p>Job pages · {referred}. {cameNote}</p>}
        {reading?.availability && <>
          <h3>Page availability</h3>
          <p>Failures include HTTP 402, 429 and server errors. Bot totals cover all of www. Cloudflare may sample requests. Today is incomplete.</p>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead><tr><th>Day · UTC</th><th>Directory pages</th><th>Vacancies</th><th>Verified Bingbot</th><th>Verified Googlebot</th></tr></thead>
              <tbody>{reading.availability.slice().reverse().map(day => (
                <tr key={day.date}>
                  <td>{day.date}</td>
                  {[day.lists, day.vacancies, day.bingbot, day.googlebot].map((counts, i) => <td key={i}>{failures(counts)}</td>)}
                </tr>
              ))}</tbody>
            </table>
          </div>
        </>}
      </section>
    );
  const name = channels[source].name, own = reading?.readers.find((r) => r.source === source);
  const sent = source === "bing" ? arrivals?.bing : source === "google" ? arrivals?.google : null;
  const days = source === "bing" ? arrivals?.bingDays ?? [] : [];
  const stats = arrivals?.bingStats;
  const metric = (label: string, data?: Arrivals["bingStats"]["clicks"]) =>
    [label, data ? n(data.value) : "No figure", data?.note ?? "Awaiting a report from Bing"];
  const access = source === "bing" || source === "google" ? reading?.availability?.at(-1) : undefined;
  return (
    <>
      <div className="admin-kpis">
        {(
          [
            ...(source === "bing" ? [
              metric("Pages in Bing", stats?.indexed),
              metric("Shown in results", stats?.impressions),
              metric("Clicks in results", stats?.clicks),
            ] : []),
            ["Referred requests", came(source), "Job pages · " + referred],
            ...(own && source !== "bing" ? [
              ["Opened for a person", n(own.asked), "To answer a question in a chat"],
              ["Read for search", n(own.search), "So a page can be found later"],
            ] : []),
            ...(own?.training ? [["Read for training", n(own.training), "To teach the model"]] : []),
          ] as [string, string, string][]
        ).map(([label, value, note]) => (
          <article className="admin-card" key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
            <small>{note}</small>
          </article>
        ))}
      </div>
      {days.length > 0 && (
        <section className="admin-card">
          <div className="panel-title">
            <h2>Bing search performance</h2>
            <span>Latest reports from Bing Webmaster Tools</span>
          </div>
          <div className="admin-table-wrap">
            <table className="admin-table channel-table">
              <thead>
                <tr>
                  <th>Day</th>
                  <th>Pages in Bing</th>
                  <th>Pages opened</th>
                  <th>Shown in results</th>
                  <th>Clicks</th>
                  <th>Crawl errors</th>
                  <th>4xx</th>
                  <th>5xx</th>
                  <th>Robots exclusions</th>
                </tr>
              </thead>
              <tbody>
                {days.slice(-7).reverse().map((d) => (
                  <tr key={d.date}>
                    <td>{date(d.date, false)}</td>
                    {[d.held, d.opened, d.shown, d.clicks, d.errors, d.http4xx, d.http5xx, d.robots].map((v, i) => (
                      <td key={i}>{v === undefined ? "No figure" : n(v)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>Bing updates indexing and traffic separately. No figure means no report for that date. Error counts can overlap. A 4xx can mean a closed job or request limit. A 5xx means a server error.</p>
          {stats?.indexed?.links !== undefined && <p>Incoming links · {n(stats.indexed.links)}</p>}
        </section>
      )}
      <section className="admin-card">
        <div className="panel-title">
          <h2>{own ? "Pages " + name + " opened each day" : name + " activity"}</h2>
          {own && (
            <span className="trend-key">
              For a person <i /> For search
            </span>
          )}
        </div>
        <p>{since}</p>
        {access && <p>Verified {name}bot failures · {date(access.date, false)} UTC so far · {failures(source === "bing" ? access.bingbot : access.googlebot)} ·{" "}
          <a className="admin-action" href="#growth">Page availability</a></p>}
        {own && (
          <Trend
            names={["for a person", "for search"]}
            items={own.daily.filter((d) => d.date >= (reading?.since ?? "")).map((d) => ({ date: d.date, value: d.asked, extra: d.search }))}
          />
        )}
        {own && own.pages.length > 0 && (
          <div className="admin-table-wrap">
            <table className="admin-table channel-table">
              <thead>
                <tr>
                  <th>Page</th>
                  <th>For a person</th>
                  <th>For search</th>
                </tr>
              </thead>
              <tbody>
                {own.pages.map((page) => (
                  <tr key={page.path}>
                    <td><a href={"https://www.ezjobs.company" + page.path} target="_blank" rel="noreferrer">{page.path}</a></td>
                    <td>{n(page.asked)}</td>
                    <td>{n(page.search)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p>
          {own && own.refused > 0 && (own.refusedByKind
            ? `Turned away ${n(own.refusedByKind.search)} search requests, ${n(own.refusedByKind.asked)} for people and ${n(own.refusedByKind.training)} for training. `
            : `Turned away ${n(own.refused)} requests. `)}
          {sent && `EzJobs told ${name} about ${n(sent.today)} pages today and ${n(sent.yesterday)} yesterday. ${n(sent.waiting)} are waiting. `}
          {sent?.failed && "The last submission failed. "}
          {!reading && "Cloudflare could not return its counts. "}
          {source === "bing" && arrivals && !days.length && "Bing's own figures are not available. "}
          {cameNote}
          {source === "perplexity" && " Cloudflare does not confirm that these readers belong to Perplexity."}
        </p>
      </section>
    </>
  );
}

function Traffic({ data, source }: { data: Channel[]; source?: Channel["source"] }) {
  const channel = data.find((c) => c.source === source);
  return (
    <>
      {channel ? (
        <>
          <div className="admin-kpis">
            {(
              [
                ["Visitors", channel.visitors, "Distinct IDs"],
                ["Page views", views(channel), "Consented events"],
                ["Previews", channel.previews, "Job opens"],
                ["Saves", channel.saves, "Roles saved"],
              ] as const
            ).map(([label, value, note]) => (
              <article className="admin-card" key={label}>
                <span>{label}</span>
                <strong>{n(value)}</strong>
                <small>{note}</small>
              </article>
            ))}
          </div>
          <div className="monitor-grid">
            <section className="admin-card">
              <div className="panel-title">
                <h2>Daily page views</h2>
                {channel.daily[0] && (
                  <span>
                    <CalendarDays size={15} /> {date(channel.daily[0].date, false)} to today
                  </span>
                )}
              </div>
              <Trend items={channel.daily.map((d) => ({ ...d, value: d.views }))} />
            </section>
            <section className="admin-card">
              <h2>Attribution</h2>
              <dl className="monitor-list">
                {Object.entries({
                  "Campaign tag only": channel.tags, "Referrer only": channel.referrers, Both: channel.both,
                  Unknown: views(channel) - channel.tags - channel.referrers - channel.both,
                }).map(([label, count]) => <div key={label}><dt>{label}</dt><dd>{n(count)}</dd></div>)}
              </dl>
            </section>
          </div>
        </>
      ) : null}
      <section className="admin-card">
        <div className="panel-title">
          <h2>{channel ? "Checkout activity" : "Visitors who accepted analytics"}</h2>
          <span>PostHog · 14 days · UTC</span>
        </div>
        {channel ? (
          <div className="channel-outcomes">
            <span>
              <b>{n(channel.checkouts)}</b> Checkout starts
            </span>
            <span>
              <b>{n(channel.payments)}</b> Paid returns
            </span>
            <a
              className="admin-action"
              href={channels[channel.source].link}
              {...(channels[channel.source].link.startsWith("#") ? {} : { target: "_blank", rel: "noreferrer" })}
            >
              {channels[channel.source].action}
            </a>
          </div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table channel-table">
              <thead>
                <tr>
                  <th>Channel</th>
                  <th>Visitors</th>
                  <th>Views</th>
                  <th>Previews</th>
                  <th>Saves</th>
                  <th>Checkouts</th>
                  <th>Paid returns</th>
                </tr>
              </thead>
              <tbody>
                {data.map((c) => {
                  const { name, icon: Icon } = channels[c.source];
                  return (
                    <tr key={c.source}>
                      <td>
                        <a href={"#" + c.source}>
                          <Icon size={17} />
                          {name}
                        </a>
                      </td>
                      {[c.visitors, views(c), c.previews, c.saves, c.checkouts, c.payments].map((v, i) => (
                        <td key={i}>{n(v)}</td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p>
          Visitors count distinct IDs with consent. Other columns count events. Excludes signed-in admins and visitor IDs that opened Admin in the past 14 days. Paid returns require a verified payment and a return to EzJobs.
        </p>
        {channel && (
          <p>
            {channel.source === "reddit"
              ? "Founder drafts are for review only. Publishing requires approval."
              : "This part misses everyone who rejected analytics or did not answer."}
          </p>
        )}
      </section>
    </>
  );
}

function pageName(path: string) {
  if (path === "/") return "Job List";
  if (path === "/map") return "Job Maps";
  if (path === "/jobs") return "Directory and other collections";
  if (path === "/job") return "Individual job pages";
  return path.split("/").slice(path.startsWith("/jobs/") ? 2 : -2).join(" · ").replaceAll("-", " ").replace(/\b\w/g, (x) => x.toUpperCase());
}

const pairLabels = new Map<string, string>(internationalPairs.flatMap(([page, control], i) =>
  [[page, `Revised ${i + 1}`], [control, `Comparison ${i + 1}`]] as const));

export function LandingReport({ data }: { data: SearchLandings }) {
  return <>
    <section className="admin-card">
      <div className="panel-title"><h2>Verified crawler requests</h2><span>Cloudflare · 14 days · UTC</span></div>
      {data.crawlers ? <details>
        <summary>Named collections</summary>
        <p>Sampled HTML requests with status 200.</p>
        <div className="admin-table-wrap"><table className="admin-table">
          <thead><tr><th>Collection</th><th>Trial</th><th>ChatGPT-User</th><th>OAI-SearchBot</th><th>Bingbot</th><th>Googlebot</th></tr></thead>
          <tbody>{data.crawlers.map(({path, counts}) => <tr key={path}>
            <td>{pageName(path)}</td>
            <td>{pairLabels.get(path) ?? "Outside trial"}</td>
            {counts.map((count, i) => <td key={i}>{n(count)}</td>)}
          </tr>)}</tbody>
        </table></div>
      </details> : <p role="status">Verified collection counts unavailable.</p>}
    </section>
    <ConsentedLandings data={data} />
  </>;
}

function ConsentedLandings({ data }: { data: SearchLandings }) {
  if (data.status === "unavailable") return <p role="status" className="admin-card">PostHog landing page activity unavailable.</p>;
  if (data.status === "disconnected") {
    return <p role="status" className="admin-card">Connect PostHog read access to see landing page activity.</p>;
  }
  return (
    <section className="admin-card">
      <div className="panel-title">
        <h2>Search landing pages</h2>
        <span>PostHog · 14 days · UTC</span>
      </div>
      <p>
        Tracks consented visits to Job List, Job Maps, {guidePaths.length} guides and {trackedCollections.length} named collections.
        Job pages are grouped to protect visitor privacy. Only pages with recorded activity appear.
      </p>
      {data.pages.length ? (
        <>
          <p>Tags and referrals count. Signup requests can precede confirmation. Purchases include lifetime and require a verified return from checkout.</p>
          {["ChatGPT", "Bing", "Google"].map(name => (
            <details key={name}>
              <summary>{name} landing pages</summary>
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead><tr>{["Landing page", "Trial", "Visitors", "Previews", "Saves", "Pass selections", "Signup requests", "Checkout starts", "Purchases", "Lifetime"].map(label => <th key={label}>{label}</th>)}</tr></thead>
                  <tbody>{data.pages.map(({path, channels}) => {
                    const row = channels.find(channel => channel.source === name.toLowerCase());
                    return <tr key={path}><td>{pageName(path)}</td><td>{pairLabels.get(path) ?? "Outside trial"}</td>
                      {[row?.visitors, row?.previews, row?.saves, row?.selections, row?.signups, row?.starts, row?.purchases, row?.lifetime].map((value, i) =>
                        <td key={i}>{value == null ? "Unavailable" : n(value)}</td>)}</tr>;
                  })}</tbody>
                </table>
              </div>
            </details>
          ))}
          <div className="admin-table-wrap">
            <table className="admin-table channel-table">
              <thead>
                <tr>
                  <th>Landing page</th>
                  <th>Visitors</th>
                  <th>Google or Bing</th>
                  <th>AI referrals</th>
                  <th>Previews</th>
                  <th>Checkout starts</th>
                </tr>
              </thead>
              <tbody>
                {data.pages.map(({ path, visitors, search, ai, previews, checkouts }) => (
                  <tr key={path}>
                    <td>{path === "/job" ? pageName(path) : <a href={path} target="_blank" rel="noreferrer">{pageName(path)}</a>}</td>
                    {[visitors, search, ai, previews, checkouts].map((v, i) => <td key={i}>{n(v)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            Visitors count distinct IDs per page. Search and AI require a matching
            referrer. Other columns count events. Admin IDs and visits to Admin are excluded. Other devices can include staff.
          </p>
        </>
      ) : <p>No consented activity recorded for these landing pages yet.</p>}
      <p>
        Check indexing and impressions in{" "}
        <a className="admin-action" href={channels.google.link} target="_blank" rel="noreferrer">Search Console</a>
        {" "}and{" "}
        <a className="admin-action" href={channels.bing.link} target="_blank" rel="noreferrer">Bing Webmaster Tools</a>.
      </p>
    </section>
  );
}

function PageChecks({ results }: { results: Awaited<ReturnType<typeof pages>> }) {
  const status = (p: (typeof results)[number] | undefined) => {
    if (!p) return "Paused";
    if (p.roles === null || p.delivery === "Fallback") return "Review";
    return p.delivery === "Cold read" && p.ms >= 2000 ? "Slow" : "Ready";
  };
  const ready = results.filter((r) => status(r) === "Ready").length;
  return (
    <section className="admin-card">
      <div className="panel-title">
        <h2>Public search collections</h2>
        <span className={ready === pilotPaths.length ? "state" : "state warn"}>
          {ready} of {pilotPaths.length} ready
        </span>
      </div>
      <p>
        Checks the title count, canonical URL, job links and indexing permission. Elapsed time includes the network.
        Cold reads target under two seconds.
      </p>
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Collection</th>
              <th>Jobs</th>
              <th>Response</th>
              <th>Delivery</th>
              <th>Elapsed</th>
              <th>Result</th>
            </tr>
          </thead>
          <tbody>
            {pilotPaths.map((path, i) => {
              const p = results[i];
              const ok = p?.roles != null;
              const result = status(p);
              return (
                <tr key={path}>
                  <td>
                    <a className="admin-action" target="_blank" rel="noreferrer" href={path}>
                      {pageName(path)}
                    </a>
                  </td>
                  <td>{ok ? n(p.roles!) : "Unknown"}</td>
                  <td>{p?.status ?? (p ? "No response" : "Unchecked")}</td>
                  <td>{p?.delivery ?? "Unchecked"}</td>
                  <td>{p ? n(p.ms) + " ms" : "Unknown"}</td>
                  <td>
                    <span className={result === "Ready" ? "state" : "state warn"}>
                      {result}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {results.length < pilotPaths.length && <p>Checks paused after a failed request. Refresh to retry.</p>}
    </section>
  );
}

const searchDate = (value: string) => new Date(value).toLocaleDateString("en-GB", {
  day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
});
function GoogleConnection({ reconnect }: { reconnect: boolean }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  async function connect() {
    setBusy(true);
    setProblem("");
    try {
      const { auth } = await getBackend();
      const token = (await auth.getSession()).data.session?.access_token;
      if (!token) throw Error();
      const response = await fetch("/api/admin?view=google-connect", {
        method: "POST", signal: AbortSignal.timeout(15000),
        headers: { Authorization: "Bearer " + token },
      });
      if (!response.ok) throw Error();
      const { url } = await response.json();
      if (new URL(url).origin !== "https://accounts.google.com") throw Error();
      window.location.assign(url);
    } catch {
      setBusy(false);
      setProblem("Could not open Google. Check your admin session and try again.");
    }
  }
  return (
    <>
      <p>
        <button className="admin-action" disabled={busy} onClick={connect}>
          {busy ? "Opening Google" : reconnect ? "Reconnect Google Search Console" : "Connect Google Search Console"}
        </button>
        {" · "}Read-only access. Choose a Google account with access to www.ezjobs.company.
      </p>
      {problem && <p role="alert">{problem}</p>}
    </>
  );
}

function GoogleReturn() {
  const [result] = useState(() => typeof location === "undefined" ? null :
    new URLSearchParams(location.search).get("searchConnection"));
  useEffect(() => {
    if (!result) return;
    const url = new URL(location.href);
    url.searchParams.delete("searchConnection");
    history.replaceState(history.state, "", url);
  }, [result]);
  if (result === "denied") return <p role="alert">That Google account cannot read the EzJobs property. Choose another account.</p>;
  if (result === "failed") return <p role="alert">Google could not finish connecting. Start again from this browser.</p>;
  if (result === "cancelled") return <p role="status">Connection cancelled. Your previous settings are unchanged.</p>;
  return null;
}

export function GoogleReport({ data, overview }: { data: SearchReport; overview?: boolean }) {
  const { status, totals, coverage } = data;
  return (
    <section className="admin-card admin-activity">
      <div className="panel-title">
        <h2>Google Search</h2>
        {overview ? <a className="admin-action" href="#google">Google details</a> :
          <a className="admin-action" href={channels.google.link} target="_blank" rel="noreferrer">Search Console</a>}
      </div>
      {totals && (
        <div className="activity-figures">
          <article><strong>{n(totals.clicks)}</strong><span>Clicks</span></article>
          <article><strong>{n(totals.impressions)}</strong><span>Impressions</span></article>
          <article><strong>{totals.ctr == null ? "N/A" : totals.ctr.toFixed(1) + "%"}</strong><span>Click rate</span></article>
          <article><strong>{totals.position?.toFixed(1) ?? "N/A"}</strong><span>Average position</span></article>
        </div>
      )}
      <p role="status">
        {status === "connected" ? (totals ? "Final Google data" : "No final Google data in the past 28 days")
          : status === "expired" ? "Google access expired. Reconnect to resume updates."
          : status === "denied" ? "Google denied automatic access"
          : status === "disconnected" ? "Automatic updates disconnected" : "Automatic update unavailable"}
        {totals && <> · {status !== "connected" && "Saved report · "}{searchDate(totals.start)} to {searchDate(totals.end)}</>}
      </p>
      {data.lastSync && <p>Last successful sync <time dateTime={data.lastSync}>{date(data.lastSync)} UTC</time></p>}
      {data.canConnect && status !== "connected" && <GoogleConnection reconnect={status !== "disconnected"} />}
      {!overview && <p>
        <a className="admin-action" href="https://search.google.com/search-console/index?resource_id=https%3A%2F%2Fwww.ezjobs.company%2F"
          target="_blank" rel="noreferrer">Indexing</a>
        {coverage ? <> · {n(coverage.indexed)} indexed · {n(coverage.excluded)} not indexed · Snapshot from {searchDate(coverage.date)}</>
          : " · Snapshot unavailable"}
      </p>}
      <p>Clicks include repeat visits and visitors who decline analytics.</p>
    </section>
  );
}

export default function AdminGrowth({ view }: { view: string }) {
  const overview = view === "growth";
  const health = useReport("System health", overview || view === "operations", monitor);
  const traffic = useReport("Channel traffic", overview || view === "marketing" || Object.hasOwn(channels, view), referrals);
  const google = useReport("Google Search", overview || view === "google" || view === "growth-pages", search);
  const checks = useReport("Search pages", view === "growth-pages", pages);
  const entries = useReport("Landing page activity", view === "growth-pages", landings);
  const agent = useReport("Agent37", view === "reddit", redditCheck);
  const scan = agent.data;
  const reports = [health, traffic, google, checks, entries, agent].filter((report) => report.enabled);
  // Keep the most recent reports in this signed-in workspace only. Links to
  // Members and source tools must not trigger extra queries on return.
  if (!reports.length) return null;
  const loading = reports.some((r) => r.loading);
  const failed = reports.filter((r) => r.failed);
  const checked = reports.filter((r) => r.at && !r.failed);
  const at = checked.length ? Math.min(...checked.map((r) => r.at!)) : null;
  const analytics = traffic.data?.analytics ?? (traffic.failed ? {status:"unavailable" as const} : undefined);
  if (view === "marketing") return <AdminMarketing analytics={analytics} />;
  const world = traffic.data?.world;
  const leads = traffic.data?.leads;
  const reading = traffic.data?.readers.status === "connected" ? traffic.data.readers : undefined;
  const arrivals = traffic.data?.arrivals.status === "connected" ? traffic.data.arrivals : undefined;
  const channel = Object.hasOwn(channels, view) ? (view as Channel["source"]) : undefined;
  return (
    <>
      <div className="monitor-controls">
        <span aria-live="polite">
          {loading
            ? "Checking data"
            : at
              ? "As of " + date(new Date(at).toISOString()) + " UTC"
              : "Update unavailable"}{" "}
          · Refreshes every 15 min while visible
        </span>
        <button
          disabled={loading}
          onClick={() => (failed.length ? failed : reports).forEach((r) => r.refresh())}
        >
          <RefreshCw size={15} />
          {failed.length ? "Retry" : "Refresh"}
        </button>
      </div>
      {view === "reddit" && <>
        {scan && <p role="status">Agent37 · Every 8 hours · {scan.checked
          ? <>Last scan {date(scan.checked)} UTC · {scan.matches} candidates · {scan.queued} new drafts
            {scan.feeds < scan.total && " · Feed unavailable"}
            {Date.now()-Date.parse(scan.checked)>9*3600000 && " · Scan overdue"}</>
          : "Waiting for the first scan"}</p>}
        <MarketingQueue redditOnly scanAt={scan?.checked} />
      </>}
      {channel && Object.hasOwn(dashboards, channel) && <Doors of={channel as keyof typeof dashboards} />}
      {(view === "google" || view === "bing") && <SearchTools key={view} bing={view === "bing"} consoleLink={channels[view].link} />}
      {failed.map((r) => (
        <p role="alert" key={r.label}>
          {r.label} unavailable.{" "}
          {r.at
            ? "Showing the last successful read from " + date(new Date(r.at).toISOString()) + " UTC."
            : "Retry or check your admin session."}
        </p>
      ))}
      {google.enabled && <GoogleReturn />}
      {overview && <>
        <div className="admin-summary">
          {analytics?.status === "connected" ? <VisitorTotals data={analytics.summary} failed={traffic.failed} /> :
            <section className="admin-card">
              <h2>Visitors</h2>
              {analytics?.status === "disconnected" ? <DailyTraffic link={analytics.link} /> :
                <p role="status">{traffic.loading ? "Loading visitors" : "PostHog could not return traffic data."}</p>}
            </section>}
          {google.data ? <GoogleReport data={google.data} overview /> :
            <section className="admin-card">
              <h2>Google Search</h2>
              <p role="status">{google.loading ? "Loading Search Console" : "Search Console unavailable"}</p>
            </section>}
        </div>
        <Indexing arrivals={arrivals} coverage={google.data?.coverage} loading={traffic.loading && !traffic.data} searching={google.loading && !google.data} />
      </>}
      {health.loading && !health.data && (
        <div className="admin-empty small">
          <Spinner size={24} label="Loading system health" />
        </div>
      )}
      {checks.loading && !checks.data && (
        <div className="admin-empty small">
          <Spinner size={24} label="Checking public pages" />
        </div>
      )}
      {!overview && google.enabled && google.data && <GoogleReport data={google.data} />}
      {overview && health.data && <Overview data={health.data} />}
      {traffic.data && (overview || channel) && <Readers reading={reading} arrivals={arrivals} source={channel} />}
      {traffic.data && channel && <h2 className="channel-title">Visitors who accepted analytics</h2>}
      {overview && traffic.data && (
        <section className="admin-card">
          <div className="panel-title">
            <h2>Worldwide collection</h2>
            <span className="state">{world ? date(world.created) + " UTC" : "Unavailable"}</span>
          </div>
          {world && <dl className="monitor-list">
            <div><dt>Feeds checked successfully</dt><dd>{n(world.successful)} of {n(world.enabled)}</dd></div>
            <div><dt>Raw postings</dt><dd>{n(world.raw)}</dd></div>
            <div><dt>Possible repeats set aside</dt><dd>{n(world.repeats)}</dd></div>
            <div><dt>Private candidates<small>Includes live listings. Review required before publication.</small></dt><dd>{n(world.candidates)}</dd></div>
            <div><dt>Country unresolved</dt><dd>{n(world.unresolved)}</dd></div>
            {leads && <>
              <div><dt>Employer discovery<small>{date(leads.created)} UTC · {n(leads.checked)} checked from {n(leads.available)} leads</small></dt><dd>{n(leads.shortlisted)} for review</dd></div>
              {leads.limited && <div><dt>Provider rate limit</dt><dd>{leads.limited}</dd></div>}
              {leads.top.map(l=><div key={l.board}><dt>{l.board}<small>{l.sample}</small></dt><dd>{n(l.count)} qualifying {l.count === 1 ? "title" : "titles"}{l.uk ? ` · ${n(l.uk)} UK` : ""}</dd></div>)}
            </>}
          </dl>}
        </section>
      )}
      {view === "operations" && health.data && <Operations data={health.data} />}
      {entries.enabled && entries.data && <LandingReport data={entries.data} />}
      {view === "growth-pages" && checks.data && <PageChecks results={checks.data} />}
      {!overview && traffic.loading && !traffic.data && (
        <div className="admin-empty small">
          <Spinner size={24} label="Loading channel traffic" />
        </div>
      )}
      {traffic.enabled &&
        analytics &&
        (analytics.status === "connected" ? (
          <Traffic data={analytics.channels} source={channel} />
        ) : !overview && (
          <div className="admin-card">
            {analytics.status === "disconnected" ? <DailyTraffic link={analytics.link} /> :
              <p role="status">PostHog could not return traffic data.</p>}
          </div>
        ))}
    </>
  );
}
