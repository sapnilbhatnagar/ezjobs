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
  for (const width of [1360, 1120, 1024]) {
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
      await page.waitForFunction(() => document.querySelector('link[rel="canonical"]')?.href === location.origin + location.pathname);
      assert.equal(
        await page.$eval(
          "link[rel=canonical]",
          (n) => new URL(n.href).pathname,
        ),
        new URL(page.url()).pathname,
      );
    };
    const go = (path) => page.click('.workspace-nav a[href="' + path + '"]');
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
    await go("/?list=1");
    await verify("#jl-main");
    assert.equal(await page.$("#directory-content"), null);
    console.log("Persistent header", width, "passed");
  }
  await page.goto(base + "/jobs", { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".directory-view #directory-content");
  await page.click('.workspace-nav a[href="/?list=1"]');
  await page.waitForSelector("#jl-main");
  assert.equal(await page.$("#directory-content"), null);
  assert.deepEqual(errors, []);
  console.log("Direct entry passed");
  await page.setViewport({ width: 390, height: 840, isMobile: true, hasTouch: true });
  for (const path of ["/", "/jobs"]) {
    await page.goto(base + path, { waitUntil: "domcontentloaded" });
    await page.waitForSelector(".jl-top .workspace-nav", { visible: true });
    assert.equal(await page.evaluate(() => innerWidth >= 1280 && !document.querySelector(".jl-tabs, .mobile-nav")), true);
  }
  assert.deepEqual(errors, []);
  console.log("Desktop layout on narrow devices passed");
} finally {
  await browser.close();
}
