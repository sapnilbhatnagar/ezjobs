import { publicRead } from "./publicRead";
import { useCallback, useEffect, useRef, useState } from "react";
import { backendConfigured } from "./backend";

/** The catalogue's pulse: counts and timestamps only, identical for every viewer. */
export interface Pulse {
  checked_at: string;
  /** Moves whenever a role is added, edited or closed. */
  version: number;
  /** The last time any employer board was read. */
  collected_at: string | null;
  fresh_roles: number;
  posted_today: number;
  newest_posted_at: string | null;
  /** When the newest roles were first seen, as epoch seconds, newest first. */
  recent: number[];
}

const EVERY_MS = 2 * 60_000,
  FOCUS_GAP_MS = 15_000;

async function readPulse(city: string, signal: AbortSignal): Promise<Pulse> {
  const response = await publicRead(`pulse=1&city=${encodeURIComponent(city)}`, signal);
  if (!response.ok) throw Error("pulse");
  return response.json() as Promise<Pulse>;
}

/** Check every two minutes while visible. Keep the current view stable
 * when a role is open or the reader has scrolled past the top. */
export function useFeedPulse(city: string, enabled = true, quietly?: () => boolean) {
  const [pulse, setPulse] = useState<Pulse | null>(null);
  const [baseline, setBaseline] = useState<{ version: number; at: number } | null>(null);
  const [refreshKey, setRefreshKey] = useState<number | undefined>(undefined);

  const [manual, setManual] = useState(false);
  const latest = useRef<Pulse | null>(null);
  latest.current = pulse;
  const settled = useRef(baseline);
  settled.current = baseline;
  const quiet = useRef(quietly);
  quiet.current = quietly;

  const accept = useCallback(() => {
    const current = latest.current;
    if (!current) return;
    setBaseline({ version: current.version, at: Date.parse(current.checked_at) / 1000 });
    setManual(true);
    setRefreshKey(current.version);
  }, []);

  useEffect(() => {
    setBaseline(null);
    setPulse(null);
    setManual(false);
    setRefreshKey(undefined);
  }, [city]);

  useEffect(() => {
    if (!backendConfigured || !enabled) return;
    let stopped = false,
      controller: AbortController | null = null;
    let lastRead = -Infinity;
    const check = async (onFocus = false) => {
      if (document.visibilityState !== "visible" || controller) return;
      // Safari often emits visibilitychange and focus for a single return.
      if (onFocus && Date.now() - lastRead < FOCUS_GAP_MS) return;
      lastRead = Date.now();
      controller = new AbortController();
      try {
        const next = await readPulse(city, controller.signal);
        if (stopped) return;
        setPulse(next);
        const current = settled.current,
          mark = { version: next.version, at: Date.parse(next.checked_at) / 1000 };
        if (!current) setBaseline(mark);
        // An open role or a scrolled list always wins, including on tab return.
        else if (quiet.current?.() && current.version !== next.version) {
          setBaseline(mark);
          setManual(false);
          setRefreshKey(next.version);
        }
      } catch {
        /* The pulse is optional; the next check retries. */
      } finally {
        controller = null;
      }
    };
    // Let the list and its locations finish before asking for optional
    // freshness data. Fast location switches cancel this read entirely.
    const initial = setTimeout(() => void check(true), 2500);
    const timer = setInterval(() => void check(), EVERY_MS);
    const focus = () => void check(true);
    document.addEventListener("visibilitychange", focus);
    window.addEventListener("focus", focus);
    return () => {
      stopped = true;
      clearTimeout(initial);
      clearInterval(timer);
      controller?.abort();
      document.removeEventListener("visibilitychange", focus);
      window.removeEventListener("focus", focus);
    };
  }, [city, enabled]);

  const changed = !!pulse && !!baseline && pulse.version !== baseline.version;
  const arrived =
    pulse && baseline ? pulse.recent.filter((seen) => seen > baseline.at).length : 0;
  return { pulse, changed, arrived, accept, refreshKey, manual };
}
