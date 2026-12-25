import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { randomUUID, randomBytes } from "node:crypto";
const url = process.env.SUPABASE_URL,
  pub = process.env.SUPABASE_PUBLISHABLE_KEY,
  secret = process.env.SUPABASE_SECRET_KEY;
if (url !== "https://jwazxgxywjnlldufrowx.supabase.co" || !pub || !secret)
  throw Error("Expected the dedicated EzJobs test destination.");
const checks = [];
async function request(path, key, body, token, method = "POST") {
  const response = await fetch(url + path, {
    method, redirect: "error",
    signal: AbortSignal.timeout(20000),
    headers: {
      apikey: key,
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const text = await response.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw Error(
      `Non-JSON service response at ${path.split("?")[0]} (${response.status})`,
    );
  }
  console.log(
    JSON.stringify({ step: path.split("?")[0], status: response.status }),
  );
  return { status: response.status, data };
}
const rpc = (name, args = {}, token) =>
  request("/rest/v1/rpc/" + name, pub, args, token);
const catalogue = await request("/rest/v1/rpc/ezjobs_search", secret, {
  p_options: { city: "london", limit: 2 },
});
assert.equal(catalogue.status, 200);
assert.equal(catalogue.data.items.length, 2);
assert.ok(catalogue.data.total > 0);
const role = catalogue.data.items[0].id;
checks.push("Live London catalogue and bounded pagination");
assert.equal((await rpc("ezjobs_workspace")).status, 401);
checks.push("Anonymous workspace denied");
const accounts = [];
try {
  for (let at = 0; at < 2; at++) {
    const email = `ezjobs-test-${randomUUID()}@example.invalid`,
      password = randomBytes(24).toString("base64url") + "Aa1!";
    const created = await request("/auth/v1/admin/users", secret, {
      email,
      password,
      email_confirm: true,
    });
    if (created.status !== 200)
      throw Error(
        `Test account setup failed (${created.status}, ${created.data.code ?? "unknown"})`,
      );
    accounts.push({ id: created.data.id, email, password });
    const login = await request("/auth/v1/token?grant_type=password", pub, {
      email,
      password,
    });
    assert.equal(login.status, 200);
    accounts[at].token = login.data.access_token;
  }
  checks.push("Two real authenticated sessions without sending email");
  const a = accounts[0].token,
    b = accounts[1].token,
    requestId = randomUUID();
  let saved = await rpc(
    "ezjobs_set_saved",
    {
      p_job_id: role,
      p_priority: "top",
      p_saved: true,
      p_request_id: requestId,
    },
    a,
  );
  assert.equal(saved.status, 200);
  assert.equal(saved.data.version, 1);
  saved = await rpc(
    "ezjobs_set_saved",
    {
      p_job_id: role,
      p_priority: "top",
      p_saved: true,
      p_request_id: requestId,
    },
    a,
  );
  assert.equal(saved.status, 200);
  const before = await rpc("ezjobs_workspace", {}, a);
  assert.equal(before.data.total, 1);
  assert.equal(before.data.items[0].application.stage, "Prioritised");
  checks.push("Idempotent Top pick creates one unapplied application");
  assert.equal((await rpc("ezjobs_workspace", {}, b)).data.total, 0);
  checks.push("Cross-account workspace isolation");
  const update = {
    p_job_id: role,
    p_expected_version: 1,
    p_patch: { notes: "Cloud integration test notes", stage: "Preparing" },
    p_request_id: randomUUID(),
  };
  const result = await rpc("ezjobs_update_application", update, a);
  assert.equal(result.status, 200);
  assert.equal(result.data.version, 2);
  const retry = await rpc("ezjobs_update_application", update, a);
  assert.equal(retry.status, 200);
  assert.equal(retry.data.version, 2);
  const conflict = await rpc(
    "ezjobs_update_application",
    { ...update, p_request_id: randomUUID(), p_patch: { notes: "stale" } },
    a,
  );
  assert.equal(conflict.status, 409);
  assert.equal(conflict.data.code, "PT409");
  checks.push("Durable notes, safe retries and stale-device conflict");
  const unsave = await rpc(
    "ezjobs_set_saved",
    {
      p_job_id: role,
      p_priority: "interested",
      p_saved: false,
      p_request_id: randomUUID(),
    },
    a,
  );
  assert.equal(unsave.status, 200);
  const after = await rpc("ezjobs_workspace", {}, a);
  assert.equal(
    after.data.items[0].application.notes,
    "Cloud integration test notes",
  );
  assert.equal(after.data.items[0].application.stage, "Preparing");
  checks.push("Unsave preserves account application work");
  const foreign = await rpc(
    "ezjobs_update_application",
    { ...update, p_request_id: randomUUID() },
    b,
  );
  assert.notEqual(foreign.status, 200);
  checks.push("Cross-account application mutation denied");
  await fs.mkdir("test-results/production", { recursive: true });
  await fs.writeFile(
    "test-results/production/accounts.json",
    JSON.stringify({ url, pub, role, accounts }),
    { mode: 0o600 },
  );
  await fs.writeFile(
    "test-results/production/cloud-verification.json",
    JSON.stringify({ checks, passed: checks.length }, null, 2),
  );
  console.log(JSON.stringify({ checks: checks.length, passed: true }));
} catch (error) {
  for (const account of accounts)
    await request(
      "/auth/v1/admin/users/" + account.id,
      secret,
      undefined,
      undefined,
      "DELETE",
    );
  throw error;
}
