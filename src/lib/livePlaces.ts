import { publicRead } from "./publicRead";
import { useEffect, useState } from "react";
import { backendConfigured } from "./backend";
import type { CatalogueRole } from "./catalogueTypes";

export interface LivePlace {
  key: string;
  id: string;
  name: string;
  locked: boolean;
  lat: number;
  lng: number;
  roles: number;
  // The login globe only needs a logo and the latest public headline.
  website?: string;
  newest: { title: string; locked: boolean; posted: string | null; seen: string | null };
}
/** A public city with what it holds now, from the catalogue's city list. */
export interface LiveGeo {
  id: string;
  label: string;
  lat: number;
  lng: number;
  roles: number;
  companies: number;
}
export interface LiveCity {
  /** The city these places are in. */
  id: string;
  label: string;
  lat: number;
  lng: number;
  places: LivePlace[];
  roles: number;
  companies: number;
  live: boolean;
}

type MapItem = { job: CatalogueRole & { locked?: boolean; company: CatalogueRole["company"] & { locked?: boolean } }; role_count: number; office_id: string };
type MapPage = { items: MapItem[]; roles: number; companies: number };

export function placesFromMap(page: MapPage): LivePlace[] {
  const out: LivePlace[] = [];
  for (const item of page.items ?? []) {
    const job = item.job;
    // The place is the office the map grouped by; a role can also sit at offices in other cities.
    const office = job?.offices?.find((o) => o.id === item.office_id) ?? job?.offices?.[0];
    if (!job?.company || !office || !Number.isFinite(office.lat) || !Number.isFinite(office.lng)) continue;
    const locked = !!job.company.locked || String(job.company.id).startsWith("lk-");
    out.push({
      key: item.office_id || office.id,
      id: job.company.id,
      name: job.company.name,
      locked,
      lat: office.lat,
      lng: office.lng,
      roles: Math.max(1, item.role_count || 1),
      website: locked ? undefined : job.company.website,
      newest: {
        title: job.title,
        locked: !!job.locked,
        posted: job.posted_precision === "unknown" ? null : job.published_at,
        seen: job.first_seen_at ?? null,
      },
    });
  }
  return out;
}

/** Before the live map answers: no counts or places until the feed responds. */
export const fallbackLiveCity: LiveCity = { id: "london", label: "London", lat: 51.509, lng: -0.1185, places: [], roles: 0, companies: 0, live: false };
const titled = (id: string) => id.split("-").map((w) => (w ? w[0]!.toUpperCase() + w.slice(1) : w)).join(" ");

/** Every public city, biggest first. Empty when the list cannot be read (the page keeps London). */
export async function loadGeographies(signal?: AbortSignal): Promise<LiveGeo[]> {
  if (!backendConfigured) return [];
  const rows = await publicRead("geographies=1", signal).then(async r => {
    if (!r.ok) throw Error(String(r.status));
    return r.json() as Promise<LiveGeo[]>;
  });
  return (rows ?? [])
    .filter((c) => /^[a-z0-9-]{1,80}$/.test(c.id) && Number.isFinite(c.lat) && Number.isFinite(c.lng))
    .map((c) => ({ id: c.id, label: c.label, lat: c.lat, lng: c.lng, roles: Number(c.roles) || 0, companies: Number(c.companies) || 0 }));
}
async function readJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw Error(String(response.status));
  return response.json() as Promise<T>;
}

export async function loadLiveCity(signal?: AbortSignal, cityId = "london", geo?: LiveGeo): Promise<LiveCity> {
  if (!backendConfigured) return fallbackLiveCity;
  const page = await readJson<MapPage>(`/api/catalogue?map=1&city=${cityId}`, signal);
  const places = placesFromMap(page);
  // The city's centre: from the city list, else the middle of its places.
  const mid = (pick: (p: LivePlace) => number, fallback: number) => (places.length ? places.reduce((t, p) => t + pick(p), 0) / places.length : fallback);
  return {
    id: cityId,
    label: geo?.label ?? (cityId === "london" ? "London" : titled(cityId)),
    lat: geo?.lat ?? mid((p) => p.lat, fallbackLiveCity.lat),
    lng: geo?.lng ?? mid((p) => p.lng, fallbackLiveCity.lng),
    places,
    roles: page.roles,
    companies: page.companies,
    live: true,
  };
}

/** The snapshot at once, then the live city when it arrives. */
export function useLiveCity(enabled = true, geo?: LiveGeo): LiveCity {
  const [city, setCity] = useState<LiveCity>(fallbackLiveCity);
  const id = geo?.id ?? "london";
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    loadLiveCity(controller.signal, id, geo)
      .then((live) => {
        if (!controller.signal.aborted && live.places.length) setCity(live);
      })
      .catch(() => {
        /* The snapshot stays. */
      });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, id]);
  return city;
}

/** The public cities, biggest first; empty until the list arrives. */
export function useLiveCities(enabled = true): LiveGeo[] {
  const [cities, setCities] = useState<LiveGeo[]>([]);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    loadGeographies(controller.signal)
      .then((list) => {
        if (!controller.signal.aborted) setCities(list);
      })
      .catch(() => {
        /* London stays. */
      });
    return () => controller.abort();
  }, [enabled]);
  return cities;
}

/* ---------- Words ---------- */
export const hoursSince = (iso: string | null | undefined) => {
  const t = Date.parse(iso ?? "");
  return Number.isFinite(t) ? (Date.now() - t) / 3.6e6 : Infinity;
};
