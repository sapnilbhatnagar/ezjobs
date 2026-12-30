// The scheduled build: everything the lanes have read, plus the live catalogue, into one new index.
//   node scripts/index/publish.ts            on GitHub, from the scheduled workflow on main
// A build that has lost a large part of the last one is a fault, not news. It stops and keeps the old index.
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { setTimeout as delay } from "node:timers/promises";
import { addresses, rolePage, sitemap } from "../../cloudflare/jobIndex/render.ts";
import { origin } from "../../server/discovery.ts";
import { bucketOf, decode, hexId, LISTED, type RecordRow } from "../../shared/jobIndex/codec.ts";
import { JobIndex } from "../../shared/jobIndex/engine.ts";
import { isOpenRole } from "../../src/lib/accessRules.ts";
import { STAGES } from "../../server/startups.ts";
import { reviewedTech } from "../../server/techEmployer.ts";
import { currentFile, matchCompany, registerRows, sponsorNorm, type Candidate } from "../../server/sponsorRegister.ts";
import { WIDE } from "../../server/wideReaders.ts";
import { sweepLanes } from "../../server/worldStorage.ts";
import { request } from "../backend/worldRequest.ts";
import { boardNames, build, type CatalogueCity, type CatalogueRow, type Feed, type Input } from "./build.ts";
import { findSites, reviewedSites, type Sites } from "./sites.ts";
import { INDEX, loadState, saveState, store } from "./store.ts";
import { unpack } from "./sweep.ts";
import { coveredBy, readTexts, type Row, type Texts } from "./texts.ts";
import { upload, type Hashes } from "./upload.ts";

const json = <T>(data: Uint8Array) => JSON.parse(gunzipSync(data).toString("utf8")) as T;
const keep = (name: string, value: unknown) => saveState(name, gzipSync(JSON.stringify(value), { level: 6 }));
type Catalogue = { at: number; rows: CatalogueRow[]; cities: CatalogueCity[]; boards: string[] };

/** The database publishes its own snapshot on a timer. Wait for one rather than ask for a heavier read. */
async function catalogue(): Promise<Catalogue> {
  const last = await loadState("catalogue"), kept = last ? json<Catalogue>(last) : null;
  for (let attempt = 0; attempt < 14; attempt++) {
    try {
      const rows: CatalogueRow[] = [];
      let cities: CatalogueCity[] = [], version = "";
      for (let part = 0, parts = 1; part < parts; part++) {
        const page = (await request(`?catalogue=${part}${version ? "&version=" + encodeURIComponent(version) : ""}`)) as { version: string; parts: number; cities: CatalogueCity[] | null; rows: CatalogueRow[] } | null;
        if (!page?.rows?.length) throw Error("not ready");
        version = page.version; parts = page.parts; cities = page.cities ?? cities; rows.push(...page.rows);
      }
      const { boards } = (await request("?discovery=1")) as { boards: { provider: string; slug: string }[] };
      if (!cities.length || (kept && rows.length < kept.rows.length * 0.6)) throw Error("incomplete");
      const fresh = { at: Date.now(), rows, cities, boards: boards.map((b) => b.provider + ":" + b.slug) };
      await keep("catalogue", fresh);
      return fresh;
    } catch { await delay(60000); }
  }
  if (kept && Date.now() - kept.at < 36 * 3600000) return kept;
  throw Error("No recent catalogue snapshot. The current index stays.");
}

/** UK employers with a sponsor licence, matched by name and town exactly as the catalogue does. */
async function sponsors() {
  try {
    const { url } = await currentFile(), res = await fetch(url, { signal: AbortSignal.timeout(60000) });
    if (!res.ok) throw Error("unreadable");
    const rows = registerRows(await res.text());
    if (rows.length < 50000) throw Error("too small");
    const byWord = new Map<string, Candidate[]>();
    rows.forEach((r, id) => { for (const word of new Set([r.norm.split(" ")[0], r.trading?.split(" ")[0]])) if (word) { const at = byWord.get(word); if (at) at.push({ id, ...r }); else byWord.set(word, [{ id, ...r }]); } });
    return (name: string, cities: string[]) => !!matchCompany({ id: "", name, cities }, byWord.get(sponsorNorm(name).split(" ")[0]) ?? []);
  } catch (error) {
    console.log("Sponsor register not read, so no licence labels this time:", (error as Error).message);
    return undefined;
  }
}

const boardLines = (text: string) => text.split(/\r?\n/).map((l) => l.replace(/(?:^|\s+)#.*$/, "").trim()).filter(Boolean);
/** Boards read and left out, on lines that start with "-". */
export const leftOut = (text: string) => new Set(boardLines(text).filter((l) => l.startsWith("-")).map((l) => l.slice(1).toLowerCase()));
/** One board on each line, "lane:address", with "= Name" where the site does not state its employer clearly. */
export const approvedBoards = (text: string) => new Map(boardLines(text).filter((l) => !l.startsWith("-")).map((l): [string, string | undefined] => { const [board, name] = l.split(/\s+=\s+/); return [board.toLowerCase(), name]; }));

/** On a manual publication, check all selected HTML against the packed data before switching the live index.
 *  This stays on the build runner. No public requests, employer links or description text in the log. */
export async function auditSearchPreviews(result: ReturnType<typeof build>) {
  const ix = new JobIndex(await decode(result.file)), { widePreviews } = addresses(ix);
  const expected = result.report.searchPreviews.listed;
  if (widePreviews.length !== expected) throw Error("Preview eligibility changed during encoding");
  if (!expected) return { checked: 0 };
  const last = sitemap(ix)!.match(/<sitemap>/g)!.length - 1, xml = sitemap(ix, last)!;
  const paths = new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]));
  if (paths.size !== expected) throw Error("Unexpected preview sitemap size");
  for (let i = 0; i < ix.head.roles; i++) {
    if (!ix.isWide(i) || !(ix.c.flags[i] & LISTED)) continue;
    const id = ix.id(i), url = origin + "/job/" + id;
    if (!paths.delete(url) || !isOpenRole(id, ix.companyOf(i)[0])) throw Error("Invalid public preview selection");
    const pack = result.packs.get(bucketOf(ix.c.idLow[i]));
    const record = pack && (JSON.parse(gunzipSync(pack).toString()) as Record<string, RecordRow>)[hexId(ix.c.idHigh[i], ix.c.idLow[i])];
    if (!record) throw Error("Missing preview record");
    const html = rolePage(ix, i, record);
    if (html.match(/rel="canonical"/g)?.length !== 1 || !html.includes('rel="canonical" href="' + url + '"') ||
        !html.includes('"@type":"WebPage"') || !html.includes("data-role-preview") || !html.includes("Apply on employer site") ||
        /content="noindex|"@type":"JobPosting"/.test(html) || !/href="\/jobs\//.test(html))
      throw Error("Invalid public preview HTML");
  }
  if (paths.size) throw Error("Extra preview URLs");
  return { checked: expected };
}

if (import.meta.main) {
  const list = new URL("./approved.txt", import.meta.url), listed = existsSync(list) ? readFileSync(list, "utf8") : "", approved = approvedBoards(listed), out = leftOut(listed);
  const feeds = new Map<string, Feed>(), read: Record<string, number> = {};
  for (const lane of [...WIDE, ...sweepLanes]) {
    const saved = await loadState("lane-" + lane);
    if (!saved) { console.log("Missing feed state", lane); continue; }
    const boards = unpack(saved);
    let failed = 0, stale = 0, missingText = 0;
    const cutoff = Date.now() - 36 * 3600000;
    for (const [slug, b] of boards) {
      if (!b.ok) failed++;
      else if (b.lights.length && b.at < cutoff) stale++;
      if (!b.lights.length) continue;
      if (b.lights.some(role => !role.text)) missingText++;
      feeds.set(lane + ":" + slug, { lights: b.lights, names: boardNames(lane, b), at: b.ok ? b.at : undefined, site: b.site });
    }
    console.log("Feed audit", lane, { boards: boards.size, failed, stale, missingText });
    read[lane] = [...feeds.keys()].filter((k) => k.startsWith(lane + ":")).length;
  }
  const live = await catalogue(), found = await loadState("sites"), reviewed = reviewedSites(readFileSync(new URL("./sites.txt", import.meta.url), "utf8"));
  // Cloudflare writes the page of each role whose text is here, so a crawler never waits for the database.
  const registered = new Set(live.boards), savedTexts = await loadState("texts");
  const { texts, ...reading } = await readTexts(savedTexts ? json<Texts>(savedTexts) : {}, live.rows, coveredBy(feeds, registered, live.rows), async (ids) => ((await request("?texts=1", { ids })) as { rows: Row[] }).rows);
  if (reading.read) await keep("texts", texts);
  const lists = await loadState("lists");
  const input: Input = {
    feeds, catalogue: live.rows, cities: live.cities, registered, texts, now: Date.now(), sponsors: await sponsors(), sites: { ...(found ? json<Sites>(found) : {}), ...reviewed },
    published: new Set(lists ? json<string[]>(lists) : []),
    tech: reviewedTech(readFileSync(new URL("./tech.txt", import.meta.url), "utf8")),
    ...(existsSync(new URL("./startups.txt", import.meta.url)) ? { startups: reviewedTech(readFileSync(new URL("./startups.txt", import.meta.url), "utf8")) } : {}),
    // The founder can let clean new boards in without a manual read by setting INDEX_NEW_BOARDS to "publish".
    ...(process.env.INDEX_NEW_BOARDS === "publish" ? {} : { approved }),
  };
  let result = build(input);
  // New employers get their own icon in the same run. Failing to find one never stops a build.
  try {
    const sites = await findSites(result.report.siteless, input.sites!, 480);
    if (Object.keys(sites).length > Object.keys(input.sites!).length) { result = build({ ...input, sites }); await keep("sites", sites); }
  } catch (error) { console.log("Employer sites not read this time:", (error as Error).message); }
  const status = (await (await fetch(INDEX + "/status")).json()) as { roles: number }, { held, queue: unread, siteless, startups, ...numbers } = result.report;
  const queue = unread.filter((q) => !out.has(q.board.toLowerCase()));
  if (status.roles && numbers.roles < status.roles * 0.6) throw Error(`This build has ${numbers.roles} roles and the live index has ${status.roles}. The live index stays.`);
  if (process.env.GITHUB_EVENT_NAME === "workflow_dispatch") console.log("Search preview audit", await auditSearchPreviews(result));
  const saved = await loadState("packs"), { hashes, ...sent } = await upload(result, saved ? json<Hashes>(saved) : {}, store);
  await keep("packs", hashes);
  await keep("lists", [...result.head.pages, ...(result.head.salaries ?? [])].map(([path]) => path));
  await keep("queue", queue);
  const report = { ...numbers, startups: startups.length, withoutIcon: siteless.length, texts: reading, sent, boardsRead: read, held: Object.fromEntries(Object.entries(held).map(([why, boards]) => [why, boards.length])), waitingForReview: { boards: queue.length, roles: queue.reduce((s, q) => s + q.roles, 0) } };
  console.log(JSON.stringify(report, null, 1));
  if (startups.length) console.log("Startups by their own adverts:\n" + startups.slice(0, 600).map((s) => `${s.slug}  # ${s.name} (${STAGES[s.stage] || "startup"}, ${s.roles})`).join("\n"));
  // To let one in, read who it is and paste its line into approved.txt. To leave it out for good, start the line with "-".
  if (queue.length) console.log("Waiting for a read:\n" + queue.sort((a, b) => b.roles - a.roles).map((q) => `${q.board}  # ${q.name} (${q.roles})`).join("\n"));
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, "### Job index\n```json\n" + JSON.stringify(report, null, 1) + "\n```\n");
}
