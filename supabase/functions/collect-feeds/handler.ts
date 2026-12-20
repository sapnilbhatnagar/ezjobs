import { signed } from "../_shared/signed.ts";
import type { collectSources } from "../../../server/sourceWorker.ts";

type Batch = Awaited<ReturnType<typeof collectSources>>;

export async function handlePoll(
  request: Request,
  key: string | undefined,
  collect: () => Promise<Batch & { details?: number | null }>,
) {
  const response = (status: number, body: object = {}) =>
    Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
  if (!signed(request, key)) return response(401);

  // Only due, leased boards. No caller-controlled IDs, limits or RPC names.
  try {
    const { claimed, completed, ms, outcomes, details } = await collect();
    const failed = outcomes.filter((item) => item.status === "failed").length;
    return response(200, {
      claimed,
      completed,
      ms,
      failed,
      details,
      unchanged: outcomes.filter((item) => item.status === "unchanged").length,
    });
  } catch {
    return response(503);
  }
}
