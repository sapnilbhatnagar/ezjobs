import { collectSources } from "../../../server/sourceWorker.ts";
import { callRpc } from "../../../server/serviceRpc.ts";
import { handlePoll } from "./handler.ts";

const url = Deno.env.get("SUPABASE_URL");
const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ||
  JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}").default;
const pollKey = Deno.env.get("EZJOBS_POLL_KEY");

Deno.serve((request) =>
  handlePoll(request, pollKey, () =>
    collectSources({
      limit: 24,
      concurrency: 3,
      budgetMs: 45000,
      rpc: (name, args, timeout) => callRpc(url, key, name, args, timeout),
    }))
);
