import { useEffect, useState } from "react";
import type { Company, Job } from "../data/companies";
import { cityFallback, cityFallbackTotals } from "../data/cityFallback";
import { redactRole } from "./accessRules";
import { backendConfigured, rpc } from "./backend";
import { asCompanies, type CatalogueRole } from "./catalogueTypes";

// The landing and login pages' 3D city (2 November 2026): London's street plan as a board, with a
// beam of light standing on every place the public map shows, as tall as its live roles. The board
// is public/media/london-night.svg, built by scripts/landing/city-board.mjs over these bounds.
export const BOARD = {
  west: -0.23,
  east: -0.035,
  south: 51.47,
  north: 51.556,
  width: 1600,
  height: 1134,
} as const;

export type Board = { west: number; east: number; south: number; north: number; width: number; height: number };
/** Street plans drawn for the pricing view (public/media/<city>-day.svg). Add a city here and run
 *  `node scripts/landing/city-board.mjs <city>`; its bounds must match the script's. */
export const PLANS: Record<string, Board> = {
  london: BOARD,
  paris: { west: 2.27720, east: 2.42720, south: 48.821626, north: 48.891574, width: 1600, height: 1134 },
  toronto: { west: -79.45820, east: -79.30820, south: 43.614740, north: 43.691660, width: 1600, height: 1134 },
  singapore: { west: 103.77500, east: 103.92500, south: 1.240857, north: 1.347143, width: 1600, height: 1134 },
  tokyo: { west: 139.69210, east: 139.84210, south: 35.638023, north: 35.724377, width: 1600, height: 1134 },
  sydney: { west: 151.13200, east: 151.28200, south: -33.917134, north: -33.828866, width: 1600, height: 1134 },
  manchester: { west: -2.32, east: -2.17, south: 53.4485, north: 53.5131, width: 1600, height: 1158 },
};
/** The board for a city: its drawn plan, or a plain board of the same shape around its centre
 *  (points only) until a plan is drawn. */
export function boardFor(city: { id: string; lat: number; lng: number }): Board & { plan: string | null } {
  const drawn = PLANS[city.id];
  if (drawn) return { ...drawn, plan: `/media/${city.id}-day.svg` };
  const half = 0.075,
    tall = ((half * 1134) / 1600) * Math.cos((city.lat * Math.PI) / 180);
  return { west: city.lng - half, east: city.lng + half, south: city.lat - tall, north: city.lat + tall, width: 1600, height: 1134, plan: null };
}

const mercatorX = (lng: number) => (lng + 180) / 360;
const mercatorY = (lat: number) => {
  const s = Math.sin((lat * Math.PI) / 180);
  return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI);
};

/** Where a place sits on the board, from 0 to 1 across and down. */
export function boardPoint(lat: number, lng: number) {
  return {
    x: (mercatorX(lng) - mercatorX(BOARD.west)) / (mercatorX(BOARD.east) - mercatorX(BOARD.west)),
    y: (mercatorY(lat) - mercatorY(BOARD.north)) / (mercatorY(BOARD.south) - mercatorY(BOARD.north)),
  };
}

export interface CityPlace {
  key: string;
  x: number;
  y: number;
  roles: number;
  /** Only for a company open on the free plan: its name and logo may be shown. */
  company?: Company;
  /** Its newest role, when that role is open on the free plan. */
  role?: Job;
  /** Hours since that place's newest role was posted, when known. */
  hours?: number;
}
export interface CityData {
  places: CityPlace[];
  roles: number;
  companies: number;
  /** Roles posted in the last 24 hours; unknown until the live pulse answers. */
  postedToday: number | null;
  /** False while the bundled snapshot stands in for the live catalogue. */
  live: boolean;
}

type MapItem = {
  job: CatalogueRole & { locked?: boolean; company: CatalogueRole["company"] & { locked?: boolean } };
  role_count: number;
  office_id: string;
};
export interface MapPage {
  items: MapItem[];
  roles: number;
  companies: number;
}

const onBoard = (p: { x: number; y: number }) => p.x > 0.01 && p.x < 0.99 && p.y > 0.01 && p.y < 0.99;

/** The public map (already redacted for a free viewer) as places on the board. */
export function cityFromMap(page: MapPage, postedToday: number | null, now = Date.now()): CityData {
  const places: CityPlace[] = [];
  for (const item of page.items ?? []) {
    const office = item.job?.offices?.[0];
    if (!office || !Number.isFinite(office.lat) || !Number.isFinite(office.lng)) continue;
    const point = boardPoint(office.lat, office.lng);
    if (!onBoard(point)) continue;
    const open = !item.job.company?.locked && !String(item.job.company?.id ?? "").startsWith("lk-");
    const company = open ? asCompanies([item.job], office.city_id)[0] : undefined;
    const posted = Date.parse(item.job.published_at);
    places.push({
      key: item.office_id || office.id,
      ...point,
      roles: Math.max(1, item.role_count || 1),
      company,
      role: company && !item.job.locked ? company.jobs[0] : undefined,
      hours: Number.isFinite(posted) && item.job.posted_precision !== "unknown" ? Math.max(0, (now - posted) / 3.6e6) : undefined,
    });
  }
  return { places, roles: page.roles || places.reduce((n, p) => n + p.roles, 0), companies: page.companies || places.length, postedToday, live: true };
}

export const fallbackCity: CityData = {
  places: cityFallback.map(([x, y, roles], i) => ({ key: `snapshot-${i}`, x, y, roles })),
  ...cityFallbackTotals,
  postedToday: null,
  live: false,
};

async function readJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw Error(String(response.status));
  return response.json() as Promise<T>;
}

/** The live London map and pulse, as a free viewer receives them. */
export async function loadCity(signal?: AbortSignal): Promise<CityData> {
  if (!backendConfigured) return fallbackCity;
  if (import.meta.env.DEV) {
    // Development reads the database directly, so apply the proxy's free-plan masking here too.
    const [page, pulse] = await Promise.all([
      rpc<MapPage>("ezjobs_map", { p_options: { city: "london" } }),
      rpc<{ posted_today?: number }>("ezjobs_pulse", { p_city: "london" }).catch(() => null),
    ]);
    page.items = page.items.map((item) => ({
      ...item,
      job: redactRole(item.job as unknown as Parameters<typeof redactRole>[0]) as unknown as MapItem["job"],
    }));
    return cityFromMap(page, pulse?.posted_today ?? null);
  }
  const [page, pulse] = await Promise.all([
    readJson<MapPage>("/api/catalogue?map=1&city=london", signal),
    readJson<{ posted_today?: number }>("/api/catalogue?pulse=1&city=london", signal).catch(() => null),
  ]);
  return cityFromMap(page, pulse?.posted_today ?? null);
}

/** The snapshot at once, then the live city when it arrives. Failures keep the snapshot. */
export function useCity(enabled = true): CityData {
  const [city, setCity] = useState<CityData>(fallbackCity);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    loadCity(controller.signal)
      .then((live) => {
        if (!controller.signal.aborted && live.places.length) setCity(live);
      })
      .catch(() => {
        /* The snapshot stays. */
      });
    return () => controller.abort();
  }, [enabled]);
  return city;
}

/** A beam's height on the board, in board pixels: busier places stand taller. */
export const beamHeight = (roles: number) => Math.round(Math.min(250, 26 + 21 * Math.sqrt(roles)));

/** Open companies worth a logo: the busiest first, spread so towers do not crowd one corner. */
export function featuredPlaces(places: CityPlace[], count: number, minGap = 0.07): CityPlace[] {
  const chosen: CityPlace[] = [];
  for (const place of [...places].filter((p) => p.company).sort((a, b) => b.roles - a.roles)) {
    if (chosen.length >= count) break;
    if (chosen.every((c) => Math.hypot((c.x - place.x) * 1.41, c.y - place.y) > minGap)) chosen.push(place);
  }
  return chosen;
}
