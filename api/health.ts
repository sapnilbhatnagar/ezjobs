import type { IncomingMessage, ServerResponse } from "node:http";
import { json, operatorAuthorised } from "../server/http.ts";
import { serviceRpc } from "../server/serviceRpc.ts";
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
    const health = await serviceRpc<{ status: string }>(
      "ezjobs_health",
      {},
      7000,
    );
    json(res, health.status === "ok" ? 200 : 503, health);
  } catch {
    json(res, 503, {
      error: "Health checks could not reach the data service.",
    });
  }
}
