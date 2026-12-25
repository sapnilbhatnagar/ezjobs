import type { IncomingMessage, ServerResponse } from "node:http";
import { json } from "../server/http.ts";
import { serviceRpc } from "../server/serviceRpc.ts";

// Which map engine a page should start. Mapbox only while this month's loads are under a cap
// kept below Mapbox's free tier; otherwise the keyless MapLibre map. Never charges anyone:
// the Mapbox account is also usage-limited with no payment method.
export const MAPBOX_MONTHLY_CAP = 45000;

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== "GET") {
    json(res, 405, { error: "Use GET." });
    return;
  }
  const token = process.env.MAPBOX_TOKEN;
  if (!token || !/^pk\.[A-Za-z0-9._-]{20,400}$/.test(token)) {
    json(res, 200, { engine: "maplibre", reason: "not_configured" });
    return;
  }
  try {
    const claim = await serviceRpc<{ granted: boolean; loads: number; cap: number }>(
      "ezjobs_claim_map_load",
      { p_cap: MAPBOX_MONTHLY_CAP },
      4000,
    );
    if (claim.granted === false) {
      json(res, 200, { engine: "maplibre", reason: "monthly_cap" });
      return;
    }
    if (claim.granted !== true || claim.cap !== MAPBOX_MONTHLY_CAP ||
        !Number.isSafeInteger(claim.loads) || claim.loads < 1 || claim.loads > MAPBOX_MONTHLY_CAP) {
      json(res, 200, { engine: "maplibre", reason: "budget_unavailable" });
      return;
    }
    json(res, 200, { engine: "mapbox", token });
  } catch {
    // Without a working counter the budget cannot be guaranteed, so use the keyless map.
    json(res, 200, { engine: "maplibre", reason: "budget_unavailable" });
  }
}
