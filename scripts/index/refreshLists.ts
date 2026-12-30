// Scheduled by the existing public-repository workflow. Its OIDC identity can
// publish HTML but has no permission to deploy a Worker or change a route.
import { gzipSync } from "node:zlib";
import { appendFileSync } from "node:fs";
import { bucket, collection, directory, maxBytes, parts, type Release } from "../../cloudflare/jobIndex/listPacks.ts";
import { secondsLeft } from "../../cloudflare/jobIndex/listSnapshot.ts";
import { addresses, render } from "../../cloudflare/jobIndex/render.ts";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { decode } from "../../shared/jobIndex/codec.ts";
import { JobIndex } from "../../shared/jobIndex/engine.ts";
import { readSource, validate } from "./listSnapshot.ts";
import { origin } from "../../server/discovery.ts";
import { INDEX, store } from "./store.ts";
import type { Send } from "./upload.ts";

type Graph = Map<string, string[]>;
type Jobs = Pick<ReturnType<typeof addresses>, "whole" | "previews" | "widePreviews"> & { catalogue: string[] };
function inspectLinks(graph: Graph, path: string, html: string) {
  if (html.match(/rel="canonical"/g)?.length !== 1) throw Error("Ambiguous canonical " + path);
  graph.set(path, [...new Set([...html.matchAll(/<a [^>]*href="(\/jobs?[\w/-]*)"[^>]*>/g)]
    .filter(([tag]) => !tag.includes("nofollow"))
    .map(([, url]) => url.replace(/\/page\/\d+$/, ""))
    .filter(url => collection(url) || url.startsWith("/jobs/companies") || url.startsWith("/job/")))]);
}

export function auditLinks(graph: Graph, jobs?: Jobs) {
  const depths = new Map([["/jobs", 0]]), broken = new Set<string>();
  const jobDepths = new Map<string, number>();
  // A short catalogue advert can have a valid visitor page without qualifying for the sitemap.
  const available = jobs && new Set([...jobs.catalogue.map(id => "/job/" + id), ...jobs.widePreviews.map(([path]) => path)]);
  for (const [path, links] of graph) for (const link of links)
    if (link.startsWith("/job/") ? available && !available.has(link) : !graph.has(link)) broken.add(path + " to " + link);
  for (const [path, depth] of depths) for (const link of graph.get(path) ?? []) {
    if (link.startsWith("/job/")) {
      if (!jobDepths.has(link)) jobDepths.set(link, depth + 1);
    } else if (graph.has(link) && !depths.has(link)) depths.set(link, depth + 1);
  }
  // A job missing from these first pages may still be linked by pagination, salary or other job pages.
  const coverage = (rows: Jobs["whole"]) => ({
    listed: rows.length,
    linked: rows.filter(([path]) => jobDepths.has(path)).length,
    withinFourClicks: rows.filter(([path]) => (jobDepths.get(path) ?? Infinity) <= 4).length,
  });
  const missing = [...graph.keys()].filter(path => !depths.has(path));
  const missingRoles = [...graph.keys()].filter(path => /^\/jobs\/[^/]+\/role\/[^/]+$/.test(path) &&
    !graph.get(path.split("/role/")[0])?.includes(path));
  return { pages: graph.size, maxDepth: Math.max(...depths.values()), unreachable: missing.length,
    broken: broken.size, missingParentLinks: missingRoles.length, examples: [missing.slice(0, 100), [...broken].slice(0, 5), missingRoles.slice(0, 5)],
    firstPageJobs: jobs && { freeCatalogue: coverage(jobs.whole), cataloguePreviews: coverage(jobs.previews), widerPreviews: coverage(jobs.widePreviews) } };
}

export function packLists(ix: JobIndex, lane = 0, lanes = 1, audit = false) {
  const graph: Graph = new Map();
  let jobs: Jobs | undefined;
  if (audit && !lane) {
    const { whole, previews, widePreviews } = addresses(ix);
    jobs = { whole, previews, widePreviews, catalogue: ix.head.catalogue };
    const root = "/jobs/companies", html = render(ix, root);
    if (html) {
      inspectLinks(graph, root, html);
      for (const path of graph.get(root)!) if (path.startsWith(root + "/")) inspectLinks(graph, path, render(ix, path)!);
    }
  }
  const { at, version } = ix.head;
  if (!secondsLeft(at)) throw Error("Expired index");
  const files = Array.from({ length: parts }, () => new Map<string, Buffer>());
  const paths = new Set(["/jobs", ...ix.pages.keys()]);
  let pages = 0;
  for (const path of paths) {
    if (!collection(path)) throw Error("Unexpected index path");
    if (bucket(path) % lanes !== lane) continue;
    const html = render(ix, path);
    validate(path, html, at);
    if (audit) inspectLinks(graph, path, html);
    files[bucket(path)].set(path, gzipSync(html, { level: 4 }));
    if (++pages % 5000 === 0) console.log("Validated", pages, "public lists");
  }
  let bytes = 0;
  const data = files.map((rows, part) => {
    const header = JSON.stringify([...rows].map(([path, body]) => [path, body.length])) + "\n";
    const file = Buffer.concat([Buffer.from(header), ...rows.values()]);
    directory(file, part);
    bytes += file.length;
    return file;
  });
  if (bytes > maxBytes) throw Error("List storage budget exceeded");
  return { release: { version, at, bytes, pages }, data, graph, jobs };
}

// Leave the main event loop free for network timeouts and socket cleanup.
// Each renderer owns whole files. No concurrent writes to the release store.
export async function renderSource(source: Uint8Array, version: string, lanes = 4) {
  const jobs = Array.from({ length: lanes }, (_, lane) => new Worker(new URL(import.meta.url), {
    workerData: { source, version, lane, lanes, audit: process.env.GITHUB_EVENT_NAME === "workflow_dispatch" }, env: {},
  }));
  try {
    const result = await Promise.all(jobs.map(job => new Promise<ReturnType<typeof packLists>>((resolve, reject) => {
      job.once("error", reject);
      job.once("exit", code => reject(Error("Renderer stopped before completion " + code)));
      job.once("message", resolve);
    })));
    if (result[0].graph.size) console.log("Collection audit", JSON.stringify(auditLinks(new Map(result.flatMap(r => [...r.graph])), result[0].jobs)));
    const data = Array.from({ length: parts }, (_, i) => result[i % lanes].data[i]);
    const bytes = data.reduce((sum, file) => sum + file.length, 0);
    const pages = result.reduce((sum, lane) => sum + lane.release.pages, 0);
    if (bytes > maxBytes) throw Error("List storage budget exceeded");
    return { release: { ...result[0].release, bytes, pages }, data };
  } finally {
    await Promise.all(jobs.map(job => job.terminate()));
  }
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

export async function status(send = fetch) {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await send(INDEX + "/status", { redirect: "error", signal: AbortSignal.timeout(15000) });
      if (!res.ok) throw Error("Index status " + res.status);
      return await res.json() as { version: string; at: string; pages: number };
    } catch (error) {
      if (attempt === 3) throw error;
      await new Promise(done => setTimeout(done, 500 * 2 ** attempt));
    }
  }
}

// Check the public site separately from the authenticated storage receipt.
// A nearby edge may still hold a different, valid version during a rollout.
export async function checkPublicLists(send = fetch) {
  const paths = ["/jobs/remote", "/jobs/japan/tokyo", "/jobs/role/compliance"];
  for (const path of paths) {
    const res = await send(origin + path, { redirect: "error", signal: AbortSignal.timeout(15000),
      headers: { "user-agent": "EzJobs-SEO-Check/1.0" } });
    if (res.status !== 200 || /noindex|none/i.test(res.headers.get("x-robots-tag") ?? ""))
      throw Error("Public list unavailable " + path + " HTTP " + res.status);
    const html = await res.text(), stamp = res.headers.get("x-ezjobs-snapshot");
    if (stamp !== null) {
      if (!secondsLeft(Number(stamp))) throw Error("Expired public snapshot " + path);
      validate(path, html, Number(stamp));
    } else if (!html.includes('rel="canonical" href="' + origin + path + '"') || !html.includes("<h1>") ||
        /content="noindex/.test(html) || !/href="\/(?:job|role)\//.test(html)) throw Error("Invalid live page " + path);
  }
  console.log("Verified", paths.length, "public lists on www");
}

if (!isMainThread && workerData?.source) {
  const { source, version, lane, lanes } = workerData;
  const ix = new JobIndex(await decode(source));
  if (ix.head.version !== version) throw Error("Index changed during read");
  const result = packLists(ix, lane, lanes, workerData.audit);
  console.log("Validated", result.release.pages, "lists in lane", lane);
  parentPort!.postMessage(result);
} else if (import.meta.main) {
  const { version, pages } = await status();
  const active = await store("/build/lists/status");
  const last = JSON.parse(new TextDecoder().decode(active!)) as Release | null;
  if (last?.version === version && secondsLeft(last.at)) {
    console.log("Already current", last);
    // A manual check can repeat the audit on the identical snapshot without uploading a new release.
    if (process.env.GITHUB_EVENT_NAME === "workflow_dispatch") await renderSource(await readSource(version, store), version);
  } else {
    const next = await renderSource(await readSource(version, store), version);
    console.log("Ready to upload", next.release);
    if (next.release.pages < pages || (last && next.release.pages < last.pages * 0.75)) throw Error("Incomplete list coverage");
    await publishLists(next.release, next.data, store, async () => (await status()).version);
    const saved = JSON.parse(new TextDecoder().decode((await store("/build/lists/status"))!));
    if (saved?.version !== version || saved.pages !== next.release.pages) throw Error("Publish verification failed");
    console.log("Serving", saved);
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY,
      "Published " + saved.pages + " public lists from index " + version + " at " + new Date(saved.at * 1000).toISOString() + "\n");
  }
  await checkPublicLists();
}
