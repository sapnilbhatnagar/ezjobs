import { withBulkSlot } from "../../../server/bulk.ts";
import { collectSources } from "../../../server/sourceWorker.ts";
import { callRpc, type serviceRpc } from "../../../server/serviceRpc.ts";
import { handlePoll } from "./handler.ts";
import { supplementDetails } from "./details.ts";

const url = Deno.env.get("SUPABASE_URL");
const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ||
  JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}").default;
const pollKey = Deno.env.get("EZJOBS_POLL_KEY");
const rpc: typeof serviceRpc = (name, args, timeout) => callRpc(url, key, name, args, timeout);

Deno.serve((request) =>
  handlePoll(request, pollKey, async () => {
    const start = Date.now();
    const batch = await collectSources({ limit: 24, concurrency: 2, budgetMs: 45000, rpc });
    const details = batch.stopped || !batch.completed ? null :
      await withBulkSlot("expand", () => supplementDetails(batch, rpc), rpc).catch(() => null);
    return { ...batch, ms: Date.now() - start, details };
  })
);
