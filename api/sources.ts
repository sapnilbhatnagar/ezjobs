import type { IncomingMessage, ServerResponse } from "node:http";
import { json, readObject } from "../server/http.ts";
import { sameOrigin, sessionUser, userRpc } from "../server/session.ts";
import { fetchBoard, validBoardSlug, type Provider } from "../server/atsAdapters.ts";
import { collectSources, matchesLocation, ukWideRole } from "../server/sourceWorker.ts";
import { placeCityOffice, layoutReference } from "../server/cityMapLayout.ts";

// Job sources for administrators (22 October 2026): read boards now, test a board before adding
// it, and add an employer, all from the admin portal. Listing, switching boards off and on and
// queueing go straight to admin-only database functions; this endpoint is for work that needs
// the collector itself.
const PROVIDERS: Provider[] = ["greenhouse", "lever", "ashby", "workable", "smartrecruiters", "workday", "recruitee", "breezy"];
const LONDON = { office_id: "london", city_id: "london", name: "London", country: "United Kingdom", country_code: "GB" };
const DAY = 86_400_000;

function board(body: Record<string, unknown>) {
  const provider = String(body.provider ?? "") as Provider;
  const slug = String(body.slug ?? "").trim();
  if (!PROVIDERS.includes(provider) || !validBoardSlug(provider, slug)) throw Error("invalid_board");
  return { provider, slug };
}

/** What a board would add: its size, London roles and fresh London roles, with a few examples. */
async function testBoard(provider: Provider, slug: string) {
  const jobs = await fetchBoard(provider, slug, AbortSignal.timeout(20000));
  if (!jobs) return { found: false as const };
  const london = jobs.filter((j) => matchesLocation(j.location, LONDON) || ukWideRole(j.location));
  const fresh = london.filter((j) => j.postedAt && Date.now() - Date.parse(j.postedAt) <= 21 * DAY);
  return {
    found: true as const,
    total: jobs.length,
    london: london.length,
    fresh: fresh.length,
    examples: [...fresh, ...london.filter((j) => !fresh.includes(j))].slice(0, 5).map((j) => ({
      title: j.title,
      location: j.location,
      posted: j.postedAt,
    })),
  };
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== "POST") {
    json(res, 405, { error: "Use POST." });
    return;
  }
  if (!sameOrigin(req)) {
    json(res, 403, { error: "Open EzJobs to continue." });
    return;
  }
  try {
    const user = await sessionUser(req);
    if (!user || !(await userRpc<boolean>(user.authorization, "ezjobs_is_admin"))) {
      json(res, 403, { error: "Administrator access only." });
      return;
    }
    const body = await readObject(req, 8192);
    if (body.action === "run") {
      // Read now: queue the chosen boards (or all of them), then read as many as fit this call.
      // Boards left over stay due and the five-minute schedule finishes them.
      const ids = Array.isArray(body.ids) ? body.ids.map(String).slice(0, 60) : undefined;
      if (ids?.some((id) => !/^[a-z]+:[A-Za-z0-9_/-]{1,120}$/.test(id))) throw Error("invalid_board");
      if (body.queue !== false)
        await userRpc<number>(user.authorization, "ezjobs_admin_queue_sources", { p_ids: ids ?? null });
      const report = await collectSources({ ids, limit: ids?.length ?? 30, budgetMs: 40000, concurrency: 6 });
      json(res, 200, report);
      return;
    }
    if (body.action === "test") {
      const { provider, slug } = board(body);
      json(res, 200, await testBoard(provider, slug));
      return;
    }
    if (body.action === "add") {
      const { provider, slug } = board(body);
      const name = String(body.name ?? "").trim().slice(0, 180);
      let website = String(body.website ?? "").trim();
      if (website && !/^https?:\/\//i.test(website)) website = `https://${website}`;
      website = website.replace(/^http:/i, "https:");
      if (!name || !/^https:\/\/[^\s]{3,300}$/.test(website)) throw Error("invalid_board");
      const preview = await testBoard(provider, slug);
      if (!preview.found) {
        json(res, 422, { error: "That board could not be read. Check the provider and the board name." });
        return;
      }
      const companyId = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80) || "employer";
      // City-wide employers get the same stable spread position every other one does.
      const office = placeCityOffice({
        id: `london-${companyId}`,
        city_id: "london",
        lat: 51.5074,
        lng: -0.1278,
        location_precision: "city",
        source_reference: layoutReference,
      });
      const added = await userRpc<{ source_id: string; company_id: string }>(user.authorization, "ezjobs_admin_add_source", {
        p: { provider, slug, name, website, company_id: companyId, lat: office.lat, lng: office.lng },
      });
      const report = await collectSources({ ids: [added.source_id], limit: 1, budgetMs: 40000 });
      json(res, 200, { added, preview, report });
      return;
    }
    json(res, 400, { error: "Unknown action." });
  } catch (error) {
    const message = (error as Error).message;
    if (message === "invalid_board" || message === "invalid_body" || error instanceof SyntaxError) {
      json(res, 400, { error: "Check the provider, board name and website." });
      return;
    }
    if (message === "user_rpc_ezjobs_admin_add_source_400") {
      json(res, 400, { error: "Check the employer details." });
      return;
    }
    if (message === "user_rpc_ezjobs_admin_add_source_409") {
      json(res, 409, { error: "That board is already listed." });
      return;
    }
    console.warn(JSON.stringify({ event: "sources_failure", kind: message.slice(0, 80) }));
    json(res, 503, { error: "Job sources could not be reached. Please retry." });
  }
}
