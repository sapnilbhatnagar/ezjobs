// Manual runs share the daily runner's private checkpoint and concurrency lock.
import { execFileSync } from "node:child_process";
import { gunzipSync } from "node:zlib";
import { readDirectoryUrls } from "./directory-urls.mjs";
import { directoryChanges, verifyKey, batchLimit } from "../../server/indexNow.ts";
import { readMarketingSnapshot } from "../../server/worldStorage.ts";

if (!process.env.SUPABASE_SECRET_KEY) process.loadEnvFile(".env.local");
const snapshot = await readMarketingSnapshot();
if (!snapshot) throw Error("No accepted Directory snapshot");
const old = JSON.parse(gunzipSync(snapshot).toString());
await verifyKey();
const urls = await readDirectoryUrls(async path => {
  const r = await fetch("https://www.ezjobs.company" + path, { redirect: "error", signal: AbortSignal.timeout(25000) });
  if (!r.ok) throw Error("HTTP " + r.status + " " + path);
  return r.text();
});
const { added, removed, current } = directoryChanges(old, urls);
const changes = added.length + removed.length;
console.log(current.size, "current URLs,", added.length, "added,", removed.length, "removed,",
  Math.ceil(changes / batchLimit), "batches");
if (changes && process.argv.includes("--submit")) {
  execFileSync("gh", ["workflow", "run", "world-index.yml", "--repo", "sapnilbhatnagar/ezjobs",
    "--ref", "main", "-f", "task=marketing"], { stdio:"inherit" });
  console.log("Requested the marketing workflow. Check its result in Admin.");
}
