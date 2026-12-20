export const publicEdge = "https://ezjobs-public.sapnilbhatnagar07.workers.dev";

declare global {
  interface Window {
    ezJobsFirst?: Map<string, Promise<Response | null>>;
  }
}

// Only these exact, non-personalized reads can leave the origin. Never retry
// a signed-in request, a custom search, or a versioned refresh at the edge.
const routes = new Map([
  ["geographies=1", "cities"],
  ["pulse=1&city=world", "pulse"],
  ["atlas=1", "map"],
  ["city=world&sort=recent&facets=true&limit=40", "recent"],
]);
async function readEdge(path: string, signal?: AbortSignal) {
  const timeout = AbortSignal.timeout(2000);
  const response = await fetch(publicEdge + "/" + path, {
    credentials: "omit",
    referrerPolicy: "no-referrer",
    redirect: "error",
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  if (
    !response.ok ||
    !response.headers.get("content-type")?.includes("application/json")
  )
    return null;
  // A deadline can expire after headers arrive. Keep body failures inside
  // the fallback path. Only the four small public reads use this helper.
  return new Response(await response.arrayBuffer(), {
    headers: { "content-type": "application/json" },
  });
}
export async function publicRead(
  query: string,
  signal?: AbortSignal,
  headers?: Record<string, string>,
) {
  const path = !new Headers(headers).has("authorization") && routes.get(query);
  if (path) {
    try {
      const first =
        typeof window !== "undefined" ? window.ezJobsFirst : undefined;
      const early = first?.get(path);
      if (early) first?.delete(path);
      const response = early ? await early : await readEdge(path, signal);
      signal?.throwIfAborted();
      if (response) return response;
    } catch {
      signal?.throwIfAborted();
    }
  }
  return fetch("/api/catalogue?" + query, { signal, headers });
}
