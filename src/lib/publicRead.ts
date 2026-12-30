import { browseMarkets, browseViews } from "../../shared/browseMarkets.ts";
export const publicEdge = "https://ezjobs-public.sapnilbhatnagar07.workers.dev";

type CatalogueResponse = Pick<Response, "ok" | "status" | "json">;

declare global {
  interface Window {
    ezJobsStarted?: number;
    ezJobsFirst?: Map<string, Promise<CatalogueResponse | null>>;
  }
}

// Only these exact, non-personalized reads can leave the origin. Never retry
// a signed-in request, a custom search, or a versioned refresh at the edge.
const routes = new Map([
  ["geographies=1", "cities"],
  ["atlas=1", "map"],
]);
for (const [path, city] of browseMarkets) routes.set(`pulse=1&city=${encodeURIComponent(city)}`, path === "recent" ? "pulse" : "pulse/" + path);
for (const [path, { city, tech_only }] of browseViews) {
  const tech = tech_only ? "&tech_only=true" : "";
  routes.set(`city=${encodeURIComponent(city)}${tech}&sort=recent&facets=true&limit=40`, path);
  // The London map asks for the same first page with an explicit window
  // and no facets. Keep the separate pin request and every filter private.
  if (city === "london")
    routes.set(`city=london&sort=recent${tech}&posted_days=45&limit=40`, path);
}

export function isPublicBrowse(query: string) {
  return browseViews.has(routes.get(query) ?? "");
}

// A slow public edge must not hold up the whole screen. Give it a head start,
// then use the first complete JSON body. A normal hit avoids the site API.
const headStart = 1000;
const deadline = 5500;

async function publicJSON(url: string, signal: AbortSignal) {
  const response = await fetch(url, {
    credentials: "omit",
    referrerPolicy: "no-referrer",
    redirect: "error",
    signal,
  });
  if (
    !response.ok ||
    !response.headers.get("content-type")?.includes("application/json")
  )
    throw Error("Public data unavailable");
  // A partial or malformed JSON body must never cancel a healthy backup.
  const body = await response.json();
  return { ok: true, status: response.status, json: async () => body };
}

export async function publicRead(
  query: string,
  signal?: AbortSignal,
  headers?: Record<string, string>,
): Promise<CatalogueResponse> {
  const origin = "/api/catalogue?" + query;
  const path = !new Headers(headers).has("authorization") && routes.get(query);
  signal?.throwIfAborted();
  if (!path) {
    const timeout = AbortSignal.timeout(12_000);
    return fetch(origin, { signal: signal ? AbortSignal.any([signal, timeout]) : timeout, headers });
  }

  const first = typeof window !== "undefined" ? window.ezJobsFirst : undefined;
  const early = first?.get(path);
  if (early) first?.delete(path);

  const controller = new AbortController();
  const active = signal ? AbortSignal.any([signal, controller.signal]) : controller.signal;
  const budget = setTimeout(() => controller.abort(), deadline);
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const edge = early
      ? early.then((response) => {
          if (!response) throw Error("Public cache miss");
          return response;
        })
      : publicJSON(publicEdge + "/" + path, active);
    // Count time spent downloading the app against the inline fetch's lead.
    const elapsed =
      early && window.ezJobsStarted !== undefined
        ? performance.now() - window.ezJobsStarted
        : 0;
    const backup = new Promise<void>((start) => {
      timer = setTimeout(start, Math.max(0, headStart - elapsed));
      edge.catch(start);
    }).then(() => {
      active.throwIfAborted();
      return publicJSON(origin, active);
    });
    // A prefetched body has its own signal, so the caller must be able to
    // stop waiting for it independently of either fetch.
    const cancelled = new Promise<never>((_, reject) => {
      active.onabort = () => reject(active.reason);
    });
    return await Promise.race([Promise.any([edge, backup]), cancelled]);
  } finally {
    clearTimeout(timer);
    clearTimeout(budget);
    controller.abort();
  }
}
