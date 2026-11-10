import { useEffect, useState } from "react";
import type { Company } from "../data/companies";
import { cityFallbackTotals } from "../data/cityFallback";
import { redactPage, redactRole } from "./accessRules";
import { backendConfigured, rpc } from "./backend";
import { asCompanies, type CatalogueRole } from "./catalogueTypes";
import { interpretQuery } from "./queryIntent";

// Live places for the landing page and login (4 November 2026): every place on the public London
// map with its position, as a free viewer receives it. Locked companies are "Company #N" with no
// name, logo or links; development applies the same masking the production proxy does.

export interface LiveRole {
  id: string;
  title: string;
  team: string;
  workplace: string;
  locked: boolean;
  url: string;
  posted: string | null;
  seen: string | null;
  salaryMin: number | null;
  salaryMax: number | null;
  currency: string | null;
  scope?: string;
}
export interface LivePlace {
  key: string;
  id: string;
  name: string;
  locked: boolean;
  lat: number;
  lng: number;
  area: string;
  precision: string;
  roles: number;
  sponsor: boolean;
  /** The company, for its logo; absent when locked. */
  company?: Company;
  newest: LiveRole;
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
  postedToday: number | null;
  live: boolean;
}

type MapItem = { job: CatalogueRole & { locked?: boolean; company: CatalogueRole["company"] & { locked?: boolean } }; role_count: number; office_id: string };
type MapPage = { items: MapItem[]; roles: number; companies: number };

export function toLiveRole(r: CatalogueRole & { locked?: boolean }): LiveRole {
  return {
    id: r.id,
    title: r.locked ? "Locked role" : r.title,
    team: r.team,
    workplace: r.workplace,
    locked: !!r.locked,
    url: r.source_url || "",
    posted: r.posted_precision === "unknown" ? null : r.published_at,
    seen: r.first_seen_at ?? null,
    salaryMin: r.salary_min,
    salaryMax: r.salary_max,
    currency: r.currency,
    scope: r.location_scope,
  };
}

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
      area: office.area,
      precision: office.location_precision,
      roles: Math.max(1, item.role_count || 1),
      sponsor: !!job.company.sponsor?.name,
      company: locked ? undefined : asCompanies([job], office.city_id)[0],
      newest: toLiveRole(job),
    });
  }
  return out;
}

/** Before the live map answers: the bundled totals and no places (the globe shows none yet). */
export const fallbackLiveCity: LiveCity = { id: "london", label: "London", lat: 51.509, lng: -0.1185, places: [], ...cityFallbackTotals, postedToday: null, live: false };
const titled = (id: string) => id.split("-").map((w) => (w ? w[0]!.toUpperCase() + w.slice(1) : w)).join(" ");

/** Every public city, biggest first. Empty when the list cannot be read (the page keeps London). */
export async function loadGeographies(signal?: AbortSignal): Promise<LiveGeo[]> {
  if (!backendConfigured) return [];
  const rows = import.meta.env.DEV ? await rpc<LiveGeo[]>("ezjobs_geographies") : await readJson<LiveGeo[]>("/api/catalogue?geographies=1", signal);
  return (rows ?? [])
    .filter((c) => /^[a-z0-9-]{1,80}$/.test(c.id) && Number.isFinite(c.lat) && Number.isFinite(c.lng))
    .map((c) => ({ id: c.id, label: c.label, lat: c.lat, lng: c.lng, roles: Number(c.roles) || 0, companies: Number(c.companies) || 0 }));
}
/** "London", "London and Manchester", "London, Manchester and Leeds". */
export function cityNames(cities: { label: string }[]) {
  const names = cities.map((c) => c.label);
  if (names.length <= 1) return names[0] ?? "London";
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

async function readJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw Error(String(response.status));
  return response.json() as Promise<T>;
}

export async function loadLiveCity(signal?: AbortSignal, cityId = "london", geo?: LiveGeo): Promise<LiveCity> {
  if (!backendConfigured) return fallbackLiveCity;
  let page: MapPage,
    pulse: { posted_today?: number } | null;
  if (import.meta.env.DEV) {
    [page, pulse] = await Promise.all([
      rpc<MapPage>("ezjobs_map", { p_options: { city: cityId } }),
      rpc<{ posted_today?: number }>("ezjobs_pulse", { p_city: cityId }).catch(() => null),
    ]);
    // Keep the office the map grouped by before masking, as the production proxy's ids would match.
    page.items = page.items.map((item) => ({
      ...item,
      job: redactRole({ ...item.job, offices: item.job.offices.filter((o) => o.id === item.office_id) } as never) as never,
    }));
  } else {
    [page, pulse] = await Promise.all([
      readJson<MapPage>(`/api/catalogue?map=1&city=${cityId}`, signal),
      readJson<{ posted_today?: number }>(`/api/catalogue?pulse=1&city=${cityId}`, signal).catch(() => null),
    ]);
  }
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
    postedToday: pulse?.posted_today ?? null,
    live: true,
  };
}

/** One company's roles as a free viewer sees them (open roles have titles and links). */
export async function loadCompanyRoles(companyId: string, signal?: AbortSignal, cityId = "london"): Promise<LiveRole[]> {
  if (!backendConfigured) return [];
  let items: CatalogueRole[];
  if (import.meta.env.DEV) {
    const page = await rpc<{ items: CatalogueRole[] }>("ezjobs_search", { p_options: { city: cityId, company: companyId, limit: 40 } });
    items = (JSON.parse(redactPage(JSON.stringify(page))) as { items: CatalogueRole[] }).items;
  } else {
    items = (await readJson<{ items: CatalogueRole[] }>(`/api/catalogue?city=${cityId}&company=${encodeURIComponent(companyId)}&limit=40`, signal)).items;
  }
  return items.map(toLiveRole);
}

/** Places with a role matching a search, read the way the map reads it (title families). */
export async function loadMatches(query: string, signal?: AbortSignal, cityId = "london") {
  const intent = interpretQuery(query);
  const label = intent.roleLabel ?? query;
  if (!backendConfigured || !intent.roles.length) return { query, label, keys: [] as string[], roles: 0, companies: 0 };
  const page = import.meta.env.DEV
    ? await rpc<MapPage>("ezjobs_map", { p_options: { city: cityId, roles: intent.roles } })
    : await readJson<MapPage>(`/api/catalogue?map=1&city=${cityId}&roles=${encodeURIComponent(JSON.stringify(intent.roles))}`, signal);
  const keys = (page.items ?? []).map((item) => item.office_id || item.job?.offices?.[0]?.id).filter((k): k is string => !!k);
  return { query, label, keys, roles: page.roles, companies: page.companies };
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
export function rolePay(r: LiveRole) {
  const symbol = r.currency === "GBP" ? "£" : r.currency === "USD" ? "$" : r.currency === "EUR" ? "€" : r.currency ? `${r.currency} ` : "";
  const fmt = (v: number) => new Intl.NumberFormat("en-GB", { maximumFractionDigits: 1, notation: "compact" }).format(v);
  if (r.salaryMin != null && r.salaryMax != null) return r.salaryMin === r.salaryMax ? `${symbol}${fmt(r.salaryMin)}` : `${symbol}${fmt(r.salaryMin)}–${fmt(r.salaryMax)}`;
  if (r.salaryMin != null) return `From ${symbol}${fmt(r.salaryMin)}`;
  if (r.salaryMax != null) return `Up to ${symbol}${fmt(r.salaryMax)}`;
  return null;
}
export function roleWorkplace(r: LiveRole) {
  if (r.scope === "country") return r.workplace === "Remote" ? "Remote (UK)" : "UK-wide";
  return r.workplace && r.workplace !== "Not stated" ? r.workplace : null;
}
