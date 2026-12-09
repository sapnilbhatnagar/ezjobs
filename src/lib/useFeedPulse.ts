import { useCallback, useEffect, useRef, useState } from "react";
import { backendConfigured, rpc } from "./backend";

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
  // After this long in another tab, changes are applied on return instead of offered.
  AWAY_MS = 3 * 60_000;

async function readPulse(city: string, signal: AbortSignal): Promise<Pulse> {
  if (import.meta.env.DEV) return rpc<Pulse>("ezjobs_pulse", { p_city: city });
  const response = await fetch(
    `/api/catalogue?pulse=1&city=${encodeURIComponent(city)}`,
    { signal },
  );
  if (!response.ok) throw Error("pulse");
  return response.json() as Promise<Pulse>;
}

/** Watches the catalogue while the page is visible (after nextdoor.company's data version
 *  check, which looks every 12 hours; this one looks every two minutes because the pulse is a
 *  small cached answer). `arrived` counts roles first seen since the view was last refreshed;
 *  `refreshKey` changes only when the person (or a return from another tab) accepts them. */
/** `quietly` says whether a change can be applied without disturbing the reader (near the top of
 *  the list, nothing open). Then the view refreshes by itself; otherwise it offers "N new roles". */
export function useFeedPulse(city: string, enabled = true, quietly?: () => boolean) {
  const [pulse, setPulse] = useState<Pulse | null>(null);
  const [baseline, setBaseline] = useState<{ version: number; at: number } | null>(null);
  const [refreshKey, setRefreshKey] = useState<number | undefined>(undefined);
  const hiddenAt = useRef<number | null>(null);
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
    setRefreshKey(current.version);
  }, []);

  useEffect(() => {
    setBaseline(null);
    setPulse(null);
  }, [city]);

  useEffect(() => {
    if (!backendConfigured || !enabled) return;
    let stopped = false,
      controller: AbortController | null = null;
    const check = async (returning = false) => {
      if (document.visibilityState !== "visible") return;
      controller?.abort();
      controller = new AbortController();
      try {
        const next = await readPulse(city, controller.signal);
        if (stopped) return;
        setPulse(next);
        const current = settled.current,
          mark = { version: next.version, at: Date.parse(next.checked_at) / 1000 };
        if (!current) setBaseline(mark);
        // Back from another tab after a while: bring the view up to date quietly.
        // Founder, 9 December 2026: roles must refresh without a click when that disturbs no one.
        else if ((returning || quiet.current?.()) && current.version !== next.version) {
          setBaseline(mark);
          setRefreshKey(next.version);
        }
      } catch {
        /* The pulse is optional; the next check retries. */
      }
    };
    void check();
    const timer = setInterval(() => void check(), EVERY_MS);
    const visibility = () => {
      if (document.visibilityState === "hidden") {
        hiddenAt.current = Date.now();
        return;
      }
      const away = hiddenAt.current !== null && Date.now() - hiddenAt.current > AWAY_MS;
      hiddenAt.current = null;
      void check(away);
    };
    const focus = () => void check();
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("focus", focus);
    return () => {
      stopped = true;
      clearInterval(timer);
      controller?.abort();
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("focus", focus);
    };
  }, [city, enabled]);

  const changed = !!pulse && !!baseline && pulse.version !== baseline.version;
  const arrived =
    pulse && baseline ? pulse.recent.filter((seen) => seen > baseline.at).length : 0;
  return { pulse, changed, arrived, accept, refreshKey };
}
