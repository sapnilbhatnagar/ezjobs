import assert from "node:assert/strict";
import puppeteer from "puppeteer";
const base = process.env.PREVIEW_URL || "http://127.0.0.1:5197";
const browser = await puppeteer.launch();
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (e) => {
    if (e.type() === "error" && !e.text().includes("Failed to load resource"))
      console.log(e.text().slice(0, 180));
  });
  for (const width of [1360, 390]) {
    await page.setViewport({ width, height: 800 });
    await page.goto(base + "/?posted=7", { waitUntil: "domcontentloaded" });
    await page.waitForSelector(".jl-top .pc-menu");
    await page.evaluate(() =>
      [...document.querySelectorAll("button")]
        .find((b) => b.textContent.includes("Reject optional"))
        ?.click(),
    );
    const header = await page.$(".jl-top");
    const verify = async (selector) => {
      await page.waitForSelector(selector, { visible: true, timeout: 15000 });
      assert.ok(
        await header.evaluate(
          (node) =>
            node === document.querySelector(".jl-top") && node.isConnected,
        ),
      );
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth === innerWidth,
        ),
      );
      assert.equal(
        await page.$eval(
          "link[rel=canonical]",
          (n) => new URL(n.href).pathname,
        ),
        new URL(page.url()).pathname,
      );
    };
    const go = async (path) => {
      if (width < 985) {
        await page.click(".pc-menu");
        await page.waitForSelector(".pc-dropdown", { visible: true });
        await page.click('.pc-dropdown a[href="' + path + '"]');
        await page.waitForSelector(".pc-dropdown", { hidden: true });
      } else await page.click('.workspace-nav a[href="' + path + '"]');
    };
    await go("/jobs");
    await verify("#directory-content main");
    await page.click('main a[href^="/jobs/"]');
    await verify('#directory-content main a[href^="/job/"]');
    await page.click('main a[href^="/job/"]');
    await verify('#directory-content main .links a[href^="/?job="]');
    await page.goBack();
    await page.waitForFunction(() =>
      location.pathname.startsWith("/jobs/") &&
      document.querySelector('link[rel="canonical"]').href.endsWith(location.pathname)
    );
    await verify('#directory-content main a[href^="/job/"]');
    await go("/");
    await verify("#jl-main");
    assert.equal(await page.$("#directory-content"), null);
    console.log("Persistent header", width, "passed");
  }
  await page.goto(base + "/jobs", { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".directory-view #directory-content");
  await page.click('.jl-tabs a[href="/"]');
  await page.waitForSelector("#jl-main");
  assert.equal(await page.$("#directory-content"), null);
  assert.deepEqual(errors, []);
  console.log("Direct entry passed");
} finally {
  await browser.close();
}
