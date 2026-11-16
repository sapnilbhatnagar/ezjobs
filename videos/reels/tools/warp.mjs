// Time-warp recording (17 November 2026): the product runs K times slower while a take is being
// recorded, and each screenshot is stamped with the product's own clock, so taps, sheets, map
// flights and springs come out smooth at full device resolution. Nothing is redrawn.
// A take is one continuous walkthrough: still moments ("hold"), recorded actions ("take"), and
// the events the reel is built from (captions, where the camera looks, where a finger lands).
import { mkdirSync, rmSync, writeFileSync } from "node:fs";

/** Runs in the page before any script: one adjustable clock for performance.now, Date.now,
 *  animation frames and timers. sessionStorage.__warpK starts a page already slowed. */
export const WARP = `(() => {
  const realNow = performance.now.bind(performance);
  let base = realNow(), warped = base, k = Number(sessionStorage.getItem("__warpK") || 1);
  const now = () => warped + (realNow() - base) / k;
  window.__warp = (next) => { warped = now(); base = realNow(); k = next; };
  window.__now = now;
  performance.now = now;
  const d0 = Date.now(), p0 = realNow();
  Date.now = () => Math.round(d0 + (now() - p0));
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => raf(() => cb(now()));
  const st = window.setTimeout.bind(window), si = window.setInterval.bind(window);
  window.setTimeout = (fn, d, ...a) => st(fn, (d || 0) * k, ...a);
  window.setInterval = (fn, d, ...a) => si(fn, (d || 0) * k, ...a);
  // A scroll that follows the product's clock (native smooth scrolling would not slow down).
  window.__scroll = (el, top, ms = 600) => new Promise((done) => {
    const from = el.scrollTop, t0 = now();
    const step = () => {
      const p = Math.min(1, (now() - t0) / ms), e = p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2;
      el.scrollTop = from + (top - from) * e;
      p < 1 ? raf(step) : done();
    };
    step();
  });
})();`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function recorder(page, dir, K = 8) {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const cdp = await page.createCDPSession();
  await cdp.send("Animation.enable");
  const segments = [],
    events = [];
  let n = 0,
    clock = 0; // seconds in the finished take
  const snap = async () => {
    const file = `f${String(n++).padStart(5, "0")}.jpg`;
    await page.screenshot({ path: `${dir}/${file}`, type: "jpeg", quality: 91 });
    return file;
  };
  const at = () => +clock.toFixed(3);
  /** The rectangle of an element: a selector, optionally narrowed by text, or the nth match. */
  const rect = (selector, pick = 0) =>
    page.evaluate(
      (selector, pick) => {
        const all = [...document.querySelectorAll(selector)].filter((e) => e.getClientRects().length);
        const el = typeof pick === "number" ? all[pick] : all.find((e) => (e.innerText || e.textContent || "").trim().toLowerCase().includes(pick.toLowerCase()));
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { x: r.x, y: r.y, w: r.width, h: r.height };
      },
      selector,
      pick,
    );
  const need = async (selector, pick) => {
    const r = await rect(selector, pick);
    if (!r) throw Error(`not on screen: ${selector} ${pick}`);
    return r;
  };
  const slow = async () => {
    await cdp.send("Animation.setPlaybackRate", { playbackRate: 1 / K });
    await page.evaluate((K) => window.__warp(K), K);
  };
  const fast = async () => {
    await page.evaluate(() => window.__warp(1));
    await cdp.send("Animation.setPlaybackRate", { playbackRate: 1 });
  };
  /** Frames at about 30 a second of the product's time, until `seconds` have passed. */
  const roll = async (seconds, acting = Promise.resolve()) => {
    const t0 = await page.evaluate(() => window.__now());
    const frames = [{ t: 0, file: await snap() }];
    let t = 0;
    while (t < seconds) {
      const stamp = await page.evaluate(() => window.__now());
      t = (stamp - t0) / 1000;
      if (t - frames.at(-1).t >= 1 / 32) frames.push({ t, file: await snap() });
      else await sleep(10);
    }
    await acting;
    segments.push({ frames, seconds });
    clock += seconds;
  };
  const api = {
    rect,
    need,
    get clock() {
      return clock;
    },
    /** A still moment: one frame held for `seconds`. */
    async hold(seconds) {
      segments.push({ hold: seconds, file: await snap() });
      clock += seconds;
    },
    caption(text, kind = "step") {
      events.push({ type: "caption", t: at(), text, kind });
    },
    /** Where the camera looks from now on: an element (with padding), or the whole screen. */
    async focus(selector, pick = 0, { pad = 24, move = 0.7 } = {}) {
      const r = selector ? await need(selector, pick) : null;
      events.push({ type: "focus", t: at(), move, rect: r && { x: r.x - pad, y: r.y - pad, w: r.w + pad * 2, h: r.h + pad * 2 } });
    },
    focusRect(r, move = 0.7) {
      events.push({ type: "focus", t: at(), move, rect: r });
    },
    /** Record `act` and what follows it for `seconds` of the product's own time. */
    async take(act, seconds) {
      await slow();
      await roll(seconds, act ? act() : undefined);
      await fast();
      await sleep(300); // whatever was still moving settles at full speed
    },
    /** A tap or click on an element, recorded with what it sets off. */
    async tap(selector, pick, seconds, { touch = true } = {}) {
      const r = await need(selector, pick);
      const x = r.x + r.w / 2,
        y = r.y + r.h / 2;
      events.push({ type: "tap", t: at() + 0.12, x, y });
      await api.take(async () => {
        await sleep(0.12 * 1000 * K);
        if (touch) await page.touchscreen.tap(x, y);
        else await page.mouse.click(x, y);
      }, seconds);
      return r;
    },
    /** A drag from one point by (dx, dy) over `ms` of product time, then release; recorded. */
    async drag(from, dx, dy, ms, seconds, { release = true } = {}) {
      events.push({ type: "drag", t: at() + 0.15, x: from.x, y: from.y, dx, dy, d: ms / 1000 });
      const ease = (k) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);
      await api.take(async () => {
        await sleep(150 * K);
        await page.mouse.move(from.x, from.y);
        await page.mouse.down();
        const steps = Math.round(ms / 16);
        for (let i = 1; i <= steps; i++) {
          const k = ease(i / steps);
          await page.mouse.move(from.x + dx * k, from.y + dy * k);
          await sleep(16 * K);
        }
        if (release) {
          await sleep(120 * K);
          await page.mouse.up();
        }
      }, seconds);
    },
    /** Something the page starts by itself (the map's opening): wait at full speed until the
     *  function `ready` returns true in the page, then slow the clock and record `seconds`.
     *  The first frame is held for `lead` seconds before the motion. */
    async rollWhen(ready, seconds, lead = 0) {
      const limit = Date.now() + 120000;
      while (!(await page.evaluate(ready).catch(() => false))) {
        if (Date.now() > limit) throw Error("the page never became ready");
        await sleep(40);
      }
      await slow();
      const at = segments.length;
      await roll(seconds);
      if (lead) {
        segments.splice(at, 0, { hold: lead, file: segments[at].frames[0].file });
        clock += lead;
      }
      await fast();
    },
    slow,
    fast,
    roll,
    finish(extra = {}) {
      writeFileSync(`${dir}/take.json`, JSON.stringify({ seconds: +clock.toFixed(3), ...extra, segments, events }, null, 1));
      return { seconds: clock, events };
    },
  };
  return api;
}
