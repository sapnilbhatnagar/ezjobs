// Builds an index on this machine from local sweeps, for review and development. Reads the public
// catalogue snapshot once and keeps it beside the sweeps. Nothing is uploaded.
//   node --env-file=.env.local scripts/index/local.ts <state folder> <directory folder> <output folder> [aggregate folder]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { serviceRpc } from "../../server/serviceRpc.ts";
import { reviewedTech } from "../../server/techEmployer.ts";
import { WIDE, type Wide } from "../../server/wideReaders.ts";
import { sweepLanes } from "../../server/worldStorage.ts";
import { boardNames, build, type CatalogueCity, type CatalogueRow, type Feed } from "./build.ts";
import { approvedBoards } from "./publish.ts";
import { reviewedSites, type Sites } from "./sites.ts";
import { directory, unpack } from "./sweep.ts";
import type { Texts } from "./texts.ts";

const [state, csvs, out, agg = state] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const saved = state + "/catalogue.json";
// SKIP_CATALOGUE=1 leaves the database alone when it is busy.
if (!existsSync(saved) && !process.env.SKIP_CATALOGUE) {
  const rows: CatalogueRow[] = [], p_asof = new Date().toISOString();
  for (let last: CatalogueRow | undefined; ; ) {
    const batch = await serviceRpc<CatalogueRow[]>("ezjobs_directory_rows", { p_asof, p_before: last?.[6] ?? null, p_after: last?.[0] ?? null }, 9000);
    rows.push(...batch);
    if (batch.length < 12000) break;
    last = batch.at(-1);
  }
  const cities = await serviceRpc<CatalogueCity[]>("ezjobs_directory_cities", {}, 9000);
  writeFileSync(saved, JSON.stringify({ rows, cities }));
}
const { rows, cities } = (existsSync(saved) ? JSON.parse(readFileSync(saved, "utf8")) : { rows: [], cities: [] }) as { rows: CatalogueRow[]; cities: CatalogueCity[] };
const registry = state + "/registry.json";
if (!existsSync(registry) && !process.env.SKIP_CATALOGUE) writeFileSync(registry, JSON.stringify(await serviceRpc("ezjobs_world_registry", {})));
const registered = new Set((existsSync(registry) ? (JSON.parse(readFileSync(registry, "utf8")) as { provider: string; slug: string }[]) : []).map((b) => b.provider + ":" + b.slug));
const feeds = new Map<string, Feed>(), lanes = [...WIDE, ...sweepLanes];
for (const lane of lanes) {
  const file = [`${state}/${lane}.gz`, `${agg}/${lane}/lights-${lane}.gz`].find((f) => existsSync(f));
  if (!file) continue;
  const boards = unpack(readFileSync(file)), csv = existsSync(`${csvs}/${lane}.csv`) ? readFileSync(`${csvs}/${lane}.csv`, "utf8") : "";
  // On GitHub, Ashby and Lever names come from each board's own page. Here the directory's name stands in.
  const listed = WIDE.includes(lane as Wide) ? directory(lane as Wide, csv) : new Map([...csv.matchAll(/^(?:"((?:[^"]|"")*)"|([^,\n]*)),([^,\n]*),/gm)].map((m) => [m[3], (m[1] ?? m[2]).trim()]));
  for (const [slug, b] of boards) if (b.lights.length) feeds.set(lane + ":" + slug, { lights: b.lights, names: boardNames(lane, { ...b, listed: listed?.get(slug) ?? b.listed }), at: b.ok ? b.at : undefined, site: b.site });
}
const texts: Texts = existsSync(state + "/texts.json") ? JSON.parse(readFileSync(state + "/texts.json", "utf8")) : {};
const sites: Sites = { ...(existsSync(state + "/sites.json") ? JSON.parse(readFileSync(state + "/sites.json", "utf8")) : {}), ...reviewedSites(readFileSync(new URL("./sites.txt", import.meta.url), "utf8")) };
const started = Date.now(), approved = approvedBoards(readFileSync(new URL("./approved.txt", import.meta.url), "utf8")), result = build({ feeds, catalogue: rows, cities, registered, texts, sites, approved, tech: reviewedTech(readFileSync(new URL("./tech.txt", import.meta.url), "utf8")), now: Date.now() });
writeFileSync(out + "/index.bin", result.file);
writeFileSync(out + "/packs.json", JSON.stringify([...result.packs].map(([b, z]) => [b, z.toString("base64")])));
const { held, queue, siteless, ...numbers } = result.report;
// QUEUE=1 lists every board that passes the rules, for a person to read.
if (process.env.QUEUE) writeFileSync(out + "/queue.json", JSON.stringify(build({ feeds, catalogue: rows, cities, registered, approved: new Map(), now: Date.now() }).report.queue));
writeFileSync(out + "/siteless.json", JSON.stringify(siteless));
writeFileSync(out + "/waiting.json", JSON.stringify(queue));
console.log(JSON.stringify({ ...numbers, siteless: siteless.length, waiting: queue.length, bytes: result.file.length, packs: result.packs.size, packBytes: [...result.packs.values()].reduce((s, z) => s + z.length, 0), ms: Date.now() - started, held: Object.fromEntries(Object.entries(held).map(([k, v]) => [k, v.length])), queue: queue.length }));
