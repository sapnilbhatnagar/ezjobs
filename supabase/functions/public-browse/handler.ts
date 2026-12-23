import { browseViews } from "../../../shared/browseMarkets.ts";
import { redactRole } from "../../../src/lib/accessRules.ts";
import { signed } from "../_shared/signed.ts";

type Read = (name: string, args: Record<string, unknown>) => Promise<unknown>;
type Json = Record<string, unknown>;
const record = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const failure = (status: number) =>
  Response.json({}, { status, headers: { "Cache-Control": "no-store" } });

/** Only the fixed shared views. No private reads, arbitrary filters, user
 * headers, role detail RPCs, or caller-selected limits. */
export async function handleBrowse(request: Request, key: string | undefined, read: Read) {
  const view = request.headers.get("x-ezjobs-view");
  const scope = browseViews.get(view ?? "");
  if (!view || (view !== "map" && !scope) || !signed(request, key, view + ":"))
    return failure(401);
  try {
    const page = view === "map"
      ? await read("ezjobs_atlas", {})
      : await read("ezjobs_search", {
          p_options: { ...scope, query: "", sort: "recent", limit: 40, facets: true },
        });
    if (!record(page)) return failure(503);
    const fields = view === "map"
      ? ["cities", "firms", "groups", "points"]
      : ["items", "today", "total", "facets", "companies", "next_cursor", "company_summary"];
    if (Object.keys(page).some((k) => !fields.includes(k))) return failure(503);
    if (view === "map") {
      if (!fields.every((k) => Array.isArray(page[k])))
        return failure(503);
    } else {
      if (!Array.isArray(page.items) || page.items.length > 40) return failure(503);
      page.items = page.items.map((item: unknown) => {
        if (!record(item) || typeof item.id !== "string" || !record(item.company) ||
            typeof item.company.id !== "string" || "job" in item || item.description != null)
          throw Error("Unexpected preview shape");
        return redactRole(item);
      });
    }
    return Response.json(page, { headers: {
      "X-EzJobs-View": view,
      "Cache-Control": "public, max-age=0, s-maxage=" + (view === "map" ? 60 : 30),
    } });
  } catch {
    return failure(503);
  }
}
