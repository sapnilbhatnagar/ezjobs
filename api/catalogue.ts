import { applicationForm } from "../server/applicationForm.ts";
import { DEFAULT_POSTED, POSTED_WINDOWS, postedParam } from "../shared/postingWindows.ts";
import { hydrateRoleDetail } from "../server/roleDetail.ts";
import { hasFullAccess } from "../server/session.ts";
import { isOpenRole, redactPage } from "../src/lib/accessRules.ts";
import type { IncomingMessage, ServerResponse } from "node:http";
let atlasCache: { body: string; until: number } | undefined;
let pendingAtlas: Promise<string> | undefined;
// A warm instance can bridge a brief database outage with its last public
// aggregate. The 60s fresh period and 4m grace period never restart on failure.
const atlasBackup = () => atlasCache && Date.now() < atlasCache.until + 240_000 ? atlasCache.body : undefined;

// Only this argument-free, public aggregate may be shared across viewers.
// One cold request per instance, including when several map tabs open at once.
async function atlasSnapshot(read: () => Promise<Response>) {
  if (atlasCache && atlasCache.until > Date.now()) return atlasCache.body;
  pendingAtlas ??= read().then(async (response) => {
    if (!response.ok) throw Error("atlas unavailable");
    const body = await response.text();
    if (!body || body.trim() === "null") throw Error("atlas unavailable");
    atlasCache = { body, until: Date.now() + 60_000 };
    return body;
  }).finally(() => { pendingAtlas = undefined; });
  return pendingAtlas;
}

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
) {
  res.setHeader("Content-Type", "application/json");
  if (req.method !== "GET") {
    res.statusCode = 405;
    res.setHeader("Allow", "GET");
    res.end("{}");
    return;
  }
  const url = process.env.SUPABASE_URL,
    key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) {
    res.statusCode = 503;
    res.setHeader("Cache-Control", "no-store");
    res.end(JSON.stringify({ error: "Catalogue is being configured." }));
    return;
  }
  const started = Date.now();
  let operation = "validate";
  try {
    const input = new URL(req.url ?? "/", "https://ezjobs.invalid")
      .searchParams;
    let name = "ezjobs_search",
      args: Record<string, unknown> = {};
    // Paid callers ask with access=full and their token. That keeps them in a
    // separate, uncached response; everyone else shares the cached free view.
    const wantsFull = input.get("access") === "full";
    const full = wantsFull && (await hasFullAccess(req.headers.authorization));
    if (input.get("atlas") === "1") name = "ezjobs_atlas";
    else if (input.get("geographies") === "1") name = "ezjobs_geographies";
    else if (input.get("pulse") === "1") {
      // The feed pulse: counts and timestamps only, the same for every viewer.
      name = "ezjobs_pulse";
      const city = input.get("city") ?? "london";
      // A city id, "world" or a country scope such as "country:US" (the job list's scopes).
      if (!/^(?:[a-z0-9-]{1,80}|country:[A-Z]{2})$/.test(city)) throw Error("invalid");
      args = { p_city: city };
    }
    else if (input.has("ids")) {
      name = "ezjobs_roles";
      const ids = JSON.parse(input.get("ids")!);
      if (
        !Array.isArray(ids) ||
        ids.length > 100 ||
        ids.some(
          (id) => typeof id !== "string" || !/^[a-z0-9-]{1,180}$/.test(id),
        )
      )
        throw Error("invalid");
      args = { p_ids: ids };
    } else if (input.has("id")) {
      name = "ezjobs_job";
      const id = input.get("id")!;
      if (!/^[a-z0-9-]{1,180}$/.test(id)) throw Error("invalid");
      args = { p_id: id };
    } else {
      const options: Record<string, unknown> = {
        city: input.get("city") ?? "london",
        query: input.get("query") ?? "",
        sort: input.get("sort") ?? "recent",
        limit: Number(input.get("limit") ?? 40),
      };
      if (
        String(options.city).length > 80 ||
        String(options.query).length > 160 ||
        !["recent", "salary"].includes(String(options.sort)) ||
        !Number.isInteger(options.limit) ||
        Number(options.limit) < 1 ||
        Number(options.limit) > 100
      )
        throw Error("invalid");
      if (input.has("roles")) {
        const roles = JSON.parse(input.get("roles")!);
        if (
          !Array.isArray(roles) ||
          roles.length > 16 ||
          roles.some(
            (r) => typeof r !== "string" || !/^[a-z0-9][a-z0-9 &-]{0,40}$/.test(r),
          )
        )
          throw Error("invalid");
        if (roles.length) options.roles = roles;
      }
      if (input.has("sector")) {
        const sector = input.get("sector")!;
        if (!/^[a-z]{2,20}$/.test(sector)) throw Error("invalid");
        options.sector = sector;
      }
      for (const key of ["team", "workplace", "company", "stage"])
        if (input.has(key)) {
          const value = input.get(key)!;
          if (value.length > 100) throw Error("invalid");
          options[key] = value;
        }
      for (const key of ["min_salary", "west", "south", "east", "north"])
        if (input.has(key)) {
          const value = Number(input.get(key));
          if (!Number.isFinite(value)) throw Error("invalid");
          options[key] = value;
        }
      for (const key of ["facets", "senior_only", "posted_week", "located_only", "sponsor_only", "tech_only"])
        if (input.has(key)) options[key] = input.get(key) === "true";
      if (["west", "east", "north", "south"].some(key => input.has(key))) {
        const { west, east, north, south } = options;
        if (![west, east, north, south].every(Number.isFinite) ||
          Math.abs(Number(west)) > 180 || Math.abs(Number(east)) > 180 ||
          Number(south) < -90 || Number(north) > 90 || Number(south) > Number(north)) throw Error("invalid");
        // A city-centre placeholder cannot establish that a job is inside an area.
        options.located_only = true;
      }
      if (input.has("posted_days")) {
        const key = input.get("posted_days");
        const period = POSTED_WINDOWS.find(o => postedParam(o.days) === key);
        if (!period) throw Error("invalid");
        // The database goes back 45 days. Older open roles are in the job index.
        options.posted_days = key === "hour" ? key : Math.min(period.days, DEFAULT_POSTED);
      }
      if (input.has("since")) {
        // New since your last visit: an hour in the last 21 days (see migration 046).
        const since = input.get("since")!;
        const at = Date.parse(since);
        if (!/^\d{4}-\d{2}-\d{2}T\d{2}:00:00(?:\.000)?Z$/.test(since) || !(at > Date.now() - 21 * 864e5) || at > Date.now()) throw Error("invalid");
        options.since = since;
      }
      if (input.has("cursor")) {
        const cursor = JSON.parse(input.get("cursor")!);
        if (
          !cursor ||
          !Number.isFinite(Number(cursor.score)) ||
          typeof cursor.id !== "string" ||
          cursor.id.length > 180
        )
          throw Error("invalid");
        options.cursor = cursor;
      }
      if (input.get("map") === "1") name = "ezjobs_map";
      args = { p_options: options };
    }
    operation = name;
    const read = () => fetch(`${url}/rest/v1/rpc/${name}`, {
      method: "POST",
      headers: { apikey: key, "Content-Type": "application/json" },
      body: JSON.stringify(args),
      // Leave time to transfer the backup within the browser's 5.5s budget.
      signal: AbortSignal.timeout(name === "ezjobs_atlas" && atlasBackup() ? 3000 : 8000),
    });
    if (name === "ezjobs_atlas") {
      try {
        const body = await atlasSnapshot(read);
        res.setHeader("Cache-Control", "public, max-age=30, s-maxage=120, stale-while-revalidate=180, stale-if-error=21600");
        res.end(body);
      } catch (failure) {
        const backup = atlasBackup();
        if (!backup) throw failure;
        res.setHeader("Cache-Control", "no-store");
        res.end(backup);
      }
      return;
    }
    const response = await read();
    if (!response.ok) {
      const failure = await response.json().catch(() => null);
      console.warn(
        JSON.stringify({
          event: "catalogue_upstream_failure", operation, ms: Date.now() - started,
          status: response.status,
          code:
            typeof failure?.code === "string" &&
            /^[A-Z0-9]{3,12}$/.test(failure.code)
              ? failure.code
              : "unknown",
        }),
      );

      res.statusCode = response.status === 400 ? 400 : 503;
      res.setHeader("Cache-Control", "no-store");
      res.end(
        JSON.stringify({
          error: "The catalogue could not be loaded. Please retry.",
        }),
      );
      return;
    }
    res.setHeader(
      "Cache-Control",
      wantsFull
        ? "private, no-store"
        : name === "ezjobs_pulse"
          ? "public, max-age=20, s-maxage=30, stale-while-revalidate=30"
          : "public, max-age=15, s-maxage=60, stale-while-revalidate=120, stale-if-error=21600",
    );
    if (name === "ezjobs_job") {
      // A full description is only for roles open on the viewer's plan.
      const role = await response.json();
      if (!full && role && !isOpenRole(String(role.id), String(role.company?.id ?? ""))) {
        res.statusCode = 402;
        res.setHeader("Cache-Control", "no-store");
        res.end(JSON.stringify({ error: "Unlock all descriptions and apply links with an EzJobs pass.", locked: true }));
        return;
      }
      if (input.get("application") === "1") {
        res.setHeader("Cache-Control", "private, no-store");
        res.end(JSON.stringify(await applicationForm(role)));
        return;
      }
      res.end(JSON.stringify(await hydrateRoleDetail(role)));
      return;
    }
    const text = await response.text();
    res.end(
      full || name === "ezjobs_geographies" || name === "ezjobs_pulse"
        ? text
        : redactPage(text),
    );
  } catch (error) {
    if (
      !(error instanceof SyntaxError) &&
      (error as Error).message !== "invalid"
    )
      console.warn(
        JSON.stringify({
          event: "catalogue_connection_failure", operation, ms: Date.now() - started,
          kind:
            (error as Error).name === "TimeoutError" ? "timeout" : "connection",
        }),
      );

    res.statusCode =
      (error as Error).message === "invalid" || error instanceof SyntaxError
        ? 400
        : 503;
    res.setHeader("Cache-Control", "no-store");
    res.end(
      JSON.stringify({
        error:
          res.statusCode === 400
            ? "Check the search options."
            : "The catalogue could not be reached.",
      }),
    );
  }
}
