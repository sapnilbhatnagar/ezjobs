// Run against a local production build. Intercept all API and external traffic.
import assert from "node:assert/strict";
import puppeteer from "puppeteer";

const origin = "http://127.0.0.1:5198";
const browser = await puppeteer.launch();
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(8000);
  const errors = [], actions = [];
  const now = new Date().toISOString();
  const role = {
    id: "fixture-1", title: "Fixture role", locked: true, team: "Engineering",
    workplace: "Hybrid", posted_precision: "exact", published_at: now, fetched_at: now,
    source_url: "", excerpt: "", seniority: "Not stated",
    company: { id: "fixture", name: "Fixture", website: "", mark: "F", description: "",
      industry: "Software", stage: "", size: "", brand_color: "#22d3ee", brand_ink: "#111113" },
    offices: [{id: "fixture-london", city_id: "london", area: "London",
      lat: 51.5, lng: -0.1, location_precision: "city"}],
  };
  const items = [role, {...role, id:"fixture-2"}];
  let active = false;
  await page.setRequestInterception(true);
  page.on("pageerror", e => errors.push(e.message));
  page.on("request", request => {
    const url = new URL(request.url());
    const reply = data => request.respond({ status: 200, contentType: "application/json",
      headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*" },
      body: JSON.stringify(data) });
    if (request.method() === "OPTIONS") return reply({});
    if (url.pathname === "/api/billing") {
      const { action } = JSON.parse(request.postData());
      actions.push(action);
      if (action === "checkout") return reply({ url: origin + "/map?checkout=success&session_id=cs_test_synthetic0", return_key: "test" });
      active = action === "sync";
      return reply({ status: "complete", return_key: "test" });
    }
    if (url.pathname.endsWith("/ezjobs_entitlement")) return reply({active});
    if (url.pathname.endsWith("/ezjobs_workspace")) return reply({items: []});
    if (url.origin !== origin) return reply([]);
    if (url.pathname === "/api/catalogue") {
      if (url.searchParams.has("id")) {
        if (active && url.searchParams.get("access") === "full" && url.searchParams.get("id") === role.id)
          return reply({ ...role, locked: false, source_url: "https://example.invalid/fixture" });
        return request.respond({ status: 402, body: "{}" });
      }
      if (url.searchParams.has("pulse")) return reply({recent: [], checked_at:now,version:1});
      if (url.searchParams.has("geographies")) return reply([]);
      return reply({items: url.searchParams.has("map") ? [] : items, total: items.length});
    }
    if (url.pathname.startsWith("/api/")) return reply({});
    return request.continue();
  });
  await page.evaluateOnNewDocument(() => {
    localStorage.setItem("ezjobs.auth", JSON.stringify({
      user: { id: "synthetic", email: "test@example.invalid", user_metadata: {} },
      access_token: "fixture", refresh_token: "fixture", expires_at: Date.now() / 1000 + 3600,
    }));
  });
  await page.goto(origin);
  await page.waitForSelector(".jl-unlock-role");
  await page.evaluate(() => [...document.querySelectorAll("button")]
    .find(b => b.textContent.includes("Reject optional"))?.click());
  await page.click(".jl-unlock-role");
  await page.waitForSelector(".plan-weekly button");
  const text = await page.$eval(".paywall-body", el => el.textContent);
  assert.ok(text.includes("1 other role") && text.includes(role.title) && text.includes("£3.99") && text.includes("renews"));
  await page.click(".plan-weekly button");
  await page.waitForSelector(".celebrate button.pricing-cta");
  await page.click(".celebrate button.pricing-cta");
  await page.waitForSelector('.employer-apply-action[href="https://example.invalid/fixture"]');
  assert.equal(new URL(page.url()).searchParams.get("job"), role.id);
  assert.deepEqual(actions, ["checkout", "sync"]);
  assert.deepEqual(errors, []);
  console.log("Mocked checkout restored the selected role with confirmed access");
} finally { await browser.close(); }
