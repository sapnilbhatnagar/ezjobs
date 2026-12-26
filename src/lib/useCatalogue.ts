import { LAST_HOUR, type PostedWindow } from "../../shared/postingWindows";
import { isPublicBrowse, publicRead } from "./publicRead";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { backendConfigured, getBackend } from "./backend";
import {
  asCompanies,
  type CataloguePage,
  type CatalogueRole,
  type CompanySummary,
} from "./catalogueTypes";
import { exampleJobIds, rememberCities, type Company } from "../data/companies";
import { indexPage, indexPlaces, indexRole, interleave, joinPlaces, ranking, savedIndexRoles, sumPages, type RankedRole, type Source } from "./jobIndex";
import { isIndexRole } from "./shortlist";
export interface SearchOptions {
  city: string;
  query?: string;
  facets?: boolean;
  team?: string;
  workplace?: string;
  stage?: string;
  min_salary?: number;
  sort?: string;
  senior_only?: boolean;
  /** Only employers confirmed on the Home Office register of licensed sponsors. */
  sponsor_only?: boolean;
  /** Technology companies, and technology work at any other employer. */
  tech_only?: boolean;
  /** Only dated roles posted after this hour (ISO, rounded down to the hour): new since the last visit. */
  since?: string;
  /** Omitted for the cached worldwide default. Shorter windows use the same server-side filter. */
  posted_days?: PostedWindow;
  located_only?: boolean;
  /** "full" asks the proxy for every role; it is honoured only for a paid account. */
  access?: "full";
  /** Understood search: job title prefixes and a sector tag (see queryIntent.ts). */
  roles?: string[];
  sector?: string;
  west?: number;
  south?: number;
  east?: number;
  north?: number;
  company?: string;
  limit?: number;
  /** The catalogue version the view was refreshed to; a new value asks past every cache. */
  v?: number;
}
async function accessToken() {
  const { auth } = await getBackend();
  return (await auth.getSession()).data.session?.access_token;
}
function catalogueQuery(params: Record<string, unknown>) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params))
    if (value !== undefined && value !== "" && value !== null)
      query.set(
        key,
        key === "posted_days" && value === LAST_HOUR ? "hour" :
          typeof value === "object" ? JSON.stringify(value) : String(value),
      );
  return query.toString();
}
async function catalogue<T>(
  params: Record<string, unknown>,
  signal?: AbortSignal,
  query = catalogueQuery(params),
): Promise<T> {
  const headers: Record<string, string> = {}, token = params.access === "full" ? await accessToken() : undefined;
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await publicRead(query, signal, headers);
  if (response.status === 402) throw Error("locked");
  if (!response.ok)
    throw Error("The catalogue could not be loaded. Please retry.");
  return response.json() as Promise<T>;
}
/** Which lists a view reads. "both" also joins the job index, "index" is for a town only it covers. */
export type Sources = "live" | "both" | "index";
interface Joined { items: RankedRole[]; live: Source; wide: Source }
const more = (list: Joined | null) => !!list && [list.live, list.wide].some((s) => s.rows.length || s.next);
// Returning from a role preview, Tracker or the map within the browser freshness
// window can reuse one complete public result. Never retain searches or paid reads.
type FirstPage = Pick<CataloguePage, "total" | "companies" | "today" | "facets"> & {
  joined: Joined; partial: boolean; summary: CompanySummary | null;
};
let lastBrowse: { key: string; until: number; page: FirstPage } | undefined;
/** Waits for the index as long as the live list takes, and a little longer. */
export async function firstPage(options: SearchOptions, sources: Sources, country: string | undefined, signal: AbortSignal, refresh = false) {
  signal.throwIfAborted();
  const limit = options.limit ?? 40, ask = { ...options, limit }, query = catalogueQuery(ask);
  const slow = new AbortController();
  const read = () => catalogue<CataloguePage>(ask, AbortSignal.any([signal, slow.signal]), query);
  const key = sources === "both" && isPublicBrowse(query) ? JSON.stringify([query, country]) : "";
  const now = Date.now();
  if (refresh || options.v !== undefined) lastBrowse = undefined;
  if (lastBrowse && key === lastBrowse.key && now < lastBrowse.until) return lastBrowse.page;
  const wide = sources === "live" ? null : indexPage({ ...ask, country }, signal, accessToken).catch(() => null);
  let live: CataloguePage | null = null, partial = false;
  if (sources !== "index") {
    // On the first attempt, show usable index results after four seconds.
    // Try again still gives the live search its full time. Never substitute an empty page.
    const limitLive = !refresh && wide ? setTimeout(async () => {
      if ((await wide)?.items.length) slow.abort();
    }, 4000) : undefined;
    try {
      live = await read();
    } catch (failure) {
      if (signal.aborted || (failure as Error).message === "locked") throw failure;
      if ((await wide)?.items.length) partial = true;
      else {
        await new Promise((done) => setTimeout(done, 1500));
        signal.throwIfAborted();
        live = await read();
      }
    } finally {
      clearTimeout(limitLive);
    }
  }
  signal.throwIfAborted();
  const other = !wide ? null : live?.items.length ? await Promise.race([wide, new Promise<null>((done) => setTimeout(done, 1200, null))]) : await wide;
  if (sources === "index" && !other) throw Error("unavailable");
  const joined = interleave({ rows: live?.items ?? [], next: live?.next_cursor ?? null }, { rows: other?.items ?? [], next: other?.next_cursor ?? null }, limit, ranking(options.sort, options.query));
  const page = { joined, partial, summary: live?.company_summary ?? null, ...sumPages(live, other) };
  if (key && live && other && !signal.aborted) lastBrowse = { key, until: now + 15_000, page };
  return page;
}
async function nextPage(options: SearchOptions, country: string | undefined, at: Joined, signal?: AbortSignal): Promise<Joined> {
  const limit = options.limit ?? 40, ask = { ...options, limit };
  const fill = async (source: Source, read: (cursor: Source["next"]) => Promise<CataloguePage | null>): Promise<Source> => {
    if (!source.next || source.rows.length >= limit) return source;
    const page = await read(source.next);
    return { rows: [...source.rows, ...(page?.items ?? [])], next: page?.next_cursor ?? null };
  };
  const [live, wide] = await Promise.all([
    fill(at.live, (cursor) => catalogue<CataloguePage>({ ...ask, cursor }, signal)),
    // The live list goes on without the index.
    fill(at.wide, (cursor) => indexPage({ ...ask, country, cursor }, signal, accessToken)).catch(() => ({ ...at.wide, next: null })),
  ]);
  return interleave(live, wide, limit, ranking(options.sort, options.query));
}
const emptyItems: CatalogueRole[] = [];
const emptyCompanies: Company[] = [];
const emptyMeta = { companies: null, today: null, facets: undefined };
export function useCatalogue(options: SearchOptions, enabled = true, debounceMs = 150, refreshKey?: number, sources: Sources = "live", country?: string) {
  const [items, setItems] = useState<CatalogueRole[]>([]),
    [total, setTotal] = useState(0),
    [cursor, setCursor] = useState<Joined | null>(null),
    [partial, setPartial] = useState(false),
    [summary, setSummary] = useState<CompanySummary | null>(null),
    [meta, setMeta] = useState<{ companies: number | null; today: number | null; facets?: CataloguePage["facets"] }>({ companies: null, today: null }),
    [loading, setLoading] = useState(backendConfigured && enabled),
    [error, setError] = useState(""),
    [retry, setRetry] = useState(0);
  const [moreError, setMoreError] = useState(false);
  const version = useRef(0),
    opts = useRef(options),
    abort = useRef<AbortController | null>(null),
    loadingMore = useRef(false);
  opts.current = options;
  // Which lists to read follows from the options. Learning it later must not reload the same question.
  const key = JSON.stringify(options);
  const filters = JSON.stringify({ ...options, v: undefined });
  const [displayed, setDisplayed] = useState("");
  useEffect(() => {
    if (!backendConfigured || !enabled) return;
    const generation = ++version.current;
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    loadingMore.current = false;
    setLoading(true);
    setError("");
    setMoreError(false);
    // A feed refresh keeps the current rows in place. A changed query or
    // entitlement must clear them before accepting the new page.
    if (displayed !== filters) {
      setDisplayed("");
      setItems([]);
      setMeta({ companies: null, today: null });
      setTotal(0);
      setCursor(null);
      setSummary(null);
    }
    const timer = setTimeout(() => {
      void firstPage(options, sources, country, controller.signal, refreshKey !== undefined || retry > 0)
        .then((page) => {
          if (version.current === generation && !controller.signal.aborted) {
            setDisplayed(filters);
            setItems(page.joined.items);
            setTotal(page.total);
            setCursor(page.joined);
            setSummary(page.summary);
            setPartial(page.partial);
            setMeta({ companies: page.companies ?? null, today: page.today ?? null, facets: page.facets });
          }
        })
        .catch(() => {
          if (version.current === generation && !controller.signal.aborted)
            setError("The catalogue could not be loaded. Please retry.");
        })
        .finally(() => {
          if (version.current === generation && !controller.signal.aborted)
            setLoading(false);
        });
    }, options.query || options.roles?.length ? debounceMs : 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
      version.current++;
    };
  }, [key, retry, enabled, debounceMs, refreshKey]);
  const loadMore = useCallback(async () => {
    if (!enabled || displayed !== filters || !cursor || !more(cursor) || loadingMore.current || loading) return;
    const generation = version.current;
    loadingMore.current = true;
    setMoreError(false);
    setLoading(true);
    setError("");
    try {
      const page = await nextPage(opts.current, country, cursor, abort.current?.signal);
      if (generation === version.current) {
        setItems((current) => [
          ...new Map(
            [...current, ...page.items].map((j) => [j.id, j]),
          ).values(),
        ]);
        setCursor(page);
      }
    } catch {
      if (generation === version.current) {
        setMoreError(true);
        setError("More roles could not be loaded. Please retry.");
      }
    } finally {
      if (generation === version.current) {
        setLoading(false);
        loadingMore.current = false;
      }
    }
  }, [cursor, loading, enabled, displayed, filters, country]);
  // Effects run after paint. Never paint the old query or access tier under
  // new controls, even for the frame before the old request is cancelled.
  const current = enabled && displayed === filters;
  const companies = useMemo(() => current ? asCompanies(items, options.city) : [], [items, options.city, current]);
  return {
    companies,
    items: current ? items : emptyItems,
    total: current ? total : 0,
    summary: current ? summary : null,
    /** Companies behind the matching roles, and roles posted in the last 24 hours. */
    meta: current ? meta : emptyMeta,
    hasMore: current && more(cursor),
    /** The live catalogue did not answer, so these are the job index's roles alone. */
    partial: current && partial,
    loading: enabled && (loading || (!!displayed && !current)),
    error: enabled && (!displayed || current) ? error : "",
    moreError: current && moreError,
    retry: () => moreError ? void loadMore() : setRetry((r) => r + 1),
    loadMore,
  };
}
export function fetchApplicationForm(id: string, paid: boolean, signal?: AbortSignal) {
  return catalogue<import("../../shared/applicationForm").ApplicationForm | null>(
    { id, application: 1, access: paid && backendConfigured ? "full" : undefined }, signal,
  );
}
export async function fetchRole(id: string, access?: "full", signal?: AbortSignal) {
  // A role someone saved stays in the catalogue after the index has dropped it.
  const role = (isIndexRole(id) && await indexRole(id, access, signal, accessToken)) || await catalogue<CatalogueRole | null>({ id, access }, signal);
  return role ? (asCompanies([role])[0] ?? null) : null;
}
export function useRoleDetail(
  id: string | undefined,
  enabled: boolean,
  access?: "full",
) {
  const key = enabled && id ? JSON.stringify([id, access]) : "";
  const [detail, setDetail] = useState<{ key: string; company: Company | null; error: string }>();
  useEffect(() => {
    if (!key || !id) {
      setDetail(undefined);
      return;
    }
    const controller = new AbortController();
    fetchRole(id, access, controller.signal)
      .then((company) => {
        if (!controller.signal.aborted)
          setDetail({ key, company, error: company ? "" : "This posting is no longer available." });
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setDetail({ key, company: null, error: "The full description could not be loaded. Open the employer posting or retry this role." });
      });
    return () => controller.abort();
  }, [key, id, access]);
  return detail?.key === key ? detail : { company: null, error: "" };
}
export interface Geography {
  id: string;
  label: string;
  country: string;
  country_code: string;
  timezone: string;
  currency: string;
  lat: number;
  lng: number;
  zoom: number;
  /** Fresh roles and hiring companies in the city now. */
  roles?: number;
  /** Technology roles among them, once they have been counted. */
  tech?: number;
  companies?: number;
  /** A town only the job index covers. It has no pins on the map. */
  unmapped?: boolean;
}
// Public locations only. Share one request across route transitions and
// respect the catalogue's 15 second browser freshness window.
type CountryScope = Pick<Geography, "country" | "country_code" | "roles" | "tech"> & { id: string };
type Locations = { cities: Geography[]; regional: CountryScope[] };
let locations: { data: Locations; until: number } | undefined;
let loadingLocations: Promise<Locations> | undefined;
function loadLocations() {
  if (locations && locations.until > Date.now()) return Promise.resolve(locations.data);
  return loadingLocations ??= catalogue<(Geography | CountryScope)[]>({ geographies: 1 })
    .then((rows) => {
      const cities = rows.filter((r): r is Geography => "lat" in r && !r.id.startsWith("country:"));
      const regional = rows.filter((r) => r.id === "country:" + r.country_code && r.roles);
      rememberCities(cities);
      const data = { cities, regional };
      locations = { data, until: Date.now() + 15000 };
      return data;
    })
    .finally(() => { loadingLocations = undefined; });
}
export function useGeographies(sources: Sources = "live") {
  const initial = locations && locations.until > Date.now() ? locations.data : undefined;
  const [data, setLocations] = useState<Locations>(initial ?? { cities: [], regional: [] }),
    [error, setError] = useState(""),
    [loaded, setLoaded] = useState(!backendConfigured || !!initial);
  useEffect(() => {
    if (!backendConfigured) return;
    let active = true;
    loadLocations()
      .then((v) => {
        if (active) setLocations(v);
        // The index only adds to the picker, so it waits until the first roles are in.
        if (active && sources !== "live") void indexPlaces().then((extra) => { if (active && extra) setLocations(joinPlaces(v, extra)); });
      })
      .catch(() => {
        if (active)
          setError("Locations could not be loaded. London is available.");
      })
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);
  return { ...data, error, loaded };
}

export function useSavedCatalogue(
  ids: string[],
  enabled = true,
  access?: "full",
) {
  const [companies, setCompanies] = useState<Company[]>([]),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(false);
  const key = [...new Set(ids)].filter(id => !exampleJobIds.has(id)).sort().join(",");
  const [tier, setTier] = useState(access);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!backendConfigured || !enabled) return;
    let active = true;
    const controller = new AbortController();
    const wanted = key.split(",").filter(Boolean);
    setError("");
    if (!wanted.length) {
      setLoading(false);
      setCompanies([]);
      return;
    }
    setLoading(true);
    void (async () => {
      const roles: CatalogueRole[] = [];
      const live = wanted.filter((id) => !isIndexRole(id)), indexed = wanted.filter(isIndexRole);
      for (let at = 0; at < live.length && at < 2000; at += 100) {
        roles.push(
          ...(await catalogue<CatalogueRole[]>({
            ids: live.slice(at, at + 100),
            access,
          }, controller.signal)),
        );
        if (!active) return;
      }
      if (indexed.length) roles.push(...(await savedIndexRoles(indexed, access, controller.signal, accessToken)));
      if (active) {
        setTier(access);
        setCompanies(asCompanies(roles));
        setError("");
      }
    })()
      .catch(() => {
        if (active)
          setError("Some saved roles could not be loaded. Please retry.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [key, enabled, access, retry]);
  return {
    companies: enabled && key && tier === access ? companies : emptyCompanies,
    error: enabled ? error : "",
    loading: enabled && loading,
    retry: () => setRetry(value => value + 1),
  };
}
export function mergeCompanies(...groups: Company[][]): Company[] {
  const output = new Map<string, Company>();
  for (const group of groups)
    for (const company of group) {
      const existing = output.get(company.id);
      output.set(
        company.id,
        existing
          ? {
              ...company,
              roleCount: company.roleCount ?? existing.roleCount,
              jobs: [
                ...new Map(
                  [...existing.jobs, ...company.jobs].map((j) => [j.id, j]),
                ).values(),
              ],
            }
          : company,
      );
    }
  return [...output.values()];
}

export function useMapCatalogue(
  options: SearchOptions,
  enabled = true,
  viewport?: Pick<SearchOptions, "west" | "south" | "east" | "north">,
) {
  const [companies, setCompanies] = useState<Company[]>([]),
    [count, setCount] = useState(0),
    [truncated, setTruncated] = useState(false),
    [loading, setLoading] = useState(backendConfigured && enabled),
    [error, setError] = useState(""),
    [retry, setRetry] = useState(0);
  // Panning and a new feed version keep the view stable. Changing the
  // search, market or access tier must not leave old pins under new labels.
  const filters = JSON.stringify({ ...options, v: undefined });
  const [displayed, setDisplayed] = useState("");
  const baseKey = JSON.stringify(options),
    explicitArea = options.west !== undefined;
  const [scope, setScope] = useState({ key: "", bounded: false });
  const bounded = scope.key === baseKey && scope.bounded && !explicitArea;
  const requestOptions = { ...options, ...(bounded ? viewport : {}) };
  const key = JSON.stringify(requestOptions);

  useEffect(() => {
    if (!backendConfigured || !enabled) return;
    let active = true;
    const controller = new AbortController();
    setLoading(true);
    setError("");
    const timer = setTimeout(() => {
      catalogue<{
        items: { job: CatalogueRole; role_count: number; office_id: string }[];
        companies: number;
        truncated: boolean;
      }>({ ...requestOptions, map: 1 }, controller.signal)
        .then((page) => {
          if (active) {
            setDisplayed(filters);
            if (!bounded && !explicitArea)
              setScope({ key: baseKey, bounded: page.truncated });
            setCompanies(
              page.items.flatMap((item) =>
                asCompanies([
                  {
                    ...item.job,
                    offices: item.job.offices.filter(
                      (o) => o.id === item.office_id,
                    ),
                  },
                ]).map((c) => ({ ...c, roleCount: item.role_count })),
              ),
            );
            setCount(page.companies);
            setTruncated(page.truncated);
          }
        })
        .catch(() => {
          if (active)
            setError(
              "The map could not be updated. Retry to see current results.",
            );
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, bounded || options.query ? 150 : 0);
    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [key, enabled, retry]);
  const current = enabled && displayed === filters;
  return {
    companies: current ? companies : emptyCompanies,
    count: current ? count : 0,
    viewportScoped: bounded,
    truncated: current && truncated,
    loading: enabled && loading,
    error: enabled ? error : "",
    retry: () => setRetry((n) => n + 1),
  };
}
