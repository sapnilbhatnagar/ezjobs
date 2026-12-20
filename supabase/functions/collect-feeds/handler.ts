import { createHmac, timingSafeEqual } from "node:crypto";
import { Buffer } from "node:buffer";
import type { collectSources } from "../../../server/sourceWorker.ts";

type Batch = Awaited<ReturnType<typeof collectSources>>;

export async function handlePoll(
  request: Request,
  key: string | undefined,
  collect: () => Promise<Batch>,
) {
  const response = (status: number, body: object = {}) =>
    Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
  const time = request.headers.get("x-ezjobs-time") ?? "";
  const signature = request.headers.get("x-ezjobs-signature") ?? "";
  if (
    request.method !== "POST" ||
    !key || !/^[a-f0-9]{64}$/.test(key) ||
    !/^\d{10}$/.test(time) || Math.abs(Date.now() / 1000 - Number(time)) > 60 ||
    !/^[a-f0-9]{64}$/.test(signature) ||
    !timingSafeEqual(
      Buffer.from(signature, "hex"),
      createHmac("sha256", key).update(time).digest(),
    )
  ) return response(401);

  // Only due, leased boards. No caller-controlled IDs, limits or RPC names.
  try {
    const { claimed, completed, ms, outcomes } = await collect();
    const failed = outcomes.filter((item) => item.status === "failed").length;
    return response(200, {
      claimed,
      completed,
      ms,
      failed,
      unchanged: outcomes.filter((item) => item.status === "unchanged").length,
    });
  } catch {
    return response(503);
  }
}
