import { verificationTarget, testBackend } from "./backend/verificationTarget.ts";
// Real app interactions and, optionally, real ingestion. No email is sent; the disposable
// confirmed account is created with the existing admin test workflow and always removed.
// PREVIEW_URL=https://www.ezjobs.company ANALYTICS_LIVE=1 npm run test:analytics
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { randomBytes, randomUUID } from "node:crypto";
import { gunzipSync } from "node:zlib";
import puppeteer from "puppeteer";

const origin = process.env.PREVIEW_URL ?? "http://localhost:5175";
const live = process.env.ANALYTICS_LIVE === "1";
const out = process.env.ANALYTICS_REPORT_DIR ?? "test-results/analytics";
await fs.mkdir(out, { recursive: true });
const events = [], requests = [], ingestion = [], checks = [], errors = [];
const check = (message) => { checks.push(message); console.log(message); };
let account;
const browser = await puppeteer.launch({ headless: true });
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function until(predicate, label, timeout = 25000) {
  const start = Date.now();
  while (!predicate()) { if (Date.now() - start > timeout) throw Error("Timed out: " + label); await pause(100); }
}
async function setup(page, group) {
  await page.setViewport({ width: 1440, height: 1000 });
  await page.setUserAgent((await browser.userAgent()).replace("HeadlessChrome", "Chrome"));
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  page.on("pageerror", (e) => errors.push(e.message));
  await page.exposeFunction("__ezAnalyticsBody", (url, bytes) => {
    const body = Buffer.from(bytes);
    const decoded = body[0] === 31 && body[1] === 139 ? gunzipSync(body).toString() : body.toString();
    let data;
    try { data = JSON.parse(decoded); }
    catch { data = JSON.parse(Buffer.from(new URLSearchParams(decoded).get("data"), "base64").toString()); }
    for (const event of Array.isArray(data) ? data : Array.isArray(data.batch) ? data.batch : [data]) events.push({ ...event, group });
  });
  await page.evaluateOnNewDocument(() => {
    Object.defineProperty(navigator, "webdriver", { get: () => false });
    const record = async (url, body) => {
      if (!/^https:\/\/(?:eu|us)\.i\.posthog\.com\//.test(String(url)) || !body) return;
      await window.__ezAnalyticsBody(String(url), [...new Uint8Array(await new Response(body).arrayBuffer())]);
    };
    const originalFetch = window.fetch;
    window.fetch = (...args) => { void record(String(args[0]), args[1]?.body); return originalFetch(...args); };
    const beacon = navigator.sendBeacon.bind(navigator);
    navigator.sendBeacon = (url, body) => { void record(url, body); return beacon(url, body); };
    const open = XMLHttpRequest.prototype.open, send = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.open = function (...args) { this.__ezAnalyticsUrl = args[1]; return open.apply(this, args); };
    XMLHttpRequest.prototype.send = function (body) { void record(this.__ezAnalyticsUrl, body); return send.call(this, body); };
  });
  await page.setRequestInterception(true);
  page.on("request", async (request) => {
    if (request.url().includes("/api/map-config")) return request.respond({ status: 200, contentType: "application/json", body: '{"engine":"maplibre"}' });
    if (/https:\/\/(?:eu|us)(?:-assets)?\.i\.posthog\.com/.test(request.url())) {
      requests.push({ group, path: new URL(request.url()).pathname, method: request.method() });
      if (!live) return request.respond({ status: 200, contentType: "application/json", headers: { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Credentials": "true" }, body: '{"status":1}' });
    }
    await request.continue();
  });
  page.on("response", (response) => {
    if (/https:\/\/(?:eu|us)\.i\.posthog\.com\/e\//.test(response.url())) ingestion.push({ group, status: response.status() });
  });
}
async function api(path, key, method = "POST", body) {
  const response = await fetch(process.env.SUPABASE_URL + path, {
    method, redirect: "error", headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }), signal: AbortSignal.timeout(20000),
  });
  assert.ok(response.ok, `${path.split("?")[0]} returned ${response.status}`);
  return response.json();
}
try {
  const acceptedContext = await browser.createBrowserContext();
  const page = await acceptedContext.newPage(); await setup(page, "accepted");
  await page.goto(origin + "/?utm_source=analytics_test&utm_medium=test&utm_campaign=consent_verification", { waitUntil: "networkidle2" });
  await page.click(".welcome-views button");
  await page.waitForSelector(".cookie-banner"); await pause(1500);
  await page.screenshot({ path: out + "/cookie-desktop.png" });
  assert.equal(requests.length, 0); check("No PostHog requests before consent");
  assert.equal(await page.evaluate(() => Object.keys(localStorage).some((k) => k.startsWith("ph_"))), false);
  await page.click(".cookie-accept");
  await until(() => events.some((e) => e.event === "page_view"), "accepted homepage page_view");
  const first = events.find((e) => e.event === "page_view");
  assert.equal(first.properties.utm_source, "analytics_test"); assert.equal(first.properties.utm_medium, "test"); assert.equal(first.properties.utm_campaign, "consent_verification");
  assert.equal(first.properties.page, "/"); check("Accepted homepage page_view includes UTM source, medium and campaign");
  const anonymous = first.properties.distinct_id;
  await page.click('a[href="/map"]');
  await page.waitForSelector('.atlas-list a[href="/map?focus=london"]');
  await page.click('.atlas-list a[href="/map?focus=london"]');
  await page.waitForSelector('.atlas-local[href="/map?city=london"]');
  await page.click('.atlas-local');
  await page.waitForSelector(".company-card:not(.locked-company) .company-card-main", { timeout: 30000 });
  await until(() => events.some((e) => e.event === "hub_viewed" && e.properties.hub === "london"), "hub_viewed");
  await page.click(".company-card:not(.locked-company) .company-card-main");
  await page.waitForSelector(".cp-role:not(.is-locked) .cp-save", { timeout: 30000 });
  const companyName = await page.$eval(".cp-name", (el) => el.textContent.trim()).catch(() => "");
  await page.click(".cp-role:not(.is-locked) .cp-save");
  await until(() => events.some((e) => e.event === "role_saved"), "role_saved");
  await page.click(".cp-role:not(.is-locked) .cp-role-title");
  await page.waitForSelector(".job-detail-dialog");
  await until(() => events.some((e) => e.event === "role_opened"), "role_opened");
  const companyEvent = events.find((e) => e.event === "company_opened");
  assert.ok(companyEvent?.properties.company); assert.equal(companyEvent.properties.hub, "london");
  const saved = events.find((e) => e.event === "role_saved");
  assert.ok(saved.properties.company); assert.ok(saved.properties.role_title); assert.equal(saved.properties.hub, "london");
  check("Opening the London hub and a real company, saving and opening a real role emit the exact events with catalogue properties");
  await page.click('button[aria-label="Close job details"]');
  if (await page.$(".cp-role.is-locked .cp-role-title")) {
    await page.click(".cp-role.is-locked .cp-role-title");
    await until(() => events.some((e) => e.event === "locked_role_clicked"), "locked_role_clicked");
    await page.click('button[aria-label="Close plans"]');
  }
  await page.goto(origin + "/map?view=jobs&q=private%40example.invalid", { waitUntil: "networkidle2" });
  await until(() => events.some((e) => e.event === "search_performed"), "private search is categorised");
  await page.goto(origin + "/pricing", { waitUntil: "networkidle2" });
  await page.waitForSelector(".plan-weekly .pricing-cta");
  await until(() => events.some((e) => e.event === "pass_viewed"), "visible pass_viewed");
  await page.click(".plan-weekly .pricing-cta");
  await until(() => events.some((e) => e.event === "pass_clicked"), "pass_clicked");
  // A guest CTA intentionally resumes checkout after login; clear that pending purchase so
  // this verification account never opens a real payment flow.
  await page.evaluate(() => localStorage.removeItem("ezjobs.pending-plan"));
  await page.goto(origin + "/login", { waitUntil: "networkidle2" });
  if (process.env.SUPABASE_SECRET_KEY && process.env.SUPABASE_PUBLISHABLE_KEY) {
    assert.equal(process.env.SUPABASE_URL, testBackend);
    assert.equal(new URL(page.url()).origin, verificationTarget(origin, true));
    const email = `ezjobs-analytics-test-${randomUUID()}@example.invalid`, password = randomBytes(24).toString("base64url");
    const created = await api("/auth/v1/admin/users", process.env.SUPABASE_SECRET_KEY, "POST", { email, password, email_confirm: true });
    account = { id: created.id, email, password };
    await page.waitForSelector('input[type="email"]'); await page.type('input[type="email"]', email); await page.type('input[type="password"]', password); await page.click('button[type="submit"]');
    await page.waitForSelector(".map-canvas", { timeout: 30000 });
    await until(() => events.some((e) => e.event === "$identify" && e.properties.distinct_id === account.id), "real login identify");
    const identify = events.find((e) => e.event === "$identify" && e.properties.distinct_id === account.id);
    assert.equal(identify.properties.$anon_distinct_id, anonymous); check("A real disposable confirmed account links earlier anonymous activity using only its user ID; no email is sent");
    const session = await page.evaluate(() => JSON.parse(localStorage.getItem("ezjobs.auth")));
    const consentResponse = await fetch(process.env.SUPABASE_URL + "/rest/v1/rpc/ezjobs_my_analytics_consent", { method: "POST", redirect: "error", headers: { apikey: process.env.SUPABASE_PUBLISHABLE_KEY, Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json" }, body: "{}" });
    assert.equal((await consentResponse.json()).accepted, true); check("Signed-in analytics consent is stored for verified billing events");
  }
  await page.goto(origin + "/privacy", { waitUntil: "networkidle2" });
  // Drain events captured while consent was still on before measuring withdrawal.
  await pause(4000);
  await page.click('.privacy-choice .cookie-button:not(.cookie-accept)');
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("ezjobs.analytics-consent.v1")).choice), "declined");
  const beforeOptOut = requests.filter((r) => r.group === "accepted").length;
  await page.goto(origin + "/map?city=london", { waitUntil: "networkidle2" }); await pause(3500);
  assert.equal(requests.filter((r) => r.group === "accepted").length, beforeOptOut); check("Withdrawing consent stops requests through navigation and reload");
  const rejectedContext = await browser.createBrowserContext(); const rejected = await rejectedContext.newPage(); await setup(rejected, "declined");
  await rejected.goto(origin + "/", { waitUntil: "networkidle2" });
  await rejected.keyboard.press("Escape");
  await rejected.click('.cookie-banner .cookie-button:not(.cookie-accept)');
  await rejected.goto(origin + "/map?city=london", { waitUntil: "networkidle2" });
  await rejected.waitForSelector(".company-card:not(.locked-company) .company-card-main", { timeout: 30000 }); await rejected.click(".company-card:not(.locked-company) .company-card-main");
  await rejected.waitForSelector(".cp-role:not(.is-locked) .cp-save", { timeout: 30000 }); await rejected.click(".cp-role:not(.is-locked) .cp-save"); await pause(3500);
  assert.equal(requests.filter((r) => r.group === "declined").length, 0); check("Declining consent sends zero analytics requests through map, company and save interactions");
  await rejected.setViewport({ width: 390, height: 844 }); await rejected.goto(origin + "/privacy", { waitUntil: "networkidle2" });
  assert.equal(await rejected.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
  await rejected.screenshot({ path: out + "/privacy-phone.png" });
  const guideContext = await browser.createBrowserContext(); const guide = await guideContext.newPage(); await setup(guide, "guide");
  await guide.goto(origin + "/guides", { waitUntil: "networkidle2" }); await guide.waitForSelector(".cookie-banner");
  assert.ok(await guide.$('.guide-footer a[href="/privacy"]'));
  await guide.setViewport({ width: 390, height: 844 }); await guide.screenshot({ path: out + "/cookie-phone.png" });
  assert.equal(requests.filter((r) => r.group === "guide").length, 0); await guide.click(".cookie-accept");
  await until(() => events.some((e) => e.group === "guide" && e.event === "page_view" && e.properties.page === "/guides"), "static guide consent and page_view");
  if (live) await until(() => ingestion.some((r) => r.group === "guide" && r.status === 200), "guide event ingestion acknowledgement");
  check("Static guides share consent, page views and a privacy footer link");
  const redacted = events.map(({ event, properties }) => ({ event, properties: Object.fromEntries(Object.entries(properties).filter(([key]) => key !== "token")) }));
  const payload = JSON.stringify(redacted);
  for (const privateValue of ["private@example.invalid", account?.email, account?.password].filter(Boolean)) assert.ok(!payload.includes(privateValue), "Personal data found in event payload");
  assert.ok(!payload.includes("$set") && !payload.includes("$referrer") && !payload.includes("$elements"));
  for (const e of events) { assert.equal(e.properties.$ip, "0.0.0.0"); assert.equal(e.properties.$geoip_disable, true); assert.ok(!String(e.properties.$current_url).includes("?")); }
  check("Every captured payload omits personal/contact/form/search data, strips URL queries, replaces IP and disables GeoIP");
  if (live) { assert.ok(ingestion.length > 0); assert.ok(ingestion.every((r) => r.status >= 200 && r.status < 300)); check("EU ingestion acknowledges browser events"); }
  assert.deepEqual(errors, []);
  await fs.writeFile(out + "/verification.json", JSON.stringify({ origin, live, at: new Date().toISOString(), checks, events: redacted, ingestion, errors, companyName }, null, 2));
  console.log(JSON.stringify({ origin, live, checks, events: [...new Set(events.map((e) => e.event))], errors }, null, 2));
} catch (error) {
  console.log(JSON.stringify({ checks, requests, captured: events.map((e) => e.event), errors }));
  throw error;
} finally {
  await browser.close();
  if (account) await api("/auth/v1/admin/users/" + account.id, process.env.SUPABASE_SECRET_KEY, "DELETE", { should_soft_delete: false });
}
