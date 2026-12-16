import { useCallback, useEffect, useRef, useState } from "react";
import { backendConfigured, getBackend, rpc } from "./backend";
import {
  asCompanies,
  type CataloguePage,
  type CatalogueRole,
  type CompanySummary,
} from "./catalogueTypes";
import { rememberCities, type Company } from "../data/companies";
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
  /** Posted within 1, 3, 7 or 14 days; discovery never lists roles older than 21 days. */
  posted_days?: number;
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
  // Vite development calls the same bounded RPC. Production uses the public-only
  // cached proxy; it never forwards an account JWT or private workspace data.
  if (import.meta.env.DEV) {
    const { access: _access, v: _v, ...rest } = params;
    params = rest;
    if (params.ids) return rpc<T>("ezjobs_roles", { p_ids: params.ids });
    if (params.id) return rpc<T>("ezjobs_job", { p_id: params.id });
    if (params.map) {
      const { map: _, ...options } = params;
      return rpc<T>("ezjobs_map", { p_options: options });
    }
    if (params.geographies) return rpc<T>("ezjobs_geographies");
    return rpc<T>("ezjobs_search", { p_options: params });
  }
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params))
    if (value !== undefined && value !== "" && value !== null)
      query.set(
        key,
        typeof value === "object" ? JSON.stringify(value) : String(value),
      );
  const headers: Record<string, string> = {};
  if (params.access === "full") {
    const { auth } = await getBackend();
    const token = (await auth.getSession()).data.session?.access_token;
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  const response = await fetch(`/api/catalogue?${query}`, { signal, headers });
  if (response.status === 402) throw Error("locked");
  if (!response.ok)
    throw Error("The catalogue could not be loaded. Please retry.");
  return response.json() as Promise<T>;
}
export function useCatalogue(options: SearchOptions, enabled = true) {
  const [items, setItems] = useState<CatalogueRole[]>([]),
    [total, setTotal] = useState(0),
    [cursor, setCursor] = useState<CataloguePage["next_cursor"]>(null),
    [summary, setSummary] = useState<CompanySummary | null>(null),
    [meta, setMeta] = useState<{ companies: number | null; today: number | null; facets?: CataloguePage["facets"] }>({ companies: null, today: null }),
    [loading, setLoading] = useState(backendConfigured && enabled),
    [error, setError] = useState(""),
    [retry, setRetry] = useState(0);
  const version = useRef(0),
    opts = useRef(options),
    abort = useRef<AbortController | null>(null),
    loadingMore = useRef(false);
  opts.current = options;
  const key = JSON.stringify(options);
  useEffect(() => {
    if (!backendConfigured || !enabled) return;
    const generation = ++version.current;
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    loadingMore.current = false;
    setLoading(true);
    setError("");
    setItems([]);
    setTotal(0);
    setCursor(null);
    setSummary(null);
    const timer = setTimeout(() => {
      void catalogue<CataloguePage>(
        { ...options, limit: options.limit ?? 40 },
        controller.signal,
      )
        .then((page) => {
          if (version.current === generation && !controller.signal.aborted) {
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
    }, 180);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [key, retry, enabled]);
  const loadMore = useCallback(async () => {
    if (!cursor || loadingMore.current || loading) return;
    const generation = version.current;
    loadingMore.current = true;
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
      if (generation === version.current)
        setError("More roles could not be loaded. Please retry.");
    } finally {
      if (generation === version.current) {
        setLoading(false);
        loadingMore.current = false;
      }
    }
  }, [cursor, loading]);
  return {
    companies: asCompanies(items, options.city),
    items,
    total,
    summary,
    /** Companies behind the matching roles, and roles posted in the last 24 hours. */
    meta,
    hasMore: !!cursor,
    loading,
    error,
    retry: () => setRetry((r) => r + 1),
    loadMore,
  };
}
export async function fetchRole(id: string, access?: "full") {
  const role = await catalogue<CatalogueRole | null>({ id, access });
  return role ? (asCompanies([role])[0] ?? null) : null;
}
export function useRoleDetail(
  id: string | undefined,
  enabled: boolean,
  access?: "full",
) {
  const [company, setCompany] = useState<Company | null>(null),
    [error, setError] = useState("");
  useEffect(() => {
    if (!enabled || !id) return;
    let active = true;
    setCompany(null);
    setError("");
    fetchRole(id, access)
      .then((c) => {
        if (active) setCompany(c);
      })
      .catch(() => {
        if (active)
          setError(
            "The full description could not be loaded. Open the employer posting or retry this role.",
          );
      });
    return () => {
      active = false;
    };
  }, [id, enabled, access]);
  return { company, error };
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
export function useGeographies() {
  const [cities, setCities] = useState<Geography[]>([]),
    [error, setError] = useState(""),
    [loaded, setLoaded] = useState(!backendConfigured);
  useEffect(() => {
    if (!backendConfigured) return;
    let active = true;
    catalogue<Geography[]>({ geographies: 1 })
      .then((v) => {
        rememberCities(v);
        if (active) setCities(v);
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
  return { cities, error, loaded };
}

export function useSavedCatalogue(
  ids: string[],
  enabled = true,
  access?: "full",
) {
  const [companies, setCompanies] = useState<Company[]>([]),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(false);
  const key = [...new Set(ids)].sort().join(",");
  useEffect(() => {
    if (!backendConfigured || !enabled) return;
    let active = true;
    const wanted = key.split(",").filter(Boolean);
    if (!wanted.length) {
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
          })),
        );
        if (!active) return;
      }
      if (active) {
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
    };
  }, [key, enabled, access]);
  return { companies, error, loading };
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
    }, 180);
    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [key, enabled, retry]);
  return {
    companies,
    count,
    viewportScoped: bounded,
    truncated,
    loading,
    error,
    retry: () => setRetry((n) => n + 1),
  };
}
