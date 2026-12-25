import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "./Auth";
import { rpc } from "./backend";

// Companies the person has already looked through, so a tour of the map can skip
// them next time (user request 20 October 2026). Guests keep the list in this
// browser; accounts keep it in ezjobs.explored (migration 019).
const KEY = "ezjobs.explored";
const LIMIT = 5000;

function readLocal(): string[] {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(value)
      ? value.filter((v) => typeof v === "string").slice(-LIMIT)
      : [];
  } catch {
    return [];
  }
}

export function useExplored() {
  const { user } = useAuth();
  // WorkspaceProvider remounts on login and sign-out. Never copy a member's
  // company history into guest storage or import that history on the next login.
  const [ids, setIds] = useState<string[]>(() => user ? [] : readLocal());
  const loaded = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    if (!user) return;
    let active = true;
    void rpc<string[]>("ezjobs_explored", {}, user.id)
      .then((remote) => {
        if (!active) return;
        loaded.current = true;
        setIds((local) => {
          const merged = [...new Set([...remote, ...local])].slice(-LIMIT);
          if (local.length) persist(merged);
          return merged;
        });
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, [user?.id]);

  const persist = useCallback(
    (next: string[]) => {
      if (!user) {
        try {
          localStorage.setItem(KEY, JSON.stringify(next));
        } catch {}
        return;
      }
      if (!loaded.current) return;
      clearTimeout(timer.current);
      timer.current = setTimeout(
        () =>
          void rpc("ezjobs_set_explored", { p_company_ids: next }, user.id).catch(
            () => undefined,
          ),
        800,
      );
    },
    [user?.id],
  );

  const update = useCallback(
    (change: (current: string[]) => string[]) =>
      setIds((current) => {
        const next = change(current).slice(-LIMIT);
        persist(next);
        return next;
      }),
    [persist],
  );

  return {
    explored: ids,
    isExplored: (id: string) => ids.includes(id),
    mark: (id: string, value = true) =>
      update((current) =>
        value
          ? current.includes(id)
            ? current
            : [...current, id]
          : current.filter((x) => x !== id),
      ),
    reset: () => update(() => []),
  };
}

/** A walking route through places: nearest neighbour from a start point.
 *  Good enough to avoid zig-zagging across the city, and stable for a given input. */
export function tourRoute<T extends { lat: number; lng: number }>(
  places: T[],
  start: { lat: number; lng: number },
): T[] {
  const left = [...places];
  const route: T[] = [];
  let at = start;
  const cos = Math.cos((start.lat * Math.PI) / 180);
  while (left.length) {
    let best = 0,
      bestDistance = Infinity;
    for (let i = 0; i < left.length; i++) {
      const dx = (left[i].lng - at.lng) * cos,
        dy = left[i].lat - at.lat,
        d = dx * dx + dy * dy;
      if (d < bestDistance) {
        bestDistance = d;
        best = i;
      }
    }
    at = left[best];
    route.push(left.splice(best, 1)[0]);
  }
  return route;
}

export type TraverseOrder = "nearest" | "roles" | "newest";
/** The order a traverse visits companies in. Nearest walks outward with no zig-zag; the others
 *  rank by opportunity and still start from the chosen point when two rank the same. */
export function orderRoute<
  T extends { lat: number; lng: number; roleCount?: number; jobs: { days: number }[] },
>(places: T[], start: { lat: number; lng: number }, order: TraverseOrder): T[] {
  if (order === "nearest") return tourRoute(places, start);
  const d = (p: T) => (p.lat - start.lat) ** 2 + ((p.lng - start.lng) * Math.cos((start.lat * Math.PI) / 180)) ** 2;
  const roles = (p: T) => p.roleCount ?? p.jobs.length;
  const newest = (p: T) => Math.min(...p.jobs.map((j) => j.days), Number.MAX_SAFE_INTEGER);
  return [...places].sort((a, b) =>
    order === "roles" ? roles(b) - roles(a) || d(a) - d(b) : newest(a) - newest(b) || d(a) - d(b),
  );
}
