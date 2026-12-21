import { LAST_HOUR, type PostedWindow } from "../../shared/postingWindows";
import { publicRead } from "./publicRead";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { backendConfigured, getBackend } from "./backend";
import {
  asCompanies,
  type CataloguePage,
  type CatalogueRole,
  type CompanySummary,
} from "./catalogueTypes";
import { exampleJobIds, rememberCities, type Company } from "../data/companies";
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
async function catalogue<T>(
  params: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<T> {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params))
    if (value !== undefined && value !== "" && value !== null)
      query.set(
        key,
        key === "posted_days" && value === LAST_HOUR ? "hour" :
          typeof value === "object" ? JSON.stringify(value) : String(value),
      );
  const headers: Record<string, string> = {};
  if (params.access === "full") {
    const { auth } = await getBackend();
    const token = (await auth.getSession()).data.session?.access_token;
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  const response = await publicRead(query.toString(), signal, headers);
  if (response.status === 402) throw Error("locked");
  if (!response.ok)
    throw Error("The catalogue could not be loaded. Please retry.");
  return response.json() as Promise<T>;
}
const emptyItems: CatalogueRole[] = [];
const emptyCompanies: Company[] = [];
const emptyMeta = { companies: null, today: null, facets: undefined };
export function useCatalogue(options: SearchOptions, enabled = true, debounceMs = 150, refreshKey?: number) {
  const [items, setItems] = useState<CatalogueRole[]>([]),
    [total, setTotal] = useState(0),
    [cursor, setCursor] = useState<CataloguePage["next_cursor"]>(null),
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
      const read = () =>
        catalogue<CataloguePage>({ ...options, limit: options.limit ?? 40 }, controller.signal);
      // One slow moment should not end in an error. Try once more before saying so.
      void read()
        .catch(async (failure: Error) => {
          if (controller.signal.aborted || failure.message === "locked") throw failure;
          await new Promise((done) => setTimeout(done, 1500));
          controller.signal.throwIfAborted();
          return read();
        })
        .then((page) => {
          if (version.current === generation && !controller.signal.aborted) {
            setDisplayed(filters);
            setItems(page.items);
            setTotal(page.total);
            setCursor(page.next_cursor);
            setSummary(page.company_summary ?? null);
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
    }, options.query ? debounceMs : 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
      version.current++;
    };
  }, [key, retry, enabled, debounceMs, refreshKey]);
  const loadMore = useCallback(async () => {
    if (!enabled || displayed !== filters || !cursor || loadingMore.current || loading) return;
    const generation = version.current;
    loadingMore.current = true;
    setMoreError(false);
    setLoading(true);
    setError("");
    try {
      const page = await catalogue<CataloguePage>(
        { ...opts.current, limit: opts.current.limit ?? 40, cursor },
        abort.current?.signal,
      );
      if (generation === version.current) {
        setItems((current) => [
          ...new Map(
            [...current, ...page.items].map((j) => [j.id, j]),
          ).values(),
        ]);
        setCursor(page.next_cursor);
        setTotal(page.total);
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
  }, [cursor, loading, enabled, displayed, filters]);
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
    hasMore: current && !!cursor,
    loading: enabled && (loading || (!!displayed && !current)),
    error: enabled && (!displayed || current) ? error : "",
    moreError: current && moreError,
    retry: () => moreError ? void loadMore() : setRetry((r) => r + 1),
    loadMore,
  };
}
export async function fetchRole(id: string, access?: "full", signal?: AbortSignal) {
  const role = await catalogue<CatalogueRole | null>({ id, access }, signal);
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
  companies?: number;
}
// Public locations only. Share one request across route transitions and
// respect the catalogue's 15 second browser freshness window.
type CountryScope = Pick<Geography, "country" | "country_code" | "roles"> & { id: string };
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
export function useGeographies() {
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
      for (let at = 0; at < wanted.length && at < 2000; at += 100) {
        roles.push(
          ...(await catalogue<CatalogueRole[]>({
            ids: wanted.slice(at, at + 100),
            access,
          }, controller.signal)),
        );
        if (!active) return;
      }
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
