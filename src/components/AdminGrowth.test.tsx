import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { VisitorTotals } from "./AdminActivity";
import { bingFigures, type BingDay } from "../../server/siteReaders";
import AdminGrowth, { Indexing, LandingReport, GoogleReport, Readers } from "./AdminGrowth";

// Run mount effects after rendering, with local reports and a controllable clock.
const { effects, monitor } = vi.hoisted(() => ({
  effects: [] as (() => (() => void) | undefined)[],
  monitor: vi.fn(async () => ({})),
}));
vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  useEffect: (setup: (typeof effects)[number]) => effects.push(setup),
}));
vi.mock("../lib/backend", () => ({ rpc: monitor }));

afterEach(() => {
  effects.length = 0;
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it("separates search referrals from all-source preview and checkout events", () => {
  const data = { status: "connected" as const, crawlers: [{path:"/jobs/india/role/software-engineer", counts:[1,0,2,3]}], pages: [
    { path: "/guides/graduate-jobs-london", visitors: 2, search: 1, ai: 0, previews: 5, checkouts: 1, channels: [] },
    { path: "/jobs/remote/engineering", visitors: 1, search: 0, ai: 1, previews: 3, checkouts: 0, channels: [] },
  ] };
  const html = renderToStaticMarkup(<LandingReport data={data} />);
  expect(html).toContain("Guides · Graduate Jobs London");
  expect(html).toContain("ChatGPT-User");
  expect(html).toContain("Revised 13");
  expect(html).toContain('href="/jobs/remote/engineering"');
  expect(html).toContain("<td>2</td><td>1</td><td>0</td><td>5</td><td>1</td>");
  expect(html).toContain("matching referrer");
  expect(html).toContain("can include staff");
});

function report(rows: BingDay[] | null) {
  return { period: "24 Dec to 27 Dec 2026", status: "connected" as const, people: {},
    bing: null, google: null, assistants: { today: 0, yesterday: 0 }, ...bingFigures(rows) };
}
it("shows Bing's own dates beside the referred requests, and says when Bing did not answer", () => {
  const arrivals = { ...report([
    { date: "2026-12-22", held: 58, opened: 21, links: 1, shown: 4, clicks: 1 },
    { date: "2026-12-23", held: 59, opened: 31, links: 1, errors: 18, http4xx: 9, http5xx: 0, robots: 17 },
  ]), people: { bing: 2 } };
  const html = renderToStaticMarkup(<Readers source="bing" arrivals={arrivals} />);
  expect(html).toContain("<th>Crawl errors</th>");
  expect(html).toContain("<td>59</td><td>31</td><td>No figure</td><td>No figure</td><td>18</td><td>9</td><td>0</td><td>17</td>");
  expect(html).toContain("<span>Pages in Bing</span><strong>59</strong>");
  expect(html).toContain("23 Dec 2026 · 1 more since 22 Dec");
  expect(html).toContain("<span>Referred requests</span><strong>2</strong>");
  expect(html).toContain("Job pages · 24 Dec to 27 Dec 2026 · UTC");
  expect(html).not.toMatch(/last 4 weeks|last 7 days|Job page visits/);
  expect(renderToStaticMarkup(<Readers source="chatgpt" arrivals={arrivals} />)).not.toContain("Pages in Bing");
  expect(renderToStaticMarkup(<Readers source="bing" arrivals={report(null)} />)).toContain("figures are not available");
});

it("keeps submission counts, failures and dated coverage distinct in the overview", () => {
  const arrivals = {
    ...report([{ date: "2026-12-22", held: 0 }, { date: "2026-12-23", clicks: 1 }]),
    people: { claude: 17 },
    google: { today: 44, yesterday: 1, waiting: 12, failed: "private diagnostic", last: null },
  };
  const html = renderToStaticMarkup(<Indexing arrivals={arrivals} loading={false} searching={false}
    coverage={{ date: "2026-12-20", indexed: 1598, excluded: 101 }} />);
  expect(html).toContain("<strong>1,598</strong></td><td>20 Dec 2026</td><td>44</td><td>12</td>");
  expect(html).toContain("Failed");
  expect(html).not.toContain("private diagnostic");
  expect(html).toContain("<strong>0</strong></td><td>22 Dec 2026</td>");
  expect(html).toContain("Submissions unavailable");
  expect(html).toContain('href="#growth-pages"');
  const noCloudflare = renderToStaticMarkup(<Readers arrivals={arrivals} />);
  expect(noCloudflare).toContain("Cloudflare could not return its counts");
  expect(noCloudflare).toContain("<td>17</td>");
});

it("does not report unmeasured Bing clicks or impressions as zero", () => {
  const arrivals = report([{ date: "2026-12-22", held: 58 }]);
  const html = renderToStaticMarkup(<Readers source="bing" arrivals={arrivals} />);
  expect(html).toContain("<span>Clicks in results</span><strong>No figure</strong>");
  expect(html).toContain("<span>Shown in results</span><strong>No figure</strong>");
});

it("shows partial traffic reports across years without requiring an index snapshot", () => {
  const arrivals = report([{ date: "2027-01-02", shown: 5 }, { date: "2026-12-30", shown: 0, clicks: 0 }]);
  const html = renderToStaticMarkup(<Readers source="bing" arrivals={arrivals} />);
  expect(html).toContain("<span>Pages in Bing</span><strong>No figure</strong>");
  expect(html).toContain("<strong>5</strong><small>30 Dec 2026 to 2 Jan 2027 · 2 reported days</small>");
  expect(html).toContain("<strong>0</strong><small>30 Dec 2026</small>");
  expect(html).not.toContain("figures are not available");
});

it("offers webmaster links on quiet days and distinguishes missing access", () => {
  const empty = renderToStaticMarkup(<LandingReport data={{status:"connected", pages:[], crawlers:undefined}} />);
  expect(empty).toContain("No consented activity");
  expect(empty).toContain("Bing Webmaster Tools");
  const disconnected = renderToStaticMarkup(<LandingReport data={{status:"disconnected", crawlers:undefined}} />);
  expect(disconnected).toContain("Connect PostHog");
  expect(disconnected).not.toContain("No consented activity");
});

it("loads an opened report once and defers scheduled reads until the tab is visible", async () => {
  const tab = Object.assign(new EventTarget(), { hidden: true });
  vi.stubGlobal("document", tab);
  vi.useFakeTimers();
  renderToStaticMarkup(<AdminGrowth view="operations" />);
  const cleanup = effects.map((mount) => mount());
  try {
    expect(monitor).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(16 * 60_000);
    expect(monitor).toHaveBeenCalledTimes(1);
    tab.hidden = false;
    tab.dispatchEvent(new Event("visibilitychange"));
    expect(monitor).toHaveBeenCalledTimes(2);
  } finally {
    cleanup.forEach((end) => end?.());
  }
});

it("labels Google snapshots, dates and denied access separately from visitor totals", () => {
  const html = renderToStaticMarkup(<GoogleReport data={{ status:"denied", canConnect:true, lastSync:null,
    totals:{start:"2026-12-16",end:"2026-12-20",clicks:3,impressions:100,ctr:3,position:5},
    coverage:{date:"2026-12-18",indexed:4,excluded:3} }} />);
  expect(html).toContain("Google denied automatic access");
  expect(html).toContain("Reconnect Google Search Console");
  expect(html).toContain("Saved report");
  expect(html).toContain("Snapshot from 18 Dec 2026");
  expect(html).toContain("3.0%");
  expect(html).not.toContain("Final Google data");
});
it("shows an empty dated visitor report without inventing a last event", () => {
  const html = renderToStaticMarkup(<VisitorTotals data={{ asOf: "2027-01-01T00:04:00Z", todayVisitors: 0, todayViews: 0, yesterdayVisitors: 0,
    yesterdayViews: 0, visitors: 0, views: 0, previousVisitors: 0, previousViews: 0, fortnight: 0, fortnightViews: 0, lastEvent: null }} />);
  expect(html).toContain("No visitor events in 14 days");
  expect(html).toContain("PostHog report");
  expect(html).toContain("1 Jan 2027, 00:04 UTC");
  expect(html).not.toContain("Last visitor event");
});

it("pairs public visitors and views for each UTC period and explains the exclusions", () => {
  const html = renderToStaticMarkup(<VisitorTotals data={{ asOf: "2027-01-01T00:04:00Z", todayVisitors: 1, todayViews: 1, yesterdayVisitors: 4,
    yesterdayViews: 9, visitors: 5, views: 12, previousVisitors: 2, previousViews: 6, fortnight: 6, fortnightViews: 18, lastEvent: null }} />);
  expect(html).toContain("<span>1 Jan</span><strong>1</strong><small>1 view</small>");
  expect(html).toContain("<span>31 Dec</span><strong>4</strong><small>9 views</small>");
  expect(html).toContain("<span>7 days</span><strong>5</strong><small>12 views</small>");
  expect(html).toContain("<span>14 days</span><strong>6</strong><small>18 views</small>");
  expect(html).toContain("Previous 7 days · 2 visitors · 6 page views");
  expect(html).toContain("visitor IDs that opened Admin");
});

it("dates retained visitor counts after a failed refresh across UTC midnight", () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2027-01-01T00:03:00Z"));
  const html = renderToStaticMarkup(<VisitorTotals failed data={{ asOf: "2026-12-31T23:57:00Z",
    todayVisitors: 1, todayViews: 1, yesterdayVisitors: 0, yesterdayViews: 0, visitors: 1, views: 1,
    previousVisitors: 0, previousViews: 0, fortnight: 1, fortnightViews: 1, lastEvent: "2026-12-31T23:50:00Z" }} />);
  expect(html).toContain("Refresh failed. Last PostHog report");
  expect(html).toContain("31 Dec 2026, 23:57 UTC");
  expect(html).toContain("<span>31 Dec</span><strong>1</strong>");
  expect(html).toContain("<span>30 Dec</span><strong>0</strong>");
  expect(html).not.toMatch(/Today|Yesterday|PostHog connected|Quiet for over/);
});

it("separates search access from training failures in each service report", () => {
  const reading = { status: "connected" as const, since: "2026-12-23", availability: undefined, readers: [{
    source: "chatgpt" as const, asked: 118, search: 55, training: 3245, refused: 25,
    refusedByKind: { asked: 3, search: 0, training: 22 }, daily: [], pages: [],
  }] };
  const html = renderToStaticMarkup(<Readers reading={reading} source="chatgpt" />);
  expect(html).toContain("Turned away 0 search requests, 3 for people and 22 for training.");
});

it("shows downtime separately from search referrals and marks the partial day", () => {
  const reading = { status: "connected" as const, since: "2026-12-24", readers: [], availability: [
    { date: "2026-12-24", lists: { failed: 4, requests: 20, http402: 0 }, vacancies: { failed: 0, requests: 0, http402: 0 },
      bingbot: { failed: 1, requests: 9, http402: 1 }, googlebot: { failed: 4, requests: 15, http402: 3 } },
  ] };
  const html = renderToStaticMarkup(<Readers reading={reading} />);
  for (const text of ["Verified Bingbot", "Verified Googlebot", "Today is incomplete", "4 of 20", "No requests observed", "1 of 9", "1 HTTP 402", "4 of 15", "3 HTTP 402"]) expect(html).toContain(text);
  const bing = renderToStaticMarkup(<Readers source="bing" reading={reading} />);
  expect(bing).toContain("Verified Bingbot failures · 24 Dec UTC so far · 1 of 9 · 1 HTTP 402");
  const google = renderToStaticMarkup(<Readers source="google" reading={reading} />);
  expect(google).toContain("Verified Googlebot failures · 24 Dec UTC so far · 4 of 15 · 3 HTTP 402");
  expect(google).not.toContain("Verified Bingbot");
  expect(bing).not.toContain("Verified Googlebot");
  expect(renderToStaticMarkup(<Readers source="chatgpt" reading={reading} />)).not.toContain("UTC so far");
  const partial = { ...reading, availability: [{ ...reading.availability[0], googlebot: undefined }] };
  expect(renderToStaticMarkup(<Readers source="google" reading={partial} />)).toContain("UTC so far · Unavailable");
});
