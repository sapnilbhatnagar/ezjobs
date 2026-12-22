// Sends one finished index to Cloudflare: changed record packs first, then the index file, then the
// switch. The Worker opens the new file before it replaces the old one.
import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
import type { Head } from "../../shared/jobIndex/codec.ts";

export type Send = (path: string, init?: { method?: string; body?: Uint8Array | string; optional?: boolean }) => Promise<Uint8Array | null>;
const PART = 1_800_000, BATCH = 4_000_000;
export type Hashes = Record<string, string>;
const hash = (data: Uint8Array) => createHash("sha256").update(data).digest("base64url").slice(0, 16);

export async function upload(result: { head: Head; file: Uint8Array; packs: Map<number, Uint8Array> }, before: Hashes, send: Send) {
  const hashes: Hashes = {}, changed: [number, Uint8Array][] = [];
  for (const [bucket, data] of result.packs) { hashes[bucket] = hash(data); if (before[bucket] !== hashes[bucket]) changed.push([bucket, data]); }
  let batch: Uint8Array[] = [], size = 0;
  const flush = async () => { if (size) await send("/build/packs", { method: "PUT", body: Buffer.concat(batch) }); batch = []; size = 0; };
  for (const [bucket, data] of changed) {
    const frame = Buffer.alloc(8);
    frame.writeUInt32LE(bucket, 0); frame.writeUInt32LE(data.length, 4);
    if (size + data.length + 8 > BATCH) await flush();
    batch.push(frame, data); size += data.length + 8;
  }
  await flush();
  const zipped = gzipSync(result.file, { level: 9 }), parts = Math.ceil(zipped.length / PART), { version, roles } = result.head;
  for (let i = 0; i < parts; i++) await send(`/build/index/${version}/${i}`, { method: "PUT", body: zipped.subarray(i * PART, (i + 1) * PART) });
  await send("/build/commit", { method: "POST", body: JSON.stringify({ version, parts, roles }) });
  return { hashes, packs: changed.length, bytes: zipped.length, parts };
}
