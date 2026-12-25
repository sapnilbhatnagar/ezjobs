import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { expect, it, vi } from "vitest";
import { lifetime, snapshotPath } from "../../cloudflare/jobIndex/listSnapshot.ts";
import { render } from "../../cloudflare/jobIndex/render.ts";
import { build, type Feed } from "./build.ts";
import { prepare, readIndex, writeLists } from "./listSnapshot.ts";

it("only takes public directory collections", () => {
  for (const path of ["/jobs", "/jobs/remote/role/data-analyst", "/jobs/france/tech", "/jobs/canada/role/software-engineer"])
    expect(snapshotPath(path), path).toBe(true);
  for (const path of ["/job/x", "/role/x", "/jobs-sitemap.xml", "/jobs/remote/../tracker", "/jobs/remote/page/3",
    "/jobs/role/programmer.html", "/jobs/salaries", "/jobs/remote?access=full", "/jobs/statistics", "/api/admin", "/jobs/role/%2F", "/tracker"])
    expect(snapshotPath(path), path).toBe(false);
});

it("reassembles only the specified index, validates every file and requires fresh output each run", async () => {
  const root = mkdtempSync(join(tmpdir(), "list-test-")), dir = join(root, "html");
  const now = Date.now(), feeds = new Map<string, Feed>();
  for (let n = 0; n < 16; n++) feeds.set("lever:fixture" + n, { names: ["Fixture Holdings " + n], at: now, lights: Array.from({ length: 10 }, (_, m) =>
    ({ id: String(n * 10 + m), title: (m % 2 ? "Software Engineer " : "Data Analyst ") + m, label: "London, UK", country: "GB",
       url: "https://example.test/private/" + n + "/" + m, posted: Math.floor(now / 1000) - 1800, work: 1, text: "Test vacancy " + m, body: "body-" + n + "-" + m, flags: 0 })) });
  const built = build({ feeds, catalogue: [], cities: [], registered: new Set(), now });
  const packed = gzipSync(built.file), version = built.head.version;
  const read = vi.fn(async (path: string) => path.endsWith("/0") ? packed.subarray(0, 5) : path.endsWith("/1") ? packed.subarray(5) : null);
  try {
    await expect(readIndex("../private", read)).rejects.toThrow("Invalid index");
    expect(read).not.toHaveBeenCalled();
    await expect(readIndex("badbadbadbadbadb", read)).rejects.toThrow("Index changed");
    const ix = await readIndex(version, read);
    const { pages } = writeLists(ix, dir);
    expect(pages).toBeGreaterThan(0);
    const path = "/jobs/role/software-engineer";
    const file = readFileSync(join(dir, path + ".html"), "utf8");
    expect(file).toBe(render(ix, path));
    expect(file).not.toContain("example.test/private");
    const result = prepare(dir, version);
    expect(JSON.parse(readFileSync(result.target, "utf8")).assets).toEqual({ directory: dir, binding: "LISTS", run_worker_first: true, html_handling: "none" });
    expect(() => writeLists(ix, dir)).toThrow();
    expect(() => prepare(dir, "badbadbadbadbadb")).toThrow("current index");
    writeFileSync(join(dir, "private.json"), "{}");
    expect(() => prepare(dir, version)).toThrow("Unexpected list path");
    vi.spyOn(Date, "now").mockReturnValue(now + lifetime * 1000);
    expect(() => writeLists(ix, dir + "-stale")).toThrow("fresh index");
    expect(() => prepare(dir, version)).toThrow("current index");
  } finally {
    vi.restoreAllMocks();
    rmSync(root, { recursive: true, force: true });
  }
});
