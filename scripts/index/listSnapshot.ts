// Build an expiring, public-only collection snapshot on the trusted runner.
// The packed index is read into memory. Only public HTML leaves the runner.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { gunzipSync } from "node:zlib";
import { hubs, lifetime, secondsLeft, snapshotPath } from "../../cloudflare/jobIndex/listSnapshot.ts";
import { render } from "../../cloudflare/jobIndex/render.ts";
import { origin } from "../../server/discovery.ts";
import { decode } from "../../shared/jobIndex/codec.ts";
import { JobIndex } from "../../shared/jobIndex/engine.ts";
import { INDEX, store } from "./store.ts";
import type { Send } from "./upload.ts";

const limit = 5_000;

export async function readSource(version: string, read: Send) {
  if (!/^[0-9a-f]{16}$/.test(version)) throw Error("Invalid index version");
  const parts: Uint8Array[] = [];
  for (let part = 0; part < 64; part++) {
    const data = await read("/build/index/" + version + "/" + part, { optional: true });
    if (!data) {
      if (!parts.length) throw Error("Missing index");
      return gunzipSync(Buffer.concat(parts), { maxOutputLength: 128 * 1024 * 1024 });
    }
    parts.push(data);
  }
  throw Error("Index exceeds snapshot read budget");
}

export async function readIndex(version: string, read: Send) {
  const ix = new JobIndex(await decode(await readSource(version, read)));
  if (ix.head.version !== version) throw Error("Index changed during read");
  return ix;
}

export function validate(path: string, html: string | null, at: number): asserts html is string {
  const schema = html?.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)?.[1];
  const page = schema && JSON.parse(schema)[0];
  if (!html || !html.includes('rel="canonical" href="' + origin + path + '"') || !html.includes("<h1>") ||
      !/href="\/(?:job|role)\//.test(html) || /content="noindex|data-role-preview|Apply on employer site/.test(html) ||
      page?.["@type"] !== "CollectionPage" || page.url !== origin + path || Date.parse(page.dateModified) !== at * 1000)
    throw Error("Invalid public list " + path);
}

const fileHeaders = (at: number, version: string) => `/*
  X-EzJobs-Snapshot: ${at}
  X-EzJobs-Version: ${version}
  X-Content-Type-Options: nosniff
  Strict-Transport-Security: max-age=63072000
  Cache-Control: public, max-age=0, must-revalidate
`;

export function writeLists(ix: JobIndex, out: string) {
  const { version, at } = ix.head;
  if (!secondsLeft(at) || !/^[0-9a-f]{16}$/.test(version)) throw Error("A fresh index is required");
  const ranked = [...ix.pages].filter(([path]) => snapshotPath(path)).sort((a, b) =>
    Number(hubs.has(b[0])) - Number(hubs.has(a[0])) || b[1][0] - a[1][0]);
  if (!ranked.length) throw Error("No eligible pages");
  const paths = ["/jobs", ...ranked.map(([path]) => path).filter(path => path !== "/jobs")].slice(0, limit);
  // A new directory per run keeps previously eligible pages out of the next upload.
  mkdirSync(out);
  let bytes = 0;
  for (const path of paths) {
    const html = render(ix, path);
    validate(path, html, at);
    const name = join(out, path + ".html");
    mkdirSync(dirname(name), { recursive: true });
    writeFileSync(name, html);
    bytes += Buffer.byteLength(html);
  }
  writeFileSync(join(out, "_headers"), fileHeaders(at, version));
  return { version, at, pages: paths.length, bytes };
}

// Use the normal deployment config unchanged for releases without a snapshot.
// Generate the opt-in config outside the asset root, never inside the upload.
export function prepare(out: string, version: string) {
  const dir = resolve(out);
  const files = readdirSync(dir, { recursive: true, withFileTypes: true });
  const headers = readFileSync(join(dir, "_headers"), "utf8");
  const at = Number(/^  X-EzJobs-Snapshot: (\d+)$/m.exec(headers)?.[1]);
  if (!secondsLeft(at) || !/^[a-f0-9]{16}$/.test(version) || headers !== fileHeaders(at, version))
    throw Error("Snapshot does not match the current index");
  let pages = 0;
  for (const file of files) {
    if (file.isDirectory()) continue;
    const name = join(file.parentPath, file.name), path = name.slice(dir.length, -5);
    if (!file.isFile()) throw Error("Unexpected file type");
    if (name === join(dir, "_headers")) continue;
    if (!name.endsWith(".html") || !snapshotPath(path) || ++pages > limit) throw Error("Unexpected list path");
    validate(path, readFileSync(name, "utf8"), at);
  }
  if (!pages) throw Error("Missing public lists");
  const root = resolve("cloudflare/jobIndex");
  const config = JSON.parse(readFileSync(join(root, "wrangler.jsonc"), "utf8").replace(/^\s*\/\/.*$/gm, ""));
  config.main = resolve(root, config.main);
  config.vars = { ...config.vars, LIST_BUILT_AT: String(at) };
  config.assets = { directory: dir, binding: "LISTS", run_worker_first: true, html_handling: "none" };
  const target = dir + ".wrangler.json";
  writeFileSync(target, JSON.stringify(config, null, 2));
  return { version, pages, target, expires: new Date((at + lifetime) * 1000).toISOString() };
}

if (import.meta.main) {
  const [, , task, dir] = process.argv;
  if (!dir || !["build", "prepare"].includes(task)) throw Error("Expected build or prepare and a snapshot directory");
  const status = await fetch(INDEX + "/status", { redirect: "error", signal: AbortSignal.timeout(10000) });
  if (!status.ok) throw Error("Cannot read current index version");
  const { version } = await status.json();
  console.log(task === "build" ? writeLists(await readIndex(version, store), dir) : prepare(dir, version));
}
