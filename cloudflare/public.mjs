import { browseMarkets, browseViews } from "../shared/browseMarkets.ts";
import { getLogo, logoCache, logoDomain, parseBoard } from "../server/logo.ts";

// Fixed public reads. Never forward browser cookies, bearer headers, query
// parameters or arbitrary URLs. The public-browse function redacts previews
// before they reach this cache.
const site = "https://www.ezjobs.company";
const routes = new Map([
  ["/cities", ["ezjobs_geographies", 60]],
  ["/map", ["map", 60]],
  ...Array.from(browseViews.keys(), (view) => ["/" + view, [view, 30]]),
]);
for (const [view, city] of browseMarkets)
  routes.set(view === "recent" ? "/pulse" : "/pulse/" + view, ["ezjobs_pulse", 30, city]);
// The last good copy outlives the fresh one, so a slow or unreachable database
// still leaves visitors with a list. The pulse is a live signal and has none.
const savedFor = 6 * 60 * 60;
// Return a warm fallback before the browser starts a second origin query.
const patience = 550;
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

async function browse(env, view, options) {
  if (!/^[a-f0-9]{64}$/.test(env.EZJOBS_PREVIEW_KEY ?? "")) throw Error("unconfigured");
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", encoder.encode(env.EZJOBS_PREVIEW_KEY),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const time = String(Math.floor(Date.now() / 1000));
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(view + ":" + time));
  return fetch(env.SUPABASE_URL + "/functions/v1/public-browse", {
    ...options,
    method: "POST",
    headers: {
      "x-ezjobs-view": view,
      "x-ezjobs-time": time,
      "x-ezjobs-signature": Array.from(new Uint8Array(signature),
        (byte) => byte.toString(16).padStart(2, "0")).join(""),
    },
  });
}

async function refresh(env, [source, ttl, city], key, spare) {
  const options = { signal: AbortSignal.timeout(4500), redirect: "manual" };
  const upstream = source.startsWith("ezjobs_")
    ? await fetch(env.SUPABASE_URL + "/rest/v1/rpc/" + source, {
        ...options,
        method: "POST",
        headers: {
          apikey: env.SUPABASE_PUBLISHABLE_KEY,
          "Content-Type": "application/json",
        },
        body: city ? JSON.stringify({ p_city: city }) : "{}",
      })
    : await browse(env, source, options);
  if (
    upstream.status !== 200 ||
    !upstream.headers.get("content-type")?.includes("application/json") ||
    (!source.startsWith("ezjobs_") && upstream.headers.get("x-ezjobs-view") !== source) ||
    /private|no-store/i.test(upstream.headers.get("cache-control") ?? "")
  )
    throw Object.assign(Error("Upstream refused"), { name: "upstream-" + upstream.status });
  // Read it whole, so a body that breaks off never replaces a good copy.
  const body = await upstream.arrayBuffer();
  // One can also stop early without an error, while the function behind it is being replaced.
  if (![93, 125].includes(new Uint8Array(body).at(-1))) throw Error("Incomplete answer");
  const copy = (seconds) =>
    new Response(body, {
      headers: {
        ...cors,
        "Content-Type": "application/json",
        "X-EzJobs-Source": source.startsWith("ezjobs_") ? "rpc" : "public-browse",
        "X-EzJobs-Cache": "MISS",
        "Cache-Control": "public, max-age=0, s-maxage=" + seconds,
      },
    });
  return {
    response: copy(ttl),
    stored: Promise.all([
      caches.default.put(key, copy(ttl)),
      ...(spare ? [caches.default.put(spare, copy(savedFor))] : []),
    ]),
  };
}

export default {
  async fetch(req, env, ctx) {
    const { pathname, search, searchParams } = new URL(req.url);
    const logo = pathname === "/api/logo";
    const route = routes.get(pathname);
    if (
      req.method !== "GET" ||
      (!logo && (search || !route)) ||
      req.headers.has("authorization") ||
      req.headers.has("cookie") ||
      req.headers.has("range")
    )
      return failure(400);
    if (logo) {
      const domain = searchParams.get("domain");
      const board = searchParams.get("board");
      if (searchParams.size !== 1 ||
          !(domain && logoDomain(domain) === domain ||
            board && board.length <= 180 && parseBoard(board) &&
            /^https:\/\/[a-z0-9.-]+\/[a-zA-Z0-9._-]+$/.test(board))) return failure(400);
    }
    const key = new Request(req.url);
    try {
      const saved = await caches.default.match(key);
      if (saved) {
        const response = new Response(saved.body, saved);
        response.headers.set("X-EzJobs-Cache", "HIT");
        return response;
      }
      if (logo) {
        const asset = await getLogo(searchParams);
        if (!asset) return failure(404, "missing");
        const response = new Response(asset.bytes, {
          headers: {
            ...cors,
            "Content-Type": asset.type,
            "Cache-Control": logoCache,
            "X-EzJobs-Cache": "MISS",
          },
        });
        ctx.waitUntil(caches.default.put(key, response.clone()));
        return response;
      }
      // Visitors cannot ask for this key: a query string is refused above.
      const spare = route[0] === "ezjobs_pulse" ? null : new Request(req.url + "?saved");
      const fresh = refresh(env, route, key, spare);
      // Finish and store a slow answer even after the saved copy has been sent.
      ctx.waitUntil(fresh.then(({ stored }) => stored).catch(() => {}));
      if (!spare) return (await fresh).response;
      let timer;
      const late = new Promise((done) => { timer = setTimeout(done, patience); });
      const first = await Promise.race([fresh, late]).catch(() => undefined);
      clearTimeout(timer);
      if (first) return first.response;
      const kept = await caches.default.match(spare);
      if (!kept) return (await fresh).response;
      const response = new Response(kept.body, kept);
      response.headers.set("X-EzJobs-Cache", "SAVED");
      response.headers.set("Cache-Control", "public, max-age=0");
      return response;
    } catch (error) {
      return failure(503, error.name);
    }
  },
};
