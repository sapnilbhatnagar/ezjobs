// A small, bounded smoke measurement. This is not a sustained-load/capacity test.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { randomUUID } from "node:crypto";
const origin = process.env.PREVIEW_URL ?? "https://ezjobs-woad.vercel.app",
  fixture = JSON.parse(
    await fs.readFile("test-results/production/accounts.json", "utf8"),
  ),
  account = fixture.accounts[0],
  results = {};
if (!/^ezjobs-test-.*@example\.invalid$/.test(account.email))
  throw Error("Expected a disposable account.");
async function measure(name, count, concurrency, request) {
  const samples = [];
  let next = 0;
  async function worker() {
    while (next < count) {
      const at = next++,
        start = performance.now();
      try {
        const response = await request(at),
          data = await response.json();
        if (response.ok && name === "private_reads")
          assert.ok(data.items.every((i) => i.job.id === fixture.role));
        samples.push({
          status: response.status,
          ms: Math.round(performance.now() - start),
          cache: response.headers.get("x-vercel-cache"),
          ...(response.ok
            ? {}
            : {
                code:
                  typeof data.code === "string" &&
                  /^[A-Z0-9]{3,12}$/.test(data.code)
                    ? data.code
                    : "upstream_error",
              }),
        });
      } catch (error) {
        samples.push({
          status: 0,
          ms: Math.round(performance.now() - start),
          code: error.name,
        });
      }
    }
  }
  await Promise.all(Array.from({ length: concurrency }, worker));
  const sorted = samples.map((s) => s.ms).sort((a, b) => a - b);
  results[name] = {
    requests: count,
    failures: samples.filter((s) => s.status !== 200).length,
    samples,
    concurrency,
    median_ms: sorted[Math.floor(count / 2)],
    sample_p95_ms: sorted[Math.ceil(count * 0.95) - 1],
    max_ms: sorted.at(-1),
    cache_hits: samples.filter((s) => s.cache === "HIT").length,
    stale_cache_responses: samples.filter((s) => s.cache === "STALE").length,
  };
}
const headers = {
    apikey: fixture.pub,
    Authorization: "Bearer " + account.token,
    "Content-Type": "application/json",
  },
  rpc = (name, args = {}) =>
    fetch(fixture.url + "/rest/v1/rpc/" + name, {
      method: "POST",
      headers,
      body: JSON.stringify(args),
      signal: AbortSignal.timeout(15000),
    });
await fetch(origin + "/api/catalogue?city=london&limit=40");
await measure("warm_public_reads", 20, 4, () =>
  fetch(origin + "/api/catalogue?city=london&limit=40"),
);
await measure("cold_viewport_reads", 12, 3, (i) =>
  fetch(
    origin +
      "/api/catalogue?city=london&query=engineer&limit=40&west=" +
      (-0.5 + ((Date.now() % 10000) + i) * 0.00000001) +
      "&south=51.28&east=0.3&north=51.7",
  ),
);
await measure("private_reads", 12, 3, () => rpc("ezjobs_workspace"));
const workspace = await (await rpc("ezjobs_workspace")).json();
let version = workspace.items.find((i) => i.job.id === fixture.role).application
  .version;
const writes = [];
for (let at = 0; at < 5; at++) {
  const start = performance.now(),
    response = await rpc("ezjobs_update_application", {
      p_job_id: fixture.role,
      p_expected_version: version,
      p_patch: { next_step: "Disposable performance check " + at },
      p_request_id: randomUUID(),
    }),
    data = await response.json();
  assert.equal(response.status, 200);
  version = data.version;
  writes.push(Math.round(performance.now() - start));
}
results.private_writes = {
  requests: 5,
  concurrency: 1,
  median_ms: [...writes].sort((a, b) => a - b)[2],
  max_ms: Math.max(...writes),
};
const report = {
  measured_at: new Date().toISOString(),
  capacity_proven: false,
  note: "Small synthetic HTTP sample on existing resources. Not a load/soak, p95 service guarantee or forecast for 100,000 users.",
  results,
};
await fs.writeFile(
  "test-results/production/cloud-smoke-measurement.json",
  JSON.stringify(report, null, 2),
);
console.log(JSON.stringify(report, null, 2));
if (Object.values(results).some((group) => group.failures))
  process.exitCode = 1;
