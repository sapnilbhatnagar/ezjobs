import { mkdir, mkdtemp, readdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { expect, it } from "vitest";
// @ts-expect-error A build script without types.
import { keepAssets, toKeep } from "../scripts/keep-assets.mjs";

const today = "2026-12-24", site = "https://www.example.test";
async function build() {
  const dist = await mkdtemp(tmpdir() + "/keep-");
  await mkdir(dist + "/assets"); await writeFile(dist + "/assets/main-new.js", "new"); await writeFile(dist + "/assets/icons-same.js", "same");
  return dist;
}
const live = (list: unknown, more: Record<string, Response> = {}) => (async (url: string) => {
  const path = url.slice(site.length + 1).split("?")[0];
  if (path === "assets/kept.json") return list ? Response.json(list) : new Response("<html>", { headers: { "content-type": "text/html" } });
  return more[path] ?? new Response("old " + path, { headers: { "content-type": "text/javascript" } });
}) as unknown as typeof fetch;

it("keeps young files of earlier releases, newest first, and no strange names", () => {
  const kept = { "main-older.js": "2026-12-11", "main-gone.js": "2026-12-09", "icons-same.js": "2026-12-23", "../secret.js": today, "a.html": today, "x.css": "2026-12-23" };
  expect(toKeep({ own: ["main-old.js"], kept }, ["main-new.js", "icons-same.js"], today)).toEqual([["main-old.js", today], ["x.css", "2026-12-23"], ["main-older.js", "2026-12-11"]]);
});

it("brings them along, records every file, and leaves out one that has gone", async () => {
  const dist = await build(), page = new Response("<html>", { headers: { "content-type": "text/html" } });
  const result = await keepAssets({ dist, site, today, get: live({ own: ["icons-same.js"], kept: { "main-old.js": "2026-12-20", "lost.js": "2026-12-21" } }, { "assets/lost.js": page }) });
  expect(result).toMatchObject({ own: 2, kept: 1 });
  expect((await readdir(dist + "/assets")).sort()).toEqual(["icons-same.js", "kept.json", "main-new.js", "main-old.js"]);
  expect(await readFile(dist + "/assets/main-old.js", "utf8")).toBe("old assets/main-old.js");
  expect(JSON.parse(await readFile(dist + "/assets/kept.json", "utf8"))).toEqual({ own: ["icons-same.js", "main-new.js"], kept: { "main-old.js": "2026-12-20" } });
});

it("still releases without a list, without a connection and at its size limit", async () => {
  expect(await keepAssets({ dist: await build(), site, today, get: live(null) })).toMatchObject({ own: 2, kept: 0 });
  expect(await keepAssets({ dist: await build(), site, today, get: (async () => { throw Error("down"); }) as typeof fetch })).toMatchObject({ own: 2, kept: 0 });
  expect(await keepAssets({ dist: await build(), site, today, most: 20, get: live({ own: ["a.js", "b.js"] }) })).toMatchObject({ kept: 1 });
});

it("retains the last release after an interrupted manifest and script read without retrying throttled files", async () => {
  const calls = new Map<string, number>();
  const get = async (url: string, options: RequestInit) => {
    expect(options.redirect).toBe("error");
    const path = new URL(url).pathname, n = (calls.get(path) ?? 0) + 1;
    calls.set(path, n);
    if (path.endsWith("kept.json")) return n === 1 ? new Response("", {status: 502}) : Response.json({ own: ["old.js", "busy.js", "error.js"] });
    if (path.endsWith("busy.js")) return new Response("", {status: 429});
    if (path.endsWith("error.js")) return Response.json({error: true});
    if (n === 1) throw Error("timeout");
    return new Response("app", {headers: {"content-type": "application/javascript"}});
  };
  expect(await keepAssets({dist: await build(), site, today, get})).toMatchObject({kept: 1, bytes: 3});
  expect(calls.get("/assets/busy.js")).toBe(1);
  expect(calls.get("/assets/error.js")).toBe(1);
});
