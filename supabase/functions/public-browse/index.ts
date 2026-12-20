import { callRpc } from "../../../server/serviceRpc.ts";
import { handleBrowse } from "./handler.ts";

const url = Deno.env.get("SUPABASE_URL");
const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ||
  JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}").default;
const previewKey = Deno.env.get("EZJOBS_PREVIEW_KEY");

Deno.serve((request) => handleBrowse(request, previewKey,
  (name, args) => callRpc(url, key, name, args, 4000)));
