// Reproduce a reader loading an old document after its JavaScript has expired.
// No cookies, app API requests, or third-party assets are needed for this check.
import assert from "node:assert/strict";
import puppeteer from "puppeteer";
import { guidePaths } from "../../shared/analytics.ts";

const origin = process.env.SEO_ORIGIN || "http://127.0.0.1:4176";
const browser = await puppeteer.launch();
try {
  for (const mode of ["no-js", "missing-script", "night"]) {
    const page = await browser.newPage();
    await page.setViewport({ width: 1120, height: 768 });
    await page.setRequestInterception(true);
    page.on("request", r => {
      if (r.isNavigationRequest() && r.url().startsWith(origin + "/")) void r.continue();
      else if (r.resourceType() === "script") void r.respond({ status: 404, body: "" });
      else void r.abort();
    });
    if (mode === "no-js") await page.setJavaScriptEnabled(false);
    if (mode === "night") await page.evaluateOnNewDocument(() => localStorage.setItem("ezjobs.theme", "night"));
    for (const path of ["/", "/pricing", "/map", "/auto-apply"]) {
      await page.goto(origin + path, { waitUntil: "load" });
      await page.waitForSelector(".product-brief h1", { visible: true, timeout: 6500 });
      const result = await page.evaluate(() => ({
        night: document.documentElement.dataset.theme === "night",
        boot: document.querySelector(".boot").getBoundingClientRect().height,
        links: [...document.querySelectorAll(".product-brief a")].map(a => a.getAttribute("href")),
      }));
      assert.equal(result.night, mode === "night");
      assert.equal(result.boot, 0);
      assert.ok(result.links.includes("/jobs"));
      if (path === "/") assert.deepEqual(guidePaths.filter(p => !result.links.includes(p)), []);
    }
    await page.close();
    console.log(mode, "passed for home, pricing, map and Auto Apply");
  }
} finally { await browser.close(); }
