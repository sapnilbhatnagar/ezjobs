import { verificationTarget, checkFixtures } from "./backend/verificationTarget.ts";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import puppeteer from "puppeteer";
const origin = verificationTarget(process.env.PREVIEW_URL ?? "http://localhost:5174", true),
  out = "test-results/production/resilience";
await fs.mkdir(out, { recursive: true });
const fixture = JSON.parse(
    await fs.readFile("test-results/production/accounts.json", "utf8"),
  ),
  account = fixture.accounts[0];
checkFixtures(fixture);
const browser = await puppeteer.launch({ headless: true }),
  page = await browser.newPage(),
  checks = [];
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
async function rpc(name, args) {
  const response = await fetch(fixture.url + "/rest/v1/rpc/" + name, {
    method: "POST", redirect: "error",
    headers: {
      apikey: fixture.pub,
      Authorization: "Bearer " + account.token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(args),
  });
  assert.equal(response.status, 200);
  return response.json();
}
async function openRole(id) {
  await page.goto(origin + "/tracker?role=" + id, {
    waitUntil: "networkidle2",
  });
  await page.waitForSelector(".application-plan textarea", { timeout: 20000 });
  await pause(800);
}
async function edit(text) {
  await page.$eval(".application-plan textarea", (el) => {
    el.focus();
    el.select();
  });
  await page.keyboard.press("Backspace");
  await page.type(".application-plan textarea", text);
}
try {
  await page.setViewport({ width: 1440, height: 1000 });
  await page.goto(origin + "/login", { waitUntil: "networkidle2" });
  assert.equal(new URL(page.url()).origin, origin);
  await page.type('input[aria-label="Email address"]', account.email);
  await page.type('input[aria-label="Password"]', account.password);
  await page.click('button[type="submit"]');
  await page.waitForSelector(".map-canvas", { timeout: 20000 });
  const initial = await rpc("ezjobs_workspace", {}),
    item = initial.items.find((i) => i.application);
  assert.ok(item);
  const id = item.job.id;
  await openRole(id);
  const remote = "Other device " + Date.now();
  await rpc("ezjobs_update_application", {
    p_job_id: id,
    p_expected_version: item.application.version,
    p_patch: { notes: remote },
    p_request_id: crypto.randomUUID(),
  });
  const draft = "Local draft " + Date.now();
  const conflicted = page.waitForResponse(
    (r) => r.url().endsWith("/ezjobs_update_application") && r.status() === 409,
  );
  await edit(draft);
  await conflicted;
  await page.waitForSelector(".application-plan .account-notice", {
    timeout: 10000,
  });
  assert.equal(
    await page.$eval(".application-plan textarea", (e) => e.value),
    draft,
  );
  checks.push("A stale edit returns 409 and keeps its local draft visible");
  await page.screenshot({ path: out + "/conflict.png" });
  await page.click('button[aria-label="Close job details"]');
  await pause(700);
  let snapshot = await rpc("ezjobs_workspace", {});
  assert.equal(
    snapshot.items.find((i) => i.job.id === id).application.notes,
    remote,
  );
  checks.push(
    "Closing a conflicted draft preserves the other device’s saved work",
  );
  await openRole(id);
  await page.$$eval(".application-plan button", (els) =>
    els.find((e) => e.textContent === "Use account version")?.click(),
  );
  await pause(900);
  assert.equal(
    await page.$eval(".application-plan textarea", (e) => e.value),
    remote,
  );
  checks.push("Conflict resolution loads the current account version");
  await page.setOfflineMode(true);
  const offline = "Offline retry " + Date.now();
  await edit(offline);
  await pause(1200);
  assert.ok(
    await page.evaluate(() =>
      document.body.textContent.includes("not synced yet"),
    ),
  );
  await page.screenshot({ path: out + "/offline.png" });
  checks.push("An offline write remains visibly pending");
  await page.setOfflineMode(false);
  await page.$$eval("button", (els) =>
    els.find((e) => e.textContent.trim() === "Retry sync")?.click(),
  );
  await pause(2200);
  snapshot = await rpc("ezjobs_workspace", {});
  assert.equal(
    snapshot.items.find((i) => i.job.id === id).application.notes,
    offline,
  );
  checks.push("Retry sync persists the queued edit after connectivity returns");
  await fs.writeFile(
    out + "/verification.json",
    JSON.stringify({ checks }, null, 2),
  );
  console.log(JSON.stringify({ checks: checks.length, passed: true }));
} finally {
  await browser.close();
}
