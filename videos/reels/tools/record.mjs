// Records the five walkthroughs for the marketing reels (17 November 2026) from the running app,
// with the product's clock slowed (warp.mjs). Each scenario is the reel's own timeline: the hook,
// the answer, then one caption per step with the real action underneath.
// The product is shown with everything open (what a pass gives): the dev server must run with
// EZJOBS_FILM_FULL=1 and the temporary switch in src/lib/Access.tsx (see README). Nothing is
// written to any account; saves and applications stay in this throwaway browser.
// Usage, from the repository root, dev server on 5199 with an empty MAPBOX_TOKEN:
//   node videos/reels/tools/record.mjs [tracker|swipe|fresh|map|visa]...
import puppeteer from "puppeteer";
import { resolve } from "node:path";
import { WARP, recorder } from "./warp.mjs";

const base = process.env.PREVIEW_URL || "http://127.0.0.1:5199";
const takes = resolve("videos/reels/takes");
const only = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SEED = (intro) => `if(!sessionStorage.getItem("__seed")){localStorage.clear();
  localStorage.setItem("ezjobs.swipe-coach.v1","seen");localStorage.setItem("ezjobs.pull-tip.v1","seen");
  localStorage.setItem("ezjobs.film-full","1");localStorage.setItem("ezjobs.sound","off");
  localStorage.setItem("ezjobs.analytics-consent.v1",JSON.stringify({version:1,choice:"declined",at:new Date().toISOString()}));
  sessionStorage.setItem("__seed","1");${intro ? "" : 'sessionStorage.setItem("ezjobs.globe-intro","1");'}}`;
// No text cursor, and no plan label on the account button (the recording switch shows one).
const CLEAN = "*{caret-color:transparent} .avatar-plan{display:none!important}";
const HOOK = 3.4,
  ANSWER = 2.4;

async function device(kind, { intro = false } = {}) {
  const browser = await puppeteer.launch({ headless: "new", args: ["--use-angle=metal", "--enable-gpu-rasterization", "--ignore-gpu-blocklist", "--hide-scrollbars"] });
  const page = await browser.newPage();
  await page.evaluateOnNewDocument(WARP);
  await page.evaluateOnNewDocument(SEED(intro));
  await page.evaluateOnNewDocument((css) => {
    addEventListener("DOMContentLoaded", () => {
      const style = document.createElement("style");
      style.textContent = css;
      document.head.appendChild(style);
    });
  }, CLEAN);
  if (kind === "phone") await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  else await page.setViewport({ width: 1240, height: 800, deviceScaleFactor: 2 });
  page.on("pageerror", (e) => console.log("page error:", e.message));
  return { browser, page };
}
const openMap = async (page, path = "/map") => {
  await page.goto(`${base}${path}`, { waitUntil: "networkidle2", timeout: 90000 });
  await page.waitForSelector(".company-card", { timeout: 45000 });
  await page.addStyleTag({ content: CLEAN });
  await sleep(5000);
};
const click = (page, selector, text) =>
  page.evaluate(
    (selector, text) => {
      const el = [...document.querySelectorAll(selector)].find((e) => !text || (e.innerText || "").trim().toLowerCase().includes(text.toLowerCase()));
      el?.click();
      return !!el;
    },
    selector,
    text,
  );
/** The company sheet raised the way a thumb does it. */
const raise = async (page) => {
  if ((await page.$eval(".company-sheet", (el) => el.dataset.detent)) === "full") return;
  const head = await (await page.$(".company-sheet .cp-head")).boundingBox();
  await page.mouse.move(head.x + head.width / 2, head.y + 30);
  await page.mouse.down();
  for (let i = 1; i <= 12; i++) {
    await page.mouse.move(head.x + head.width / 2, head.y + 30 - i * 32);
    await sleep(16);
  }
  await page.mouse.up();
  await sleep(1100);
};
/** A company from the list with at least `min` roles, opened. */
const openCompany = async (page, min = 4, skip = 0) => {
  const name = await page.evaluate(
    (min, skip) => {
      const cards = [...document.querySelectorAll(".company-card:not(.locked-company)")].filter((c) => {
        const n = parseInt(c.querySelector(".roles-pill")?.innerText ?? "0", 10);
        return n >= min && n <= 14;
      });
      const card = cards[skip];
      card?.querySelector(".company-card-main")?.click();
      return card?.querySelector("h2")?.innerText ?? null;
    },
    min,
    skip,
  );
  await page.waitForSelector(".company-sheet .pr-swipe, .cp-role", { timeout: 25000 });
  await sleep(3200);
  return name;
};
const center = (r) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });

/** One rectangle around several matches of a selector (CSS px), padded. */
const union = (page, selector, from = 0, to = from, pad = 12) =>
  page.evaluate(
    (selector, from, to, pad) => {
      const els = [...document.querySelectorAll(selector)].filter((e) => e.getClientRects().length).slice(from, to + 1);
      if (!els.length) return null;
      const rs = els.map((e) => e.getBoundingClientRect());
      const x = Math.min(...rs.map((r) => r.left)) - pad,
        y = Math.min(...rs.map((r) => r.top)) - pad;
      return { x, y, w: Math.max(...rs.map((r) => r.right)) + pad - x, h: Math.max(...rs.map((r) => r.bottom)) + pad - y };
    },
    selector,
    from,
    to,
    pad,
  );
/** Marks the element whose own text matches, so it can be found by attribute. */
const tag = (page, selector, text, name) =>
  page.evaluate(
    (selector, text, name) => {
      const el = [...document.querySelectorAll(selector)].filter((e) => e.getClientRects().length).find((e) => (e.innerText || "").trim().toLowerCase().includes(text.toLowerCase()));
      el?.setAttribute("data-film", name);
      return !!el;
    },
    selector,
    text,
    name,
  );
const pullUp = async (page, R, seconds = 1.7) => {
  const g = await R.need(".results-panel .sheet-grabber");
  const top = await page.$eval(".app-header", (el) => el.getBoundingClientRect().bottom + 10);
  await R.drag({ x: g.x + g.w / 2, y: g.y + g.h / 2 }, 0, -(g.y - top), 700, seconds);
};
const showFiltersChip = (page) =>
  page.evaluate(() => {
    const bar = document.querySelector(".filter-toolbar");
    const chip = document.querySelector(".filter-chip.more-filters");
    if (bar && chip) bar.scrollLeft += chip.getBoundingClientRect().left - 150;
  });
/** Scrolls the filter dialog so an element sits at `at` px from the top, on the product's clock. */
const dialogScroll = (page, selector, at = 300, ms = 650) =>
  page.evaluate(
    async (selector, at, ms) => {
      const el = document.querySelector(selector);
      let box = el?.parentElement;
      while (box && !(box.scrollHeight > box.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement;
      if (!el || !box) return false;
      await window.__scroll(box, box.scrollTop + el.getBoundingClientRect().top - at, ms);
      return true;
    },
    selector,
    at,
    ms,
  );

const scenarios = {
  // ------------------------------------------------------------ 02 Swipe (phone)
  async swipe() {
    const { browser, page } = await device("phone");
    await openMap(page);
    await page.click(".results-panel .sheet-grabber");
    await sleep(800);
    const company = await openCompany(page, 4);
    await raise(page);
    const R = await recorder(page, `${takes}/swipe`, 8);
    R.focusRect(null, 0);
    R.caption("Too many roles.|[No shortlist?]", "hook");
    await R.hold(HOOK);
    R.caption("On EzJobs,|[just swipe.]", "answer");
    await R.hold(ANSWER);
    const cards = ".company-sheet .pr-swipe";
    R.caption("Each card shows the title, the team and when it was posted.");
    await R.focus(cards, 0, { pad: 14 });
    await R.hold(3.2);
    R.caption("Swipe right.|It goes to [your tracker.]");
    let c = await R.need(cards, 0);
    await R.drag({ x: c.x + c.w * 0.36, y: c.y + c.h * 0.45 }, 176, 0, 620, 2.9);
    await R.hold(1.3);
    R.caption("Swipe left.|It is [saved for later.]");
    await R.focus(cards, 1, { pad: 14 });
    await R.hold(0.7);
    c = await R.need(cards, 1);
    await R.drag({ x: c.x + c.w * 0.64, y: c.y + c.h * 0.45 }, -176, 0, 620, 2.6);
    await R.hold(1.2);
    R.focusRect(null);
    await R.hold(0.5);
    await page.click(".company-sheet .cp-close").catch(() => undefined);
    await sleep(900);
    R.caption("Your shortlist,|[in priority order.]");
    await R.tap('.mobile-nav [data-tab="saved"]', 0, 1.6);
    await sleep(3500);
    await R.hold(1.0);
    await R.focus(".results-panel .pr-swipe", 0, { pad: 60 });
    await R.hold(2.2);
    R.caption("Then manage every application in [your tracker.]");
    await R.focus(".shortlist-tracker-link, .results-panel .shortlist-tools", 0, { pad: 30 });
    await R.hold(3.0);
    R.focusRect(null);
    await R.hold(0.9);
    R.finish({ device: "phone", company });
    await browser.close();
  },

  // ------------------------------------------------------------ 03 Fresh roles (phone)
  async fresh() {
    const { browser, page } = await device("phone");
    await openMap(page);
    await showFiltersChip(page);
    await sleep(500);
    const R = await recorder(page, `${takes}/fresh`, 8);
    R.focusRect(null, 0);
    R.caption("Applying to jobs|that are [already filled?]", "hook");
    await R.hold(HOOK);
    R.caption("EzJobs only shows|[fresh roles.]", "answer");
    await R.hold(ANSWER);
    R.caption("Live, and checked|[through the day.]");
    await pullUp(page, R);
    await R.focus(".results-intro", 0, { pad: 10 });
    await R.hold(2.9);
    R.caption("Newest first: see when each company [last posted.]");
    R.focusRect(await union(page, ".company-card", 0, 1, 10));
    await R.hold(3.3);
    R.focusRect(null);
    await R.tap(".results-panel .sheet-grabber", 0, 1.1);
    R.caption("Only want today’s?|Open [Filters.]");
    await R.tap(".filter-chip.more-filters", 0, 1.5);
    await tag(page, '[role="dialog"] *', "posted within", "posted");
    await page.evaluate(() => {
      // The innermost element that says it, not its ancestors.
      const all = [...document.querySelectorAll('[role="dialog"] *')].filter((e) => /^posted within$/i.test((e.innerText || "").trim()));
      document.querySelectorAll('[data-film="posted"]').forEach((e) => e.removeAttribute("data-film"));
      all.at(-1)?.setAttribute("data-film", "posted");
    });
    await R.take(() => dialogScroll(page, '[data-film="posted"]', 300), 1.0);
    R.caption("Pick the [last 24 hours.]");
    await tag(page, '[role="dialog"] button', "24 hours", "day");
    R.focusRect(await page.evaluate(() => {
      const a = document.querySelector('[data-film="posted"]').getBoundingClientRect();
      return { x: 6, y: a.top - 24, w: 378, h: 250 };
    }));
    await R.hold(0.9);
    await R.tap('[data-film="day"]', 0, 1.0);
    await R.hold(1.6);
    R.caption("Over 21 days old? [Left out,] even if still advertised.");
    await R.hold(3.6);
    R.focusRect(null);
    R.caption("So every role you see is [still worth applying to.]");
    await R.tap('[role="dialog"] button', "show opportunities", 1.6);
    await sleep(2500);
    await R.hold(0.6);
    await pullUp(page, R);
    await R.focus(".results-intro", 0, { pad: 10 });
    await R.hold(2.6);
    R.focusRect(null);
    await R.hold(0.9);
    R.finish({ device: "phone" });
    await browser.close();
  },

  // ------------------------------------------------------------ 05 Visa sponsors (phone)
  async visa() {
    const { browser, page } = await device("phone");
    await openMap(page);
    await showFiltersChip(page);
    await sleep(500);
    const R = await recorder(page, `${takes}/visa`, 8);
    R.focusRect(null, 0);
    R.caption("Need a UK employer|who can [sponsor your visa?]", "hook");
    await R.hold(HOOK);
    R.caption("EzJobs shows|[licensed sponsors.]", "answer");
    await R.hold(ANSWER);
    R.caption("Open Filters and turn on [Licensed visa sponsors only.]");
    await R.tap(".filter-chip.more-filters", 0, 1.5);
    await page.evaluate(() => {
      const all = [...document.querySelectorAll('[role="dialog"] label, [role="dialog"] span')].filter((e) => /^licensed visa sponsors only$/i.test((e.innerText || "").trim()));
      (all[0]?.closest("label") ?? all[0])?.setAttribute("data-film", "visa");
    });
    await R.take(() => dialogScroll(page, '[data-film="visa"]', 330), 1.0);
    R.focusRect(await page.evaluate(() => {
      const a = document.querySelector('[data-film="visa"]').getBoundingClientRect();
      return { x: 6, y: a.top - 30, w: 378, h: 170 };
    }));
    await R.hold(0.8);
    await R.tap('[data-film="visa"]', 0, 1.0);
    await R.hold(2.2);
    R.focusRect(null);
    R.caption("Now the map shows only [licensed sponsors.]");
    await R.tap('[role="dialog"] button', "show opportunities", 1.8);
    await sleep(3000);
    await R.hold(2.0);
    R.caption("Each one carries a [Visa sponsor] badge.");
    await pullUp(page, R);
    R.focusRect(await union(page, ".company-card", 0, 1, 10));
    await R.hold(2.8);
    R.focusRect(null);
    R.caption("Open one to see [the licence.]");
    await R.tap(".company-card:not(.locked-company) .company-card-main", 0, 2.6);
    await sleep(2500);
    const head = await R.need(".company-sheet .cp-head");
    await R.drag({ x: head.x + head.w / 2, y: head.y + 30 }, 0, -384, 600, 1.5);
    await tag(page, ".company-sheet .cp-tabs button", "about", "about");
    await R.tap('[data-film="about"]', 0, 1.3);
    await page.evaluate(() => document.querySelector(".company-sheet .cp-sponsor")?.scrollIntoView({ block: "center" }));
    await sleep(900);
    R.caption("Checked against the|[Home Office register.]");
    await R.focus(".company-sheet .cp-sponsor", 0, { pad: 14 });
    await R.hold(3.4);
    R.caption("A licence means they [can sponsor.] Check each advert.");
    await R.hold(3.4);
    R.focusRect(null);
    await R.hold(0.9);
    R.finish({ device: "phone" });
    await browser.close();
  },

  // ------------------------------------------------------------ 01 Tracker (desktop)
  async tracker() {
    const { browser, page } = await device("desktop");
    await openMap(page);
    // Top picks from three companies: each creates one application at Prioritised.
    let made = 0;
    for (let i = 0; i < 12 && made < 3; i++) {
      const ok = await page.evaluate((i) => {
        const cards = [...document.querySelectorAll(".company-card:not(.locked-company)")].filter((c) => parseInt(c.querySelector(".roles-pill")?.innerText ?? "0", 10) >= 2);
        cards[i]?.querySelector(".company-card-main")?.click();
        return !!cards[i];
      }, i);
      if (!ok) break;
      await page.waitForSelector(".cp-role .cp-pick", { timeout: 20000 }).catch(() => undefined);
      await sleep(2600);
      const n = await page.evaluate(async () => {
        const picks = [...document.querySelectorAll(".cp-role .cp-pick")].slice(0, 2);
        for (const b of picks) {
          b.click();
          await new Promise((r) => setTimeout(r, 700));
        }
        return picks.length;
      });
      if (n) made++;
      await page.evaluate(() => document.querySelector(".cp-close")?.click());
      await sleep(1200);
    }
    console.log("tracker: companies picked", made, await page.evaluate(() => JSON.parse(localStorage.getItem("ezjobs.applications") || "[]").length));
    await page.goto(`${base}/tracker`, { waitUntil: "networkidle2", timeout: 60000 });
    await page.addStyleTag({ content: CLEAN });
    await sleep(6000);
    const setStage = async (row, stage, R, seconds) => {
      const box = await R.need("tr[data-job] [role=combobox]", row);
      const c = center(box);
      if (R && seconds) {
        await R.tap("tr[data-job] [role=combobox]", row, 0.9, { touch: false });
        await R.tap("[role=listbox] [role=option]", stage, seconds, { touch: false });
      } else {
        await page.mouse.click(c.x, c.y);
        await sleep(500);
        await click(page, "[role=listbox] [role=option]", stage);
        await sleep(700);
      }
    };
    const R = await recorder(page, `${takes}/tracker`, 8);
    await setStage(3, "Preparing", R);
    await setStage(4, "Interview", R);
    R.focusRect(null, 0);
    R.caption("Losing track of your|[job applications?]", "hook");
    await R.hold(HOOK);
    R.caption("EzJobs keeps every one|[in a tracker.]", "answer");
    await R.hold(ANSWER);
    R.caption("Every role you pick [lands here.]");
    const rows = await union(page, "tr[data-job]", 0, 3, 6);
    R.focusRect({ x: rows.x, y: rows.y - 40, w: 600, h: rows.h + 50 });
    await R.hold(3.0);
    R.caption("See every stage [at a glance.]");
    const tiles = await page.evaluate(() => {
      const el = [...document.querySelectorAll("button, div")].find((e) => /^prioritised\s*\d+$/i.test((e.innerText || "").replace(/\n/g, " ").trim()) && e.getBoundingClientRect().width < 220);
      const r = el?.getBoundingClientRect();
      return r ? { x: r.left - 10, y: r.top - 14, w: 590, h: r.height + 96 } : null;
    });
    R.focusRect(tiles ?? { x: 20, y: 60, w: 600, h: 130 });
    await R.hold(3.0);
    R.caption("Applied? [Move it forward.]");
    const row0 = await R.need("tr[data-job]", 0);
    R.focusRect({ x: row0.x + 250, y: row0.y - 60, w: 520, h: 360 });
    await R.hold(0.8);
    await setStage(0, "Applied", R, 1.4);
    await R.hold(1.6);
    R.caption("Plan each one: next step, follow-up [and notes.]");
    R.focusRect(null);
    await R.tap("tr[data-job] .tracked-role", 0, 1.6, { touch: false });
    await sleep(1500);
    await R.focus(".application-plan", 0, { pad: 14 });
    await R.hold(1.4);
    await R.tap(".followup-picks button", "in 3 days", 1.2, { touch: false });
    await R.hold(2.2);
    console.log("plan", await page.evaluate(() => { const p = document.querySelector(".application-plan"); const r = p?.getBoundingClientRect(); return p ? [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height), [...document.querySelectorAll('[role=dialog] button, .application-plan ~ * button, [aria-label*="Close"]')].map((b) => b.getAttribute("aria-label") || b.innerText).slice(0, 8)] : null; }));
    R.focusRect(null);
    await page.keyboard.press("Escape");
    await sleep(1200);
    R.caption("Or drag a role [across the board.]");
    await tag(page, ".tracker-view-buttons button", "board", "board");
    await R.tap('[data-film="board"]', 0, 1.5, { touch: false });
    await sleep(800);
    const card = await R.need(".tracker-board-column[data-stage=\"Prioritised\"] .tracker-board-card", 0);
    const target = await R.need(".tracker-board-column[data-stage=\"Referral\"]", 0);
    R.focusRect({ x: card.x - 30, y: card.y - 90, w: target.x + target.w - card.x + 60, h: 420 });
    await R.hold(0.9);
    await R.drag({ x: card.x + card.w / 2, y: card.y + 40 }, target.x + target.w / 2 - (card.x + card.w / 2), 30, 900, 2.6);
    await R.hold(2.0);
    R.focusRect(null);
    await R.hold(1.0);
    R.finish({ device: "desktop" });
    await browser.close();
  },

  // ------------------------------------------------------------ 04 Map and Traverse (desktop)
  async map() {
    const { browser, page } = await device("desktop", { intro: true });
    const R = await recorder(page, `${takes}/map`, 8);
    R.focusRect(null, 0);
    R.caption("Want a role|[close to home?]", "hook");
    R.caption("EzJobs puts every role|[on a map.]", "answer");
    const going = page.goto(`${base}/map`, { waitUntil: "domcontentloaded", timeout: 120000 });
    // The opening: the globe, then the flight down to where the roles are.
    await going;
    // The map marks the session the moment its opening starts: the globe turns, then flies down.
    await R.rollWhen(() => sessionStorage.getItem("ezjobs.globe-intro") === "1" && !!document.querySelector(".pin-layer button"), 6.6, HOOK + ANSWER);
    // The answer caption belongs after the hook, and the flight gets its own line.
    const ev = R.finish().events;
    ev.find((e) => e.kind === "answer").t = HOOK;
    ev.push({ type: "caption", t: HOOK + ANSWER, text: "Fly from the globe|[to your city.]", kind: "step" });
    await sleep(6000);
    await page.addStyleTag({ content: CLEAN });
    R.caption("Every pin is a company [hiring now.]");
    R.focusRect({ x: 520, y: 150, w: 560, h: 440 });
    await R.hold(3.2);
    R.focusRect(null);
    R.caption("Tell Traverse [where to start.]");
    await R.tap(".traverse-dock .map-tour-launch, .map-tour-launch", 0, 1.4, { touch: false });
    await R.focus('[role="dialog"]', 0, { pad: 10 });
    await tag(page, '[role="dialog"] .traverse-choice', "neighbourhood", "hood");
    await R.tap('[data-film="hood"]', 0, 0.9, { touch: false });
    await R.tap('[role="dialog"] button', "shoreditch", 0.8, { touch: false });
    await tag(page, '[role="dialog"] button', "2 km", "range");
    R.caption("Pick a neighbourhood and [how far you’d go.]");
    await R.tap('[data-film="range"]', 0, 0.9, { touch: false });
    await R.hold(1.8);
    R.focusRect(null);
    // The start button sits at the dialog's foot: pressed through the page, with the finger drawn on it.
    const go = await R.need(".traverse-start");
    R.finish().events.push({ type: "tap", t: +(R.clock + 0.12).toFixed(3), x: go.x + go.w / 2, y: Math.min(go.y + go.h / 2, 780) });
    await R.take(async () => {
      await sleep(960);
      await page.evaluate(() => document.querySelector(".traverse-start")?.click());
    }, 3.4);
    await sleep(2500);
    R.caption("It walks you [company to company.]");
    await tag(page, ".map-tour button", "start", "go");
    await R.tap('[data-film="go"]', 0, 3.6, { touch: false });
    await sleep(3000);
    const stop = async () => {
      const r = await union(page, ".company-pin.active, .role-chip", 0, 8, 30);
      R.focusRect(r ?? { x: 380, y: 160, w: 520, h: 440 });
    };
    await stop();
    await R.hold(2.4);
    R.caption("Each stop shows its [newest roles.]");
    R.focusRect(null);
    await tag(page, ".map-tour button", "next", "next");
    await R.tap('[data-film="next"]', 0, 3.4, { touch: false });
    await sleep(3000);
    await stop();
    await R.hold(3.0);
    R.focusRect(null);
    await R.hold(1.0);
    R.finish({ device: "desktop" });
    await browser.close();
  },
};

for (const name of only.length ? only : Object.keys(scenarios)) {
  const started = Date.now();
  await scenarios[name]();
  console.log(`${name}: recorded in ${Math.round((Date.now() - started) / 1000)} s`);
}
