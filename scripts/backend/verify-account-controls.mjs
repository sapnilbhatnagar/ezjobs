import { checkFixtures, verificationTarget } from "./verificationTarget.ts";
// Actual Supabase integration, using disposable no-email accounts only.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { randomUUID } from "node:crypto";
const fixture = JSON.parse(
    await fs.readFile("test-results/production/accounts.json", "utf8"),
  ),
  origin = process.env.PREVIEW_URL && verificationTarget(process.env.PREVIEW_URL, true),
  checks = [];
checkFixtures(fixture);
async function rpc(name, args, account) {
  const response = await fetch(fixture.url + "/rest/v1/rpc/" + name, {
    method: "POST", redirect: "error",
    headers: {
      apikey: fixture.pub,
      "Content-Type": "application/json",
      ...(account ? { Authorization: "Bearer " + account.token } : {}),
    },
    body: JSON.stringify(args),
  });
  return { status: response.status, body: await response.json() };
}
async function accountRequest(account, body) {
  if (origin) {
    const response = await fetch(origin + "/api/account", {
      method: "DELETE", redirect: "error",
      headers: {
        Authorization: "Bearer " + account.token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
    return { status: response.status, body: await response.json() };
  }
  const { default: handler } =
      await import("../../.vercel/output/functions/api/account.func/api/account.js"),
    res = {
      statusCode: 200,
      body: "",
      setHeader() {},
      end(value) {
        this.body = value;
      },
    };
  await handler(
    {
      method: "DELETE", redirect: "error",
      headers: {
        authorization: "Bearer " + account.token,
        "content-type": "application/json",
      },
      body,
    },
    res,
  );
  return { status: res.statusCode, body: JSON.parse(res.body) };
}
// Earlier browser checks may deliberately revoke all sessions on sign-out.
// Obtain current sessions before verifying identity-sensitive account actions.
for (const account of fixture.accounts) {
  const response = await fetch(
    fixture.url + "/auth/v1/token?grant_type=password",
    {
      method: "POST", redirect: "error",
      headers: { apikey: fixture.pub, "Content-Type": "application/json" },
      body: JSON.stringify({
        email: account.email,
        password: account.password,
      }),
    },
  );
  if (!response.ok) throw Error("Disposable account sign-in failed");
  account.token = (await response.json()).access_token;
}
await fs.writeFile(
  "test-results/production/accounts.json",
  JSON.stringify(fixture),
  { mode: 0o600 },
);
const [a, b] = fixture.accounts;
assert.equal(
  (await rpc("ezjobs_export_page", { p_kind: "applications" })).status,
  401,
);
checks.push("Anonymous data export denied");
const own = await rpc("ezjobs_export_page", { p_kind: "applications" }, a),
  other = await rpc("ezjobs_export_page", { p_kind: "applications" }, b);
assert.equal(own.status, 200);
assert.ok(own.body.items.length > 0);
assert.equal(other.body.items.length, 0);
assert.ok(own.body.items[0].role.source_url.startsWith("https://"));
checks.push("Exports contain only the caller’s data and readable role context");
assert.equal(
  (
    await accountRequest(a, {
      password: "wrong-synthetic-password",
      confirmation: "DELETE",
    })
  ).status,
  403,
);
assert.equal((await rpc("ezjobs_workspace", {}, a)).status, 200);
checks.push("Incorrect password preserves the account");
assert.equal(
  (
    await accountRequest(a, {
      password: a.password,
      confirmation: "DELETE",
      user_id: b.id,
    })
  ).status,
  400,
);
checks.push("Supplying another account target is rejected");
if (process.argv.includes("--delete-second-fixture")) {
  assert.equal(
    (
      await rpc(
        "ezjobs_set_saved",
        {
          p_job_id: fixture.role,
          p_priority: "top",
          p_saved: true,
          p_request_id: randomUUID(),
        },
        b,
      )
    ).status,
    200,
  );
  assert.equal(
    (await accountRequest(b, { password: b.password, confirmation: "DELETE" }))
      .status,
    200,
  );
  const removed = await rpc(
    "ezjobs_export_page",
    { p_kind: "applications" },
    b,
  );
  assert.ok(removed.status === 401 || removed.body.items?.length === 0);
  const login = await fetch(
    fixture.url + "/auth/v1/token?grant_type=password",
    {
      method: "POST", redirect: "error",
      headers: { apikey: fixture.pub, "Content-Type": "application/json" },
      body: JSON.stringify({ email: b.email, password: b.password }),
    },
  );
  assert.equal(login.status, 400);
  const survivor = await rpc(
    "ezjobs_export_page",
    { p_kind: "applications" },
    a,
  );
  assert.ok(survivor.body.items.length > 0);
  assert.ok([401, 403, 404].includes((await rpc("ezjobs_job", { p_id: fixture.role })).status));
  checks.push(
    "Password-confirmed deletion removes its private rows and login while preserving another account and the shared role",
  );
}
await fs.writeFile(
  "test-results/production/account-controls-api.json",
  JSON.stringify(
    { mode: origin ? "deployed" : "packaged-native", checks },
    null,
    2,
  ),
);
console.log(JSON.stringify({ checks: checks.length, passed: true }));
