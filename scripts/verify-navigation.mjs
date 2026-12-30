// Responsive header and keyboard smoke test against a running site.
import assert from "node:assert/strict";
import puppeteer from "puppeteer";

const origin = process.env.PREVIEW_URL || "http://127.0.0.1:5173";
const browser = await puppeteer.launch();
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const [path, root] of [
    ["/", ".atlas .jl-top"],
    ["/?posted=7", ".jl-top"],
    ["/auto-apply", ".jl-top"],
    ["/jobs", ".jl-top"],
    ["/pricing", ".pricing-header"],
    ["/tracker", ".tracker-page .jl-top"],
    ["/map", ".atlas .jl-top"],
    ["/map?city=london", ".app-header"],
  ]) {
    await page.setViewport({ width: 1360, height: 850 });
    await page.goto(origin + path, { waitUntil: "domcontentloaded" });
    await page.waitForSelector(root + " .account-pill", { visible: true });
    await page.evaluate(() =>
      [...document.querySelectorAll("button")]
        .find((b) => b.textContent.includes("Reject optional"))
        ?.click(),
    );
    assert.deepEqual(await page.$$eval(root + " .workspace-nav > a", links =>
      links.map(link => link.textContent.trim().replace(/\d+\+?$/, "").trim())),
      ["Job Maps", "Job List", "Job Tracker", "Auto Apply", "Directory"]);
    if (path === "/") {
      const active = '.workspace-nav [aria-current="page"]';
      assert.equal(await page.$eval(active, el => el.textContent.trim()), "Job Maps");
      await page.click('.workspace-nav a[href="/?list=1"]');
      await page.waitForSelector('.workspace-nav a[href="/?list=1"][aria-current="page"]');
      await page.reload({ waitUntil: "domcontentloaded" });
      await page.waitForSelector('.workspace-nav a[href="/?list=1"][aria-current="page"]');
      assert.equal(await page.$("dialog[open].view-welcome"), null);
      await page.goBack();
      await page.waitForSelector(root + " .account-pill", { visible: true });
      assert.equal(await page.$eval(active, el => el.textContent.trim()), "Job Maps");
    }
    if (path.startsWith("/?")) {
      await page.click(root + ' .workspace-nav [aria-current="page"]');
      assert.equal(new URL(page.url()).searchParams.get("posted"), "7");
    }
    if (path === "/jobs") {
      assert.equal(
        await page.$eval(".workspace-nav [aria-current]", (el) => el.pathname),
        path,
      );
      assert.ok(await page.$("#directory-content main"));
      assert.equal(
        await page.$eval(
          'link[rel="canonical"]',
          (el) => new URL(el.href).pathname,
        ),
        path,
      );
    }
    assert.equal(
      await page.$eval('link[sizes="any"]', (el) => new URL(el.href).pathname),
      "/ezjobs-mark.svg",
    );
    await page.click(root + " .account-pill");
    await page.waitForSelector(".account-menu", { visible: true });
    await page.waitForFunction(() =>
      document.querySelector(".account-menu")?.contains(document.activeElement),
    );
    await page.keyboard.press("Escape");
    await page.waitForSelector(".account-menu", { hidden: true });
    await page.evaluate(async () => { await document.fonts.ready; });
    for (const width of [1360, 1201, 1200, 1121, 1120, 1100, 1024, 986]) {
      await page.setViewport({ width, height: 850 });
      await page.evaluate(
        () =>
          new Promise((r) =>
            requestAnimationFrame(() => requestAnimationFrame(r)),
          ),
      );
      const issue = await page.evaluate((root) => {
        const header = document.querySelector(root);
        for (const el of header.querySelectorAll("button,a")) {
          const rect = el.getBoundingClientRect();
          if (rect.width && (rect.left < -1 || rect.right > innerWidth + 1))
            return el.outerHTML.slice(0, 120);
        }
        if (
          innerWidth > 600 &&
          !header.querySelector(".pc-menu").offsetWidth &&
          !header.querySelector('.pc-links a[href="/guides"]').offsetWidth
        )
          return "Missing links";
        return null;
      }, root);
      assert.equal(issue, null, path + " at " + width + ": " + issue);
      if (width === 1100) {
        await page.click(root + " .pc-menu");
        await page.waitForSelector('.pc-dropdown a[href="/guides"]', {
          visible: true,
        });
        assert.ok(await page.$('.pc-dropdown [href="/auto-apply"] + [href="/jobs"]'));
        await page.keyboard.press("Escape");
        await page.waitForSelector(".pc-dropdown", { hidden: true });
      }
    }
    console.log(path, "passed");
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
