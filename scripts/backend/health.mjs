import { verificationTarget } from "./verificationTarget.ts";
import fs from "node:fs/promises";
if (!process.env.CRON_SECRET) throw Error("Configure operator access first.");
const origin = verificationTarget(process.env.PREVIEW_URL ?? "https://www.ezjobs.company"),
  response = await fetch(origin + "/api/health", {
    redirect: "error",
    headers: { Authorization: "Bearer " + process.env.CRON_SECRET },
    signal: AbortSignal.timeout(10000),
  }),
  health = await response.json();
await fs.mkdir("test-results/production", { recursive: true });
await fs.writeFile(
  "test-results/production/operational-health.json",
  JSON.stringify(health, null, 2),
);
console.log(JSON.stringify(health, null, 2));
if (!response.ok) process.exitCode = 1;
