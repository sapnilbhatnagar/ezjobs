// Operator only. Install a purpose-specific key without putting any credential
// in argv, a file, or a workflow. The database derives it independently.
import { spawnSync } from "node:child_process";
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";

const ref = readFileSync("supabase/.temp/project-ref", "utf8").trim();
const secret = process.env.CRON_SECRET;
if (!/^[a-z0-9]{20}$/.test(ref) ||
    process.env.SUPABASE_URL !== "https://" + ref + ".supabase.co" ||
    !secret || !/^[a-f0-9]{64}$/.test(secret))
  throw Error("Verify project and collection configuration.");
const key = createHmac("sha256", secret).update("ezjobs/collect-feeds/v1").digest("hex");
const result = spawnSync("supabase", ["secrets", "set", "--project-ref", ref, "--env-file", "/dev/stdin"], {
  input: "EZJOBS_POLL_KEY=" + key + "\n",
});
if (result.status !== 0) throw Error("Could not configure the poll key.");
console.log("Configured Edge poll key.");
