// Fixed public reads. Never forward browser cookies, bearer headers, query
// parameters or arbitrary URLs. The origin still enforces preview redaction.
const site = "https://www.ezjobs.company";
const routes = new Map([
  ["/cities", ["ezjobs_geographies", 60]],
  ["/pulse", ["ezjobs_pulse", 30]],
  ["/map", ["atlas=1", 60]],
  ["/recent", ["city=world&sort=recent&facets=true&limit=40", 30]],
]);
const cors = {
  "Access-Control-Allow-Origin": site,
  "Access-Control-Expose-Headers": "X-EzJobs-Cache",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex",
};
const failure = (status, reason = "invalid") =>
  new Response("{}", {
    status,
    headers: { ...cors, "X-EzJobs-Error": reason, "Cache-Control": "no-store" },
  });

export default {
  async fetch(req, env, ctx) {
    const { pathname, search } = new URL(req.url);
    const route = routes.get(pathname);
    if (
      req.method !== "GET" ||
      search ||
      !route ||
      req.headers.has("authorization") ||
      req.headers.has("cookie") ||
      req.headers.has("range")
    )
      return failure(400);
    const [source, ttl] = route;
    const key = new Request(req.url);
    try {
      const saved = await caches.default.match(key);
      if (saved) {
        const response = new Response(saved.body, saved);
        response.headers.set("X-EzJobs-Cache", "HIT");
        return response;
      }
      const options = { signal: AbortSignal.timeout(4500), redirect: "manual" };
      const upstream = source.startsWith("ezjobs_")
        ? await fetch(env.SUPABASE_URL + "/rest/v1/rpc/" + source, {
            ...options,
            method: "POST",
            headers: {
              apikey: env.SUPABASE_PUBLISHABLE_KEY,
              "Content-Type": "application/json",
            },
            body: pathname === "/pulse" ? '{"p_city":"world"}' : "{}",
          })
        : await fetch(site + "/api/catalogue?" + source, options);
      if (
        upstream.status !== 200 ||
        !upstream.headers.get("content-type")?.includes("application/json") ||
        (!source.startsWith("ezjobs_") && upstream.headers.has("set-cookie")) ||
        /private|no-store/i.test(upstream.headers.get("cache-control") ?? "")
      )
        return failure(503, "upstream-" + upstream.status);
      const response = new Response(upstream.body, {
        headers: {
          ...cors,
          "Content-Type": "application/json",
          "X-EzJobs-Cache": "MISS",
          "Cache-Control": "public, max-age=0, s-maxage=" + ttl,
        },
      });
      ctx.waitUntil(caches.default.put(key, response.clone()));
      return response;
    } catch (error) {
      return failure(503, error.name);
    }
  },
};
