import { redditScan } from "../server/redditAgent.ts";
import { marketingRun } from "../server/marketing.ts";
// Only the scheduled workflow on main may stage an index. Never issue database
// or storage credentials to a runner, client, preview or pull request.
import { createRemoteJWKSet, jwtVerify } from "jose";
import type { IncomingMessage, ServerResponse } from "node:http";
import { json, readObject } from "../server/http.ts";
import { serviceRpc } from "../server/serviceRpc.ts";
import {
  commitIndex,
  discovery,
  saveDiscovery,
  type Discovery,
  latest,
  partitions,
  readPart,
  registry,
  saveSweepState,
  stage,
  sweepLanes,
  sweepState,
} from "../server/worldStorage.ts";
const issuer = "https://token.actions.githubusercontent.com";
const keys = createRemoteJWKSet(new URL(issuer + "/.well-known/jwks"));
const repo = "sapnilbhatnagar/ezjobs";
async function authority(token: string) {
  const { payload: p } = await jwtVerify(token, keys, {
    issuer,
    audience: "https://www.ezjobs.company/api/world",
    algorithms: ["RS256"],
    maxTokenAge: "5m",
  });
  return workflowVersion(p);
}
export function workflowVersion(p: Record<string, unknown>) {
  if (
    p.repository_id !== "1423663525" ||
    p.repository !== repo ||
    p.ref !== "refs/heads/main" ||
    ![
      repo + "/.github/workflows/world-index.yml@refs/heads/main",
      repo + "/.github/workflows/job-index.yml@refs/heads/main",
    ].includes(String(p.workflow_ref)) ||
    p.sub !==
      "repo:sapnilbhatnagar@197299592/ezjobs@1423663525:ref:refs/heads/main" ||
    (p.event_name !== "schedule" && p.event_name !== "workflow_dispatch") ||
    !/^\d+$/.test(String(p.run_id)) ||
    !/^\d+$/.test(String(p.run_attempt))
  )
    throw Error("Unexpected workflow");
  return String(p.run_id) + "-" + String(p.run_attempt);
}
export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
) {
  if (new URL(req.url ?? "/", "https://www.ezjobs.company").searchParams.get("reddit")==="1")
    return redditScan(req,res);
  const match = req.headers.authorization?.match(/^Bearer ([\w.-]+)$/);
  if (!match || process.env.VERCEL_ENV !== "production")
    return json(res, 401, { error: "Not authorised" });
  const version = await authority(match[1]).catch(() => null);
  if (!version) return json(res, 401, { error: "Not authorised" });
  try {
    const query = new URL(req.url ?? "/", "https://www.ezjobs.company")
      .searchParams;
    if (query.get("marketing") === "1") {
      if (req.method !== "GET" && req.method !== "POST") return json(res, 405, {error:"Invalid method"});
      return json(res, 200, await marketingRun(req.method === "POST" ? await readObject(req,4000000) : undefined));
    }
    if (query.get("discovery") === "1") {
      if (req.method === "GET") {
        const report = await discovery();
        return json(res, 200, {
          boards: await registry(),
          previous: { last: report?.last ?? [] },
        });
      }
      if (req.method === "POST") {
        await saveDiscovery((await readObject(req, 1800000)) as Discovery);
        return json(res, 200, { ok: true });
      }
      return json(res, 405, { error: "Invalid method" });
    }
    // The public Directory snapshot, for the job index. Read only, and only what the database has
    // already prepared: an unavailable snapshot is an answer, never a reason for a heavier query.
    const rows = query.get("catalogue");
    if (rows !== null) {
      const version = query.get("version");
      if (req.method !== "GET" || !/^[0-4]$/.test(rows) || (version !== null && !/^[\dT:.+Z-]{20,40}$/.test(version)))
        return json(res, 400, { error: "Invalid request" });
      return json(res, 200, await serviceRpc("ezjobs_directory_snapshot", { p_version: version, p_part: Number(rows) }, 9000));
    }
    // Role texts for the pages the job index writes, by id and at most 200 at a time.
    if (query.get("texts") === "1") {
      if (req.method !== "POST") return json(res, 405, { error: "Invalid method" });
      const { ids } = await readObject(req, 40000);
      if (!Array.isArray(ids) || !ids.length || ids.length > 200 || ids.some((id) => typeof id !== "string" || !/^[a-z0-9-]{1,180}$/.test(id)))
        return json(res, 400, { error: "Invalid request" });
      return json(res, 200, { rows: await serviceRpc("ezjobs_role_texts", { p_ids: ids }, 6000) });
    }
    const lane = query.get("sweep");
    if (lane !== null) {
      if (!sweepLanes.includes(lane)) return json(res, 400, { error: "Invalid lane" });
      if (req.method === "GET")
        return json(res, 200, { data: (await sweepState(lane))?.toString("base64") ?? null });
      if (req.method !== "POST") return json(res, 405, { error: "Invalid method" });
      const { data } = await readObject(req, 4100000);
      if (typeof data !== "string") return json(res, 400, { error: "Invalid request" });
      await saveSweepState(lane, Buffer.from(data, "base64"));
      return json(res, 200, { ok: true });
    }
    const part = query.get("part");
    if (part !== null && (!/^\d$/.test(part) || Number(part) >= partitions))
      return json(res, 400, { error: "Invalid partition" });
    if (req.method === "GET") {
      const index = await latest();
      if (part === null)
        return json(res, 200, { boards: await registry(), index });
      if (!index) return json(res, 404, { error: "No snapshot" });
      return json(res, 200, {
        data: (await readPart(index, Number(part))).toString("base64"),
        version: index.version,
      });
    }
    if (req.method !== "POST")
      return json(res, 405, { error: "Invalid method" });
    const data = await readObject(req, part === null ? 2048 : 4100000);
    if (part !== null && typeof data.data === "string")
      return json(res, 200, {
        hash: await stage(
          version,
          Number(part),
          Buffer.from(data.data, "base64"),
        ),
      });
    if (
      part === null &&
      Array.isArray(data.parts) &&
      (typeof data.base === "string" || data.base === null)
    )
      return json(res, 200, await commitIndex(version, data.parts, data.base));
    return json(res, 400, { error: "Invalid request" });
  } catch (err) {
    console.warn(
      "World index operation failed",
      err instanceof Error ? err.message.slice(0, 90) : "error",
    );
    return json(res, 503, { error: "Index unavailable" });
  }
}
