import type { IncomingMessage, ServerResponse } from "node:http";
import { json, operatorAuthorised } from "../server/http.ts";
import { serviceRpc } from "../server/serviceRpc.ts";
import { catalogueIntake } from "../shared/catalogueIntake.ts";
export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
) {
  if (req.method !== "GET") {
    json(res, 405, { error: "Use GET." });
    return;
  }
  if (!operatorAuthorised(req)) {
    json(res, 401, { error: "Unauthorised" });
    return;
  }
  try {
    const health = await serviceRpc<{ status: string; database_bytes: number }>(
      "ezjobs_health",
      {},
      7000,
    );
    const intake = catalogueIntake(health.database_bytes);
    const status = health.status === "ok" && intake !== "open" ? "degraded" : health.status;
    json(res, status === "ok" ? 200 : 503, { ...health, status, intake });
  } catch {
    json(res, 503, {
      error: "Health checks could not reach the data service.",
    });
  }
}
