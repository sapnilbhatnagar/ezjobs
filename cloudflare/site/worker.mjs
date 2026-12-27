// Static files are served first. The existing more specific job and MCP routes
// stay on ezjobs-index. Only the API needs the Node HTTP adapter.
import { createServer } from "node:http";
import { httpServerHandler } from "cloudflare:node";
import account from "../../api/account.ts";
import admin from "../../api/admin.ts";
import billing from "../../api/billing.ts";
import catalogue from "../../api/catalogue.ts";
import discovery from "../../api/discovery.ts";
import health from "../../api/health.ts";
import ingest, { runTask } from "../../api/ingest.ts";
import logo from "../../api/logo.ts";
import mapConfig from "../../api/map-config.ts";
import sources from "../../api/sources.ts";
import stripeWebhook from "../../api/stripe-webhook.ts";
import world from "../../api/world.ts";

const handlers = new Map(Object.entries({
  account, admin, billing, catalogue, discovery, health, ingest, logo,
  "map-config": mapConfig, sources, "stripe-webhook": stripeWebhook, world,
}));

createServer(async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const path = req.url.split("?")[0];
  const handler = path.startsWith("/api/") && handlers.get(path.slice(5));
  if (!handler) {
    res.writeHead(404);
    return res.end();
  }
  try {
    await handler(req, res);
  } catch {
    if (!res.headersSent) res.writeHead(500);
    res.end();
  }
}).listen(8080);
const api = httpServerHandler({ port: 8080 });

export default {
  fetch(request, env, ctx) {
    return new URL(request.url).pathname.startsWith("/api/")
      ? api.fetch(request, env, ctx)
      : env.ASSETS.fetch(request);
  },
  async scheduled(event) {
    if (event.cron === "20 7 * * *") await runTask("alerts");
    if (event.cron === "0 5 * * *") await runTask(null);
  },
};
