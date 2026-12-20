export const publicEdge = "https://ezjobs-public.sapnilbhatnagar07.workers.dev";

// Only these exact, non-personalized reads can leave the origin. Never retry
// a signed-in request, a custom search, or a versioned refresh at the edge.
const routes = new Map([
  ["geographies=1", "cities"],
  ["pulse=1&city=world", "pulse"],
  ["atlas=1", "map"],
  ["city=world&sort=recent&facets=true&limit=40", "recent"],
]);
export async function publicRead(
  query: string,
  signal?: AbortSignal,
  headers?: Record<string, string>,
) {
  const path = !headers?.Authorization && routes.get(query);
  if (path) {
    try {
      const timeout = AbortSignal.timeout(2000);
      const response = await fetch(
        publicEdge + "/" + path,
        {
          credentials: "omit",
          referrerPolicy: "no-referrer",
          redirect: "error",
          signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
        },
      );
      if (
        response.ok &&
        response.headers.get("content-type")?.includes("application/json")
      )
        return response;
    } catch {
      signal?.throwIfAborted();
    }
  }
  return fetch("/api/catalogue?" + query, { signal, headers });
}
