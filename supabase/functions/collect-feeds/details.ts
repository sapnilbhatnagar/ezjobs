import { hydrateRoleDetail } from "../../../server/roleDetail.ts";
import type { serviceRpc } from "../../../server/serviceRpc.ts";
import type { collectSources } from "../../../server/sourceWorker.ts";

/** Finish feed reconciliation first. A rate limit or a transient posting
 * failure must not turn an accepted board into a failed source poll. */
export async function supplementDetails(
  batch: Awaited<ReturnType<typeof collectSources>>,
  rpc: typeof serviceRpc,
) {
  if (batch.ms >= 30000) return;
  const sources = batch.outcomes
    .filter((x) => x.id.startsWith("smartrecruiters:") &&
      (x.status === "success" || x.status === "unchanged"))
    .map((x) => x.id);
  if (!sources.length) return;
  const pending = await rpc<Record<string, unknown>[]>(
    "ezjobs_pending_descriptions", { p_sources: sources }, 2500);
  const details = [];
  let throttled = false;
  for (const role of pending.slice(0, 2)) {
    const result = await hydrateRoleDetail(role, { onRateLimit: () => { throttled = true; } });
    if (throttled) break;
    if (typeof result?.description === "string" && result.description.length >= 200)
      details.push(result);
  }
  return details.length
    ? rpc<number>("ezjobs_attach_descriptions", { p_rows: details }, 4500)
    : 0;
}
