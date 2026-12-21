// EzJobs design prototype, 3 November 2026. A static server for the review pages plus a read-only
// proxy to the live public catalogue (the same redacted free view anyone gets), so the prototype
// shows real roles without touching production code. Run from the repository root:
//   node design-prototypes/2026-11-03/server.mjs   then open http://127.0.0.1:4321
import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../..");
const roots = {
  "/vendor/": path.join(repo, "node_modules/maplibre-gl/dist"),
  "/fonts/": path.join(repo, "design-prototypes/shared/fonts"),
  "/media/": path.join(repo, "design-prototypes/shared/media"),
  "/brand/": path.join(repo, "public"),
};
const mime = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".woff2": "font/woff2",
  ".md": "text/plain; charset=utf-8",
};
const LIVE = "https://www.ezjobs.company";
// Only the public, cacheable endpoints the free product already serves.
const allowed = /^\/api\/(catalogue|logo)$/;

async function proxy(req, res, url) {
  const upstream = await fetch(LIVE + url.pathname + url.search, { signal: AbortSignal.timeout(12000) });
  const body = Buffer.from(await upstream.arrayBuffer());
  res.writeHead(upstream.status, {
    "Content-Type": upstream.headers.get("content-type") ?? "application/octet-stream",
    "Cache-Control": url.pathname === "/api/logo" ? "public, max-age=86400" : "no-store",
  });
  res.end(body);
}

http
  .createServer(async (req, res) => {
    try {
      const url = new URL(req.url, "http://localhost");
      if (allowed.test(url.pathname)) {
        if (req.method !== "GET") {
          res.writeHead(405);
          return res.end();
        }
        return await proxy(req, res, url);
      }
      if (url.pathname === "/data/logo-domains.json") {
        // The product's reviewed name-to-domain list, so logos match production.
        const source = await fs.readFile(path.join(repo, "src/data/logoDomains.ts"), "utf8");
        const pairs = Object.fromEntries([...source.matchAll(/^\s*"([^"]+)":\s*"([^"]+)",?$/gm)].map((m) => [m[1], m[2]]));
        res.writeHead(200, { "Content-Type": mime[".json"], "Cache-Control": "no-store" });
        return res.end(JSON.stringify(pairs));
      }
      let route = decodeURIComponent(url.pathname);
      let root = here;
      for (const [prefix, dir] of Object.entries(roots))
        if (route.startsWith(prefix)) {
          root = dir;
          route = route.slice(prefix.length - 1);
          break;
        }
      const file = path.resolve(root, "." + (route === "/" ? "/index.html" : route));
      if (!file.startsWith(root + path.sep) && file !== root) {
        res.writeHead(403);
        return res.end();
      }
      const data = await fs.readFile(file);
      res.writeHead(200, { "Content-Type": mime[path.extname(file)] ?? "application/octet-stream", "Cache-Control": "no-store" });
      res.end(data);
    } catch {
      res.writeHead(404, { "Content-Type": "text/plain" });
      res.end("Not found");
    }
  })
  .listen(4321, "127.0.0.1", () => console.log("EzJobs design prototype: http://127.0.0.1:4321"));
