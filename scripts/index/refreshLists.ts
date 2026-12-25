// Scheduled by the existing public-repository workflow. Its OIDC identity can
// publish HTML but has no permission to deploy a Worker or change a route.
import { gzipSync } from "node:zlib";
import { appendFileSync } from "node:fs";
import { bucket, collection, directory, maxBytes, parts, type Release } from "../../cloudflare/jobIndex/listPacks.ts";
import { secondsLeft } from "../../cloudflare/jobIndex/listSnapshot.ts";
import { render } from "../../cloudflare/jobIndex/render.ts";
import type { JobIndex } from "../../shared/jobIndex/engine.ts";
import { readIndex, validate } from "./listSnapshot.ts";
import { INDEX, store } from "./store.ts";
import type { Send } from "./upload.ts";

export function packLists(ix: JobIndex) {
  const { at, version } = ix.head;
  if (!secondsLeft(at)) throw Error("Expired index");
  const files = Array.from({ length: parts }, () => new Map<string, Buffer>());
  const paths = new Set(["/jobs", ...ix.pages.keys()]);
  let pages = 0;
  for (const path of paths) {
    if (!collection(path)) continue;
    const html = render(ix, path);
    validate(path, html, at);
    files[bucket(path)].set(path, gzipSync(html, { level: 4 }));
    if (++pages % 5000 === 0) console.log("Validated", pages, "public lists");
  }
  if (pages !== paths.size) throw Error("Unexpected index paths");
  let bytes = 0;
  const data = files.map((rows, part) => {
    const header = JSON.stringify([...rows].map(([path, body]) => [path, body.length])) + "\n";
    const file = Buffer.concat([Buffer.from(header), ...rows.values()]);
    directory(file, part);
    bytes += file.length;
    return file;
  });
  if (bytes > maxBytes) throw Error("List storage budget exceeded");
  return { release: { version, at, bytes, pages }, data };
}

export async function publishLists(release: Release, data: Uint8Array[], send: Send, current: () => Promise<string>) {
  const { version, at } = release;
  if (parts !== data.length || !secondsLeft(at) || version !== await current()) throw Error("Index changed during render");
  const action = (path: string) => send("/build/lists/" + path, { method: "POST", body: JSON.stringify(release) });
  await action("start");
  for (let i = 0; i < parts; i += 4)
    await Promise.all(data.slice(i, i + 4).map((body, j) => send("/build/lists/" + version + "/" + (i + j), { method: "PUT", body })));
  if (!secondsLeft(at) || version !== await current()) throw Error("Index changed during upload");
  await action("commit");
}

export async function status() {
  const res = await fetch(INDEX + "/status", { redirect: "error", signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw Error("Index status " + res.status);
  return res.json() as Promise<{ version: string; at: string; pages: number }>;
}

if (import.meta.main) {
  const { version, pages } = await status();
  const active = await store("/build/lists/status");
  const last = JSON.parse(new TextDecoder().decode(active!)) as Release | null;
  if (last?.version === version && secondsLeft(last.at)) {
    console.log("Already current", last);
  } else {
    const next = packLists(await readIndex(version, store));
    if (next.release.pages < pages || (last && next.release.pages < last.pages * 0.75)) throw Error("Incomplete list coverage");
    await publishLists(next.release, next.data, store, async () => (await status()).version);
    const saved = JSON.parse(new TextDecoder().decode((await store("/build/lists/status"))!));
    if (saved?.version !== version || saved.pages !== next.release.pages) throw Error("Publish verification failed");
    console.log("Serving", saved);
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY,
      "Published " + saved.pages + " public lists from index " + version + " at " + new Date(saved.at * 1000).toISOString() + "\n");
  }
}
