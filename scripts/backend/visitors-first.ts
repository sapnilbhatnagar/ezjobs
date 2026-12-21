import { setTimeout as delay } from "node:timers/promises";
import { serviceRpc } from "../../server/serviceRpc.ts";

const homeList = { p_options: { city: "world", sort: "recent", facets: true, limit: 40 } };
async function homeListTime() {
  const started = Date.now();
  try { await serviceRpc("ezjobs_search", homeList, 8000); return Date.now() - started; }
  catch { return Infinity; }
}

/** Bulk work shares a small database with the live site. Go on only while the home list is quick:
 * wait while it is slow, and answer false when it stays slow so the caller stops. */
export async function visitorsFirst({ limit = 2000, tries = 6, pause = 20_000, time = homeListTime } = {}) {
  for (let at = 0; at < tries; at++) {
    const ms = await time();
    if (ms <= limit) return true;
    console.log(JSON.stringify({ waiting: at + 1, homeListMs: Number.isFinite(ms) ? ms : "failed" }));
    if (at < tries - 1) await delay(pause);
  }
  return false;
}
