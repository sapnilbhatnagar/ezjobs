import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import AdminGrowth, { LandingReport } from "./AdminGrowth";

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
