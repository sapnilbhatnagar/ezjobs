// Private, replaceable search cache. No product or account writes.
import { gzipSync, gunzipSync } from "node:zlib";
import { serviceRpc } from "./serviceRpc.ts";
import {
  digest,
  summarise,
  type WorldFeed,
  type WorldBoard,
} from "./worldIndex.ts";

export const partitions = 8;
export const registry = () =>
  serviceRpc<WorldBoard[]>("ezjobs_world_registry", {});
export type Manifest = {
  version: string;
  previous?: string[];
  created: number;
  parts: string[];
  stats: ReturnType<typeof summarise>["stats"] & {
    enabled: number;
    successful: number;
    bytes: number;
  };
};
const bucket = "world-index-private";
const path = (version: string, part: number) => `v1/${version}/${part}.gz`;
async function storage(
  method: string,
  key: string,
  data?: Buffer,
  upsert = false,
) {
  const secret = process.env.SUPABASE_SECRET_KEY,
    base = process.env.SUPABASE_URL;
  if (!secret || !base) throw Error("Missing store");
  const endpoint =
    base +
    "/storage/v1/object/" +
    (method === "GET" ? "authenticated/" : "") +
    bucket;
  const res = await fetch(endpoint + (key ? "/" + key : ""), {
    method,
    headers: {
      authorization: "Bearer " + secret,
      apikey: secret,
      "content-type": key.endsWith(".gz")
        ? "application/gzip"
        : "application/json",
      "cache-control": "no-store",
      ...(upsert ? { "x-upsert": "true" } : {}),
    },
    body: data ? new Uint8Array(data) : undefined,
    signal: AbortSignal.timeout(key === googleGrant || key === googleResults || key === coverageKey ? 3500 : 12000),
  });
  if (!res.ok) {
    const answer = await res.json().catch(() => ({}));
    if (
      method === "GET" &&
      (key === googleGrant || key === googleResults || key === coverageKey || key === redditKey || key === "current.json" || key === "discovery.json" || key.startsWith("sweep/")) &&
      (answer.statusCode === "404" || answer.error === "not_found")
    )
      return null;
    throw Error("Index storage failed " + res.status);
  }
  return Buffer.from(await res.arrayBuffer());
}
// Keep the encrypted grant separate from disposable reports. A delayed report
// write must never overwrite a newer grant from the consent flow.
const googleGrant = "marketing/search-grant.json";
const googleResults = "marketing/search-results.json";
export async function readGoogleGrant() {
  const data = await storage("GET", googleGrant);
  return data ? JSON.parse(data.toString()).sealed as string : null;
}
export const saveGoogleGrant = (sealed: string) =>
  storage("POST", googleGrant, Buffer.from(JSON.stringify({sealed})), true);
export async function readGoogleResults(): Promise<unknown> {
  const data = await storage("GET", googleResults);
  return data ? JSON.parse(data.toString()) : null;
}
export const saveGoogleResults = (data: object) =>
  storage("POST", googleResults, Buffer.from(JSON.stringify(data)), true);

// Search Console supplies site-wide indexing totals separately from Search Analytics.
const coverageKey = "marketing/index-coverage.json";
type SearchSnapshot = {
  date: string; indexed: number; excluded: number;
  performance?: { start: string; end: string; clicks: number; impressions: number; position: number };
};
function validDate(date: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && new Date(date).toISOString().slice(0,10) === date &&
    date <= new Date().toISOString().slice(0,10);
}
function coverageRecord({date, indexed, excluded, performance}: SearchSnapshot): SearchSnapshot {
  if (!validDate(date) || ![indexed, excluded].every(n => Number.isSafeInteger(n) && n >= 0))
    throw Error("Invalid indexing totals");
  if (!performance) return {date, indexed, excluded};
  const {start, end, clicks, impressions, position} = performance;
  if (!validDate(start) || !validDate(end) || start > end || !Number.isSafeInteger(clicks) ||
      !Number.isSafeInteger(impressions) || clicks < 0 || impressions < clicks || impressions <= 0 ||
      !Number.isFinite(position) || position < 1) throw Error("Invalid search totals");
  return {date, indexed, excluded, performance: {start, end, clicks, impressions, position}};
}
export async function readSearchSnapshot() {
  const data = await storage("GET", coverageKey);
  return data ? coverageRecord(JSON.parse(data.toString())) : null;
}
export async function saveSearchSnapshot(record: SearchSnapshot) {
  const current = await readSearchSnapshot();
  const performance = record.performance ?? current?.performance;
  if ((current && current.date > record.date) || (current?.performance && performance && current.performance.end > performance.end))
    throw Error("Newer report available");
  const data = coverageRecord({...record, performance});
  await storage("POST", coverageKey, Buffer.from(JSON.stringify(data)), true);
}

const redditKey = "marketing/reddit-check.json";
export const saveRedditCheck = (report: object) =>
  storage("POST", redditKey, Buffer.from(JSON.stringify(report)), true);
export async function redditCheck() {
  const data = await storage("GET", redditKey);
  return data ? JSON.parse(data.toString()) : {checked:null};
}
const marketingKey = "marketing/indexnow.gz";
export const readMarketingSnapshot = () => storage("GET", marketingKey);
export const saveMarketingSnapshot = (data: Buffer) => storage("POST", marketingKey, data, true);
export const seedMarketingSnapshot = (data: Buffer) => storage("POST", marketingKey, data);
export async function latest(): Promise<Manifest | null> {
  const b = await storage("GET", "current.json");
  return b ? JSON.parse(b.toString()) : null;
}
export type Discovery = {
  created: number;
  available: number;
  scheduled: number;
  limited?: string[];
  checked: number;
  matches: { board: string; count: number; uk?: number; sample: string }[];
  last: string[];
};
export async function discovery(): Promise<Discovery | null> {
  const bytes = await storage("GET", "discovery.json");
  return bytes ? JSON.parse(bytes.toString()) : null;
}
export async function saveDiscovery(data: Discovery) {
  if (
    (data.limited !== undefined &&
      (!Array.isArray(data.limited) ||
        data.limited.some(
          (p) =>
            ![
              "greenhouse",
              "ashby",
              "lever",
              "workable",
              "recruitee",
              "breezy",
              "teamtailor",
            ].includes(p),
        ))) ||
    !Array.isArray(data.matches) ||
    !Array.isArray(data.last) ||
    data.last.length > 90000 ||
    data.last.some(
      (id) => typeof id !== "string" || !/^[a-f0-9]{12}$/.test(id),
    ) ||
    !Number.isSafeInteger(data.checked) ||
    data.checked < 1 ||
    data.checked > 700 ||
    data.checked > data.scheduled ||
    !Number.isSafeInteger(data.scheduled) ||
    data.scheduled > 700 ||
    !Number.isSafeInteger(data.available) ||
    data.available < data.checked ||
    data.matches.length > data.checked ||
    data.matches.some(
      (m) =>
        typeof m.board !== "string" ||
        !Number.isSafeInteger(m.count) ||
        (m.uk !== undefined && (!Number.isSafeInteger(m.uk) || m.uk < 0 || m.uk > m.count)) ||
        m.count < (m.uk ? 1 : 3) ||
        typeof m.sample !== "string",
    )
  )
    throw Error("Invalid discovery report");
  // Keep three weeks of shortlists across four daily slots. Never include
  // skipped boards or the large rotation history in these review files.
  const created = Date.now();
  const slot = Math.floor(created / (6 * 3600000)) % 84;
  const archive = Buffer.from(
    JSON.stringify({ created, matches: data.matches }),
  );
  if (archive.length > 320000) throw Error("Oversized discovery report");
  await storage("POST", "reviews/" + slot + ".json", archive, true);
  await storage(
    "POST",
    "discovery.json",
    Buffer.from(JSON.stringify({ ...data, created: Date.now() })),
    true,
  );
}
// Evidence from the scheduled board sweep, one private file for each hiring system. The next run
// resumes from it and the operator reviews it. It never reaches the catalogue from here.
export const sweepLanes = ["greenhouse", "ashby", "lever", "teamtailor", "recruitee", "workable", "personio", "smartrecruiters"];
const sweepKey = (lane: string) => {
  if (!sweepLanes.includes(lane)) throw Error("Unknown sweep lane");
  return "sweep/" + lane + ".gz";
};
export const sweepState = async (lane: string) => storage("GET", sweepKey(lane));
export function validateSweepState(lane: string, data: Buffer) {
  const key = sweepKey(lane);
  if (!data.length || data.length > 3000000) throw Error("Invalid sweep size");
  const state = JSON.parse(gunzipSync(data, { maxOutputLength: 32000000 }).toString()) as { reads?: { board?: unknown }[]; seen?: object };
  if (!Array.isArray(state.reads) || !state.seen || typeof state.seen !== "object" ||
      state.reads.some((r) => typeof r?.board !== "string" || !r.board.startsWith(lane + ":")) ||
      Object.keys(state.seen).some((board) => !board.startsWith(lane + ":")))
    throw Error("Invalid sweep state");
  return key;
}
export async function saveSweepState(lane: string, data: Buffer) {
  await storage("POST", validateSweepState(lane, data), data, true);
}
export async function readPart(m: Manifest, i: number) {
  const b = await storage("GET", path(m.version, i));
  if (!b || digest(b) !== m.parts[i]) throw Error("Broken shard");
  return b;
}
export function unpack(b: Buffer): WorldFeed[] {
  if (!b.length || b.length > 3000000) throw Error("Invalid shard size");
  const feeds = JSON.parse(
    gunzipSync(b, { maxOutputLength: 24000000 }).toString(),
  );
  if (!Array.isArray(feeds)) throw Error("Invalid feeds");
  return feeds;
}
export function pack(feeds: WorldFeed[]) {
  const parts = Array.from({ length: partitions }, () => [] as WorldFeed[]);
  for (const f of feeds)
    parts[parseInt(digest(f.id).slice(0, 2), 16) % partitions].push(f);
  return parts.map((group) => gzipSync(JSON.stringify(group), { level: 3 }));
}
export function validateSnapshot(
  boards: WorldBoard[],
  feeds: WorldFeed[],
  previous: Manifest | null,
  now: number,
) {
  const sources = new Map(boards.map((b) => [b.id, b]));
  const seen = new Set<string>();
  let successful = 0;
  for (const f of feeds) {
    const b = sources.get(f.id);
    if (
      !b ||
      b.slug !== f.slug ||
      b.provider !== f.provider ||
      b.company !== f.company ||
      !Number.isFinite(f.at) ||
      f.at > now + 60000 ||
      seen.has(f.id)
    )
      throw Error("Registry changed or repeated feed");
    seen.add(f.id);
    if (now - f.at < 2 * 3600000) successful++;
  }
  const { stats } = summarise(feeds, now);
  if (
    !boards.length ||
    successful < boards.length * 0.95 ||
    !stats.candidates ||
    (previous && stats.candidates < previous.stats.candidates * 0.8)
  )
    throw Error("Incomplete snapshot");
  return { ...stats, enabled: boards.length, successful };
}
export async function stage(version: string, i: number, data: Buffer) {
  unpack(data);
  await storage("POST", path(version, i), data);
  return digest(data);
}
// Read back every immutable object before the single pointer switch.
export async function commitIndex(
  version: string,
  parts: string[],
  base: string | null,
) {
  if (
    parts.length !== partitions ||
    parts.some((k) => !/^[a-f0-9]{64}$/.test(k))
  )
    throw Error("Missing shards");
  const before = await latest();
  if ((before?.version ?? null) !== base) throw Error("Stale run");
  const feeds: WorldFeed[] = [];
  let bytes = 0;
  for (let i = 0; i < partitions; i++) {
    const b = await storage("GET", path(version, i));
    if (!b || digest(b) !== parts[i]) throw Error("Unverified shard");
    bytes += b.length;
    feeds.push(...unpack(b));
  }
  if (bytes > 12000000) throw Error("Storage budget");
  const created = Date.now();
  const stats = validateSnapshot(await registry(), feeds, before, created);
  const history = before ? [before.version, ...(before.previous ?? [])] : [];
  const manifest: Manifest = {
    version,
    created,
    parts,
    previous: history.slice(0, 3),
    stats: { ...stats, bytes },
  };
  if ((await latest())?.version !== before?.version)
    throw Error("Concurrent publish");
  await storage(
    "POST",
    "current.json",
    Buffer.from(JSON.stringify(manifest)),
    true,
  );
  // Only expire generated index files, keeping three prior versions. Never
  // remove the last good version or touch a production application record.
  const expired = history[3];
  if (
    expired &&
    /^(?:bootstrap-\d+|\d+-\d+)$/.test(expired) &&
    expired !== version &&
    !history.slice(0, 3).includes(expired)
  ) {
    const prefixes = Array.from({ length: partitions }, (_, i) =>
      path(expired, i),
    );
    await storage(
      "DELETE",
      "",
      Buffer.from(JSON.stringify({ prefixes })),
    ).catch(() => console.warn("Index cache expiry failed"));
  }
  return manifest;
}
