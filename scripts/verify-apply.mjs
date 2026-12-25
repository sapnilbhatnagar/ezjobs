// Exercise the built app with a synthetic role and PDF. No outbound connections.
import assert from "node:assert/strict";
import puppeteer from "puppeteer";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
const origin = "http://127.0.0.1:4176";
const dir = await mkdtemp(join(tmpdir(), "apply-"));
const browser = await puppeteer.launch();
const role = {
  id: "recruitee-fixture-123", company: { id: "test-employer", name: "Test Employer", mark: "T", website: "" },
  source_url: "https://test-employer.recruitee.com/o/demo", title: "Data Engineer", team: "Data",
  description: "SQL and Python", status: "open", fetched_at: new Date().toISOString(),
  published_at: new Date().toISOString(), offices: [{id: "office", city_id: "london", area: "London"}],
};
const form = {
  url: role.source_url, id: 123, title: role.title, employer: role.company.name, phone: "required",
  questions: [{id: 32, required: true, kind: "boolean", label: "Have you used SQL?"}],
};
try {
  const pdf = await browser.newPage();
  await pdf.setContent("<p>Sam Example</p><p>sam@example.invalid</p><p>+44 7700 900123</p><p>SQL</p>");
  const path = join(dir,"example.pdf");
  await writeFile(path, await pdf.pdf());
  for (const status of [201, 422, 503]) {
    const context = await browser.createBrowserContext();
    const page = await context.newPage();
    await page.setViewport({width: 1366, height: 768});
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.setRequestInterception(true);
    page.on("request", r => {
      const u = new URL(r.url());
      if (r.method() !== "GET") { errors.push("Unexpected network write"); return r.abort(); }
      if (u.origin === origin && u.pathname === "/api/catalogue" && u.searchParams.has("id")) {
        return r.respond({status:200, contentType:"application/json", body:JSON.stringify(u.searchParams.has("application") ? form : role)});
      }
      if (u.origin === origin && !u.pathname.startsWith("/api/")) return r.continue();
      return r.abort();
    });
    await page.evaluateOnNewDocument(code => {
      const original = window.fetch;
      window.sent = [];
      window.fetch = async (url, opts) => {
        if (opts?.method === "POST") {
          window.sent.push([url, opts.body.get("candidate[email]"), opts.body.get("candidate[cv]").name,
            opts.body.get("candidate[open_question_answers_attributes][0][flag]")]);
          return new Response("{}", {status: code});
        }
        return original(url, opts);
      };
    }, status);
    await page.goto(origin + "/?job=" + role.id);
    await page.waitForSelector(".preview-priorities button");
    await page.click(".preview-priorities button");
    const cv = await page.waitForSelector('input[name="cv"]');
    await cv.uploadFile(path);
    await page.waitForSelector('.cv-apply select');
    assert.equal(await page.$eval('input[name=email]', el => el.value), "sam@example.invalid");
    assert.deepEqual(await page.evaluate(() => window.sent), []);
    await page.select(".cv-apply select","false");
    await page.focus(".cv-apply input[name=email]");
    await page.keyboard.press("Enter");
    assert.deepEqual(await page.evaluate(() => window.sent), []);
    await page.click(".cv-apply button");
    await page.waitForFunction(() => window.sent.length && !document.querySelector(".cv-apply fieldset"));
    assert.deepEqual(await page.evaluate(() => window.sent), [[
      "https://test-employer.recruitee.com/api/offers/demo/candidates?async=true", "sam@example.invalid", "example.pdf", "false",
    ]]);
    await page.waitForFunction(stage => JSON.parse(localStorage.getItem("ezjobs.applications"))?.[0]?.stage === stage,
      {}, status === 201 ? "Applied" : "Prioritised");
    assert.doesNotMatch(await page.evaluate(() => JSON.stringify(localStorage)), /sam@example|example\.pdf|900123/i);
    assert.deepEqual(errors, []);
    await context.close();
    console.log("Portal status", status, "passed");
  }
} finally {
  await browser.close();
  await rm(dir, {recursive:true, force:true});
}
