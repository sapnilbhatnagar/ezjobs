import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import AdminGrowth from "./AdminGrowth";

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
