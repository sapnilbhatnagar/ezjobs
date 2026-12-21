import { collectSources } from "../../server/sourceWorker.ts";
import { setTimeout as delay } from "node:timers/promises";
import { visitorsFirst } from "./visitors-first.ts";
const passes = Number(process.argv[2] ?? 1);
if (!Number.isInteger(passes) || passes < 1 || passes > 40)
  throw Error("Choose 1 to 40 bounded collection passes.");
// Sixteen boards at once left the live site slow for a minute afterwards (21 December 2026).
for (let at = 0; at < passes; at++) {
  if (at) await delay(4000);
  if (!(await visitorsFirst())) { console.log("The site is slow. Stopped so visitors come first."); break; }
  const report = await collectSources({
    limit: 5,
    budgetMs: 45000,
    concurrency: 1,
  });
  console.log(JSON.stringify({ pass: at + 1, ...report }));
  if (!report.claimed) break;
}
