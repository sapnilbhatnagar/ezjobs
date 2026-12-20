// Operator only. Install a purpose-specific key without putting any credential
// in argv, a file, or a workflow. Only the read-only key goes to Cloudflare.
import { spawnSync } from "node:child_process";
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";

const ref = readFileSync("supabase/.temp/project-ref", "utf8").trim();
const secret = process.env.CRON_SECRET;
if (!/^[a-z0-9]{20}$/.test(ref) ||
    process.env.SUPABASE_URL !== "https://" + ref + ".supabase.co" ||
    !secret || !/^[a-f0-9]{64}$/.test(secret))
  throw Error("Verify project and collection configuration.");
const preview = process.argv[2] === "--preview";
if (process.argv.length > (preview ? 3 : 2)) throw Error("Choose --preview or omit the flag for polling.");
const name = preview ? "EZJOBS_PREVIEW_KEY" : "EZJOBS_POLL_KEY";
const purpose = preview ? "public-browse" : "collect-feeds";
const key = createHmac("sha256", secret).update("ezjobs/" + purpose + "/v1").digest("hex");
const result = spawnSync("supabase", ["secrets", "set", "--project-ref", ref, "--env-file", "/dev/stdin"], {
  input: name + "=" + key + "\n",
});
if (result.status !== 0) throw Error("Could not configure the Edge key.");
if (preview) {
  const { HOME, PATH, TMPDIR, USER } = process.env;
  const worker = spawnSync("npx", [
    "--yes", "wrangler@4.176.0", "secret", "put", name, "--config", "cloudflare/wrangler.jsonc",
  ], { input: key, env: { HOME, PATH, TMPDIR, USER } });
  if (worker.status !== 0) throw Error("Check the linked Cloudflare worker before retrying.");
}
console.log("Configured " + purpose + " key.");
