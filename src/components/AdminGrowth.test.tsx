import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { VisitorTotals } from "./AdminActivity";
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
  const data = { status: "connected" as const, pages: [
    { path: "/guides/graduate-jobs-london", visitors: 2, search: 1, ai: 0, previews: 5, checkouts: 1 },
    { path: "/jobs/remote/engineering", visitors: 1, search: 0, ai: 1, previews: 3, checkouts: 0 },
  ] };
  const html = renderToStaticMarkup(<LandingReport data={data} />);
  expect(html).toContain("Guides · Graduate Jobs London");
  expect(html).toContain('href="/jobs/remote/engineering"');
  expect(html).toContain("<td>2</td><td>1</td><td>0</td><td>5</td><td>1</td>");
  expect(html).toContain("matching referrer");
  expect(html).toContain("can include staff");
});

it("shows Bing's own figures beside the visits, and says when Bing did not answer", () => {
  const arrivals = { status: "connected" as const, people: { bing: 2 }, bing: null, google: null, assistants: { today: 0, yesterday: 0 }, bingDays: [{ date: "2026-12-22", held: 58, opened: 21, links: 1, shown: 4, clicks: 1 }, { date: "2026-12-23", held: 59, opened: 31, links: 1, errors: 18, http4xx: 9, http5xx: 0, robots: 17 }] };
  const html = renderToStaticMarkup(<Readers source="bing" arrivals={arrivals} />);
  expect(html).toContain("<th>Crawl errors</th>");
  expect(html).toContain("<td>59</td><td>31</td><td>No figure</td><td>No figure</td><td>18</td><td>9</td><td>0</td><td>17</td>");
  expect(html).toContain("<span>Pages in Bing</span><strong>59</strong>");
  expect(html).toContain("<span>Job page visits</span><strong>2</strong>");
  expect(renderToStaticMarkup(<Readers source="chatgpt" arrivals={arrivals} />)).not.toContain("Pages in Bing");
  expect(renderToStaticMarkup(<Readers source="bing" arrivals={{ ...arrivals, bingDays: null }} />)).toContain("figures are not available");
});

it("keeps submission counts, failures and dated coverage distinct in the overview", () => {
  const arrivals = {
    status: "connected" as const,
    people: { claude: 17 },
    assistants: { today: 0, yesterday: 0 },
    google: { today: 44, yesterday: 1, waiting: 12, failed: "private diagnostic", last: null },
    bing: null,
    bingDays: [{ date: "2026-12-22", held: 0 }, { date: "2026-12-23", clicks: 1 }],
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
  const arrivals = { status: "connected" as const, people: {}, bing: null, google: null,
    assistants: { today: 0, yesterday: 0 }, bingDays: [{ date: "2026-12-22", held: 58 }] };
  const html = renderToStaticMarkup(<Readers source="bing" arrivals={arrivals} />);
  expect(html).toContain("<span>Clicks in results</span><strong>No figure</strong>");
  expect(html).toContain("<span>Shown in results</span><strong>No figure</strong>");
});

it("offers webmaster links on quiet days and distinguishes missing access", () => {
  const empty = renderToStaticMarkup(<LandingReport data={{status:"connected", pages:[]}} />);
  expect(empty).toContain("No consented activity");
  expect(empty).toContain("Bing Webmaster Tools");
  const disconnected = renderToStaticMarkup(<LandingReport data={{status:"disconnected"}} />);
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
it("shows an empty but connected visitor report without inventing a last event", () => {
  const html = renderToStaticMarkup(<VisitorTotals data={{todayVisitors:0,visitors:0,views:0,fortnight:0,lastEvent:null}} />);
  expect(html).toContain("No visitor events in 14 days");
  expect(html).toContain("PostHog connected");
  expect(html).not.toContain("Last visitor event");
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
    { date: "2026-12-24", lists: { failed: 4, requests: 20 }, vacancies: { failed: 0, requests: 0 }, bingbot: { failed: 1, requests: 9 } },
  ] };
  const html = renderToStaticMarkup(<Readers reading={reading} />);
  for (const text of ["Verified Bingbot", "Today is incomplete", "4 of 20", "No requests observed", "1 of 9"]) expect(html).toContain(text);
});
