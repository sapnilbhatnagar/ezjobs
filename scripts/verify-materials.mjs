import assert from "node:assert/strict";
import fs from "node:fs/promises";
import puppeteer from "puppeteer";
import { assertProductPalette } from "./product-palette.mjs";
const origin = process.env.PREVIEW_URL || "http://localhost:5173";
const out = process.env.SCREENSHOT_DIR || "test-results/materials";
await fs.mkdir(out, { recursive: true });
const browser = await puppeteer.launch({ headless: true });
const page = await browser.newPage();
const errors = [],
  checks = [],
  fonts = [];
page.on("pageerror", (error) => errors.push(error.message));
page.on("request", (request) => {
  if (/\.woff2(?:\?|$)/.test(request.url())) fonts.push(request.url());
});
const go = (path) =>
  page.goto(new URL(path, origin).href, { waitUntil: "networkidle2" });
const frames = (ms) =>
  page.evaluate(
    (duration) =>
      new Promise((resolve) => {
        const start = performance.now();
        function frame() {
          if (performance.now() - start >= duration) resolve();
          else requestAnimationFrame(frame);
        }
        requestAnimationFrame(frame);
      }),
    ms,
  );
const scale = () =>
  page.$eval(".sound-toggle", (el) => Number(getComputedStyle(el).scale) || 1);
const settle = () => frames(800);
const pressAt = async (selector) => {
  const box = await page.$eval(selector, (el) => {
    const r = el.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  await page.mouse.move(box.x, box.y);
  await page.mouse.down();
};
async function openLiveRoles() {
  await page.waitForSelector(".company-card-main");
  await page.click(".company-card-main");
  await page.waitForSelector(".cp-pick");
  await page.evaluate(() =>
    [...document.querySelectorAll(".cp-tabs button")]
      .find((b) => b.textContent.includes("Live roles"))
      ?.click(),
  );
}
const check = (name) => checks.push(name);
try {
  await page.setViewport({ width: 1440, height: 1000 });
  await go("/map?city=london");
  await page.evaluate(() =>
    [...document.querySelectorAll("button")]
      .find((b) => b.textContent.includes("Reject optional"))
      ?.click(),
  );
  await page.evaluate(() => localStorage.setItem("ezjobs.palette.v6", "coral"));
  await go("/map?city=london");
  assert.equal(
    await page.$eval(".workspace-playful", (el) => el.dataset.palette),
    "ruby-light",
  );
  assert.equal(
    await page.$eval(
      '.workspace-nav a[aria-current="page"]',
      (el) => getComputedStyle(el).backgroundColor,
    ),
    "rgb(16, 19, 26)",
  );
  assert.ok(
    await page.$eval('link[type="image/svg+xml"]', (el) =>
      el.href.includes("/favicon-signal.svg"),
    ),
  );
  check("Returning users receive their selected palette and matching favicon");
  const brandIcon = await page.evaluate(async () => {
    const icon = new Image();
    icon.src = "/favicon-signal-32.png";
    await icon.decode();
    const canvas = document.createElement("canvas");
    canvas.width = 32;
    canvas.height = 32;
    const context = canvas.getContext("2d");
    context.drawImage(icon, 0, 0, 32, 32);
    const data = context.getImageData(0, 0, 32, 32).data;
    let cyan = 0,
      charcoal = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 200) continue;
      if (data[i] < 100 && data[i + 1] > 150 && data[i + 2] > 180) cyan++;
      if (data[i] < 60 && data[i + 1] < 60 && data[i + 2] < 65) charcoal++;
    }
    return cyan > 35 && charcoal > 100;
  });
  assert.ok(brandIcon, "Raster favicon is the nine dots with a cyan diagonal");
  check("Raster favicon shows the EzJobs mark");

  const width = await page.$eval(".sound-toggle", (el) => el.offsetWidth);
  await pressAt(".sound-toggle");
  await frames(130);
  assert.ok((await scale()) < 0.97, "Held pointer compresses control");
  assert.ok(
    await page.$eval(".sound-toggle", (el) => el.hasAttribute("data-pressing")),
  );
  assert.match(
    await page.$eval(
      ".sound-toggle",
      (el) => getComputedStyle(el).backgroundImage,
    ),
    /^none$/,
  );
  assert.equal(
    await page.$eval(".sound-toggle", (el) => el.offsetWidth),
    width,
    "Allocated toolbar width is stable",
  );
  await page.screenshot({ path: `${out}/control-pressed.png` });
  check(
    "Flat surface, compression, pressed state and stable toolbar allocation",
  );
  await page.mouse.up();
  const release = await page.$eval(
    ".sound-toggle",
    (el) =>
      new Promise((resolve) => {
        const values = [];
        const start = performance.now();
        function sample() {
          values.push(Number(getComputedStyle(el).scale) || 1);
          if (performance.now() - start < 350) requestAnimationFrame(sample);
          else resolve(values);
        }
        requestAnimationFrame(sample);
      }),
  );
  assert.ok(Math.max(...release) > 1.001, "Release overshoots slightly");
  await settle();
  assert.equal(await scale(), 1);
  check("Release bounces and settles");
  await page.focus(".sound-toggle");
  await page.keyboard.down(" ");
  await frames(100);
  assert.ok((await scale()) < 0.98);
  await page.keyboard.up(" ");
  await settle();
  assert.equal(
    await page.$eval(".sound-toggle", (el) => el.hasAttribute("data-pressing")),
    false,
  );
  check("Keyboard press and release");
  await page.focus(".sound-toggle");
  await page.keyboard.down(" ");
  await page.focus(".search-field input");
  await page.keyboard.up(" ");
  await settle();
  assert.equal(await page.$$eval("[data-pressing]", (els) => els.length), 0);
  check("Focus loss cleans keyboard press");
  await pressAt(".sound-toggle");
  await frames(30);
  await page.mouse.up();
  await frames(30);
  await pressAt(".sound-toggle");
  await frames(40);
  await page.mouse.up();
  await settle();
  assert.equal(await scale(), 1);
  check("Interrupted repeated presses settle");
  await pressAt(".sound-toggle");
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await page.mouse.up();
  await settle();
  assert.equal(await page.$$eval("[data-pressing]", (els) => els.length), 0);
  check("Window blur cleans held press");
  await pressAt(".sound-toggle");
  await page.evaluate(() =>
    document
      .querySelector(".sound-toggle")
      .dispatchEvent(
        new PointerEvent("pointercancel", { pointerId: 1, bubbles: true }),
      ),
  );
  await settle();
  assert.equal(await page.$$eval("[data-pressing]", (els) => els.length), 0);
  await page.mouse.up();
  await settle();
  assert.equal(await page.$$eval("[data-pressing]", (els) => els.length), 0);
  check("Pointer cancellation leaves no pressed state");
  await page.emulateMediaFeatures([
    { name: "prefers-reduced-motion", value: "reduce" },
  ]);
  await pressAt(".sound-toggle");
  await frames(130);
  assert.equal(await scale(), 1);
  assert.ok(
    await page.$eval(".sound-toggle", (el) => el.hasAttribute("data-pressing")),
  );
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  assert.equal(await page.$$eval("[data-pressing]", (els) => els.length), 0);
  await page.mouse.up();
  check(
    "Reduced motion retains visual press without spatial animation and clears on blur",
  );
  await page.emulateMediaFeatures([]);
  await page.setViewport({ width: 1440, height: 700 });
  await go("/map?city=london");
  await openLiveRoles();
  await settle();
  assert.ok(
    await page.$eval(".cp-pick", (el) => {
      const r = el.getBoundingClientRect(),
        panel = el.closest(".company-sheet").getBoundingClientRect();
      return (
        r.bottom <= panel.bottom &&
        document
          .elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
          ?.closest(".cp-pick") === el
      );
    }),
    "First role priority fits a 700px laptop window",
  );
  await page.screenshot({ path: `${out}/roles-short-laptop.png` });
  check(
    "First priority action fits a shorter laptop window without smaller text",
  );
  await page.setViewport({ width: 1440, height: 1000 });
  const neutral = (value) => {
    const channels = value
      .match(/[\d.]+/g)
      .slice(0, 3)
      .map(Number);
    return Math.max(...channels) - Math.min(...channels) <= 10;
  };
  for (const palette of ["teal", "iris", "ruby-light"]) {
    await page.evaluate(
      (value) => localStorage.setItem("ezjobs.palette.v6", value),
      palette,
    );
    await go("/map?city=london");
    await openLiveRoles();
    await settle();
    const edges = await page.$$eval(".company-card.selected,.cp-role", (els) =>
      els.map((el) => {
        const css = getComputedStyle(el);
        return css.borderTopWidth === "0px"
          ? css.backgroundColor
          : css.borderTopColor;
      }),
    );
    assert.ok(edges.length > 1);
    assert.ok(edges.every(neutral), `${palette}: neutral selected card edges`);
    await assertProductPalette(page);
    check(`Neutral selected tiles and no red buttons/text in ${palette}`);
    await page.screenshot({ path: `${out}/roles-${palette}.png` });
  }
  await page.evaluate(() => localStorage.setItem("ezjobs.palette.v6", "iris"));
  for (const route of ["/", "/login", "/tracker"]) {
    await go(route);
    assert.ok(
      neutral(
        await page.$eval("body", (el) => getComputedStyle(el).backgroundColor),
      ),
    );
    await assertProductPalette(page);
    check(`Neutral canvas and no red buttons/text ${route}`);
    if (route === "/") {
      await page.waitForSelector(".jl-card-title");
      assert.equal(
        await page.$eval(
          ".jl-top .workspace-nav a[aria-current]",
          (el) => el.pathname,
        ),
        "/",
      );
      check("Job list highlights its workspace tab");
    }
    await page.screenshot({
      path: `${out}/${route === "/" ? "landing" : route.slice(1)}-desktop.png`,
    });
  }
  const font = await page.evaluate(async () => {
    await document.fonts.load('600 32px "Google Sans Flex"');
    return document.fonts.check('600 32px "Google Sans Flex"');
  });
  assert.ok(font);
  assert.ok(fonts.length > 0);
  assert.ok(
    fonts.every((url) => new URL(url).origin === new URL(origin).origin),
  );
  check("Display font loads from own origin");
  if (!process.argv.includes("--desktop-only")) {
    await page.setViewport({ width: 390, height: 844 });
    for (const route of ["/", "/login", "/map", "/tracker"]) {
      await go(route);
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
        false,
        `Phone overflow ${route}`,
      );
      await page.screenshot({
        path: `${out}/${route === "/" ? "landing" : route.slice(1)}-phone.png`,
      });
    }
    check("All routes fit a 390px phone");
    await page.setViewport({
      width: 360,
      height: 780,
      hasTouch: true,
      isMobile: true,
    });
    await go("/map?city=london");
    const targets = await page.$$eval(
      ".palette-toggle,.sound-toggle,.header-right .avatar",
      (els) =>
        els.map((el) => ({ width: el.offsetWidth, height: el.offsetHeight })),
    );
    assert.ok(targets.every((r) => r.width >= 44 && r.height >= 44));
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
      false,
    );
    check("360px header retains 44px targets");
    const touchPoint = await page.$eval(".sound-toggle", (el) => {
      const r = el.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    });
    await page.touchscreen.touchStart(touchPoint.x, touchPoint.y);
    await frames(130);
    assert.ok((await scale()) < 0.97, "Touch hold compresses");
    await page.touchscreen.touchEnd();
    await settle();
    assert.equal(await scale(), 1);
    assert.equal(await page.$$eval("[data-pressing]", (els) => els.length), 0);
    check("Touch press and release on a compact phone");
  }
  const client = await page.createCDPSession();
  await client.send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-transparency", value: "reduce" }],
  });
  await go("/map?city=london");
  assert.equal(
    await page.$eval(
      ".search-toolbar",
      (el) => getComputedStyle(el).backdropFilter,
    ),
    "none",
  );
  check("Reduced transparency provides solid navigation");
  assert.deepEqual(errors, []);
  await fs.writeFile(
    `${out}/materials-verification.json`,
    JSON.stringify(
      { checks, errors, fontRequests: [...new Set(fonts)] },
      null,
      2,
    ),
  );
  console.log(JSON.stringify({ checks: checks.length, errors, output: out }));
} finally {
  await browser.close();
}
