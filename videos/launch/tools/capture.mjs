// Records the real EzJobs product for the launch film (11 November 2026).
// Signs in with a disposable administrator account (full access, removed afterwards), drives
// the map, a company, a Top pick and the tracker on a local dev server, and saves device-pixel
// frames with timestamps plus named marks (where things are on screen and when) for encode.mjs.
// Usage, from the repository root with the dev server on 5199 (MapLibre, no Mapbox loads):
//   node --env-file=.env.local videos/launch/tools/capture.mjs [scene...]
import puppeteer from "puppeteer";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const base = "http://127.0.0.1:5199";
const only = process.argv.slice(2);
const work = resolve("videos/launch/.raw");
const W = 1600,
  H = 900,
  S = 2;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const now = () => Date.now() / 1000;
const url = process.env.SUPABASE_URL,
  key = process.env.SUPABASE_SECRET_KEY;
const checkProject = () => {
  const ref = readFileSync("supabase/.temp/project-ref", "utf8").trim();
  if (!key || !/^[a-z0-9]{20}$/.test(ref) || url !== `https://${ref}.supabase.co`) throw Error("Verify the linked project and capture configuration.");
};
const api = async (path, method = "GET", body) => {
  const r = await fetch(url + path, { method, redirect: "error", headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: body && JSON.stringify(body) });
  if (!r.ok) throw Error(`Capture account request failed with HTTP ${r.status}`);
  if (method === "POST") return r.json();
};
const sql = (q) => {
  checkProject();
  execFileSync("supabase", ["db", "query", "--linked", q], { stdio: "ignore" });
};

const email = `hello-${randomUUID()}@ezjobs-film.invalid`,
  password = randomUUID();
let accountId, browser;
const CLEAN = `body.film-clean :is(.app-header,.results-panel,.map-controls,.map-legend,.traverse-dock,.tour-dock,[class*="traverse"]){opacity:0!important;pointer-events:none}
  :is(.app-header,.results-panel,.map-controls,.map-legend){transition:opacity .7s ease}
  .avatar-plan,.map-attribution{display:none!important} *{caret-color:transparent}`;

async function record(page, dir) {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const client = await page.createCDPSession();
  const frames = [];
  client.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
    const file = `${dir}/f${String(frames.length).padStart(5, "0")}.jpg`;
    writeFileSync(file, Buffer.from(data, "base64"));
    frames.push({ file, t: metadata.timestamp });
    client.send("Page.screencastFrameAck", { sessionId }).catch(() => undefined);
  });
  await client.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: W * S, maxHeight: H * S, everyNthFrame: 1 });
  return async () => {
    await client.send("Page.stopScreencast").catch(() => undefined);
    await client.detach().catch(() => undefined);
    return frames;
  };
}
const rectOf = (page, selector) =>
  page.$eval(selector, (el) => {
    const r = el.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height };
  });
async function glideClick(page, from, to, steps = 26) {
  for (let i = 1; i <= steps; i++) {
    const t = i / steps,
      e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
    await page.mouse.move(from.x + (to.x - from.x) * e, from.y + (to.y - from.y) * e);
    await sleep(16);
  }
  await sleep(160);
  await page.mouse.click(to.x, to.y);
}

// Each scene returns { marks: [{ name, t, x, y, w?, h? }] }: page-pixel positions at a moment.
const scenes = {
  /** The product map from space down to London, chrome arriving once the city is there. */
  async dive(page, marks) {
    await page.evaluate(() => document.body.classList.add("film-clean"));
    const city = await page.evaluate(() => {
      const m = window.__ezjobsMap;
      const c = m.getCenter();
      const cam = { center: [c.lng, c.lat], zoom: m.getZoom() };
      return cam;
    });
    // Warm the tile cache along the descent so no zoom level is still loading while recorded.
    for (const z of [3, 4, 5, 6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10, 10.5, 11, 11.5, 12, city.zoom]) {
      await page.evaluate(
        (cam, z) =>
          new Promise((done) => {
            const m = window.__ezjobsMap;
            const t = setTimeout(done, 6000);
            m.once("idle", () => {
              clearTimeout(t);
              done();
            });
            m.jumpTo({ center: cam.center, zoom: z });
          }),
        city,
        z,
      );
    }
    await page.evaluate((cam) => window.__ezjobsMap.jumpTo({ center: [cam.center[0] - 34, 30], zoom: 1.55, pitch: 0, bearing: 0 }), city);
    await sleep(1500);
    marks.push({ name: "start", t: now() });
    await page.evaluate(() => {
      const m = window.__ezjobsMap;
      const c = m.getCenter();
      m.easeTo({ center: [c.lng + 16, 32], duration: 3600, easing: (t) => t });
    });
    await sleep(3600);
    marks.push({ name: "dive", t: now() });
    await page.evaluate((cam) => window.__ezjobsMap.flyTo({ center: cam.center, zoom: cam.zoom, duration: 4400, curve: 1.42, essential: true }), city);
    await sleep(4300);
    marks.push({ name: "arrive", t: now() });
    await page.evaluate(() => document.body.classList.remove("film-clean"));
    await sleep(3200);
    marks.push({ name: "end", t: now() });
  },
  /** Pick a company on the map: the camera comes down to its street and its roles fan out. */
  async company(page, marks) {
    const closer = () =>
      page.evaluate(() => {
        const m = window.__ezjobsMap;
        m.easeTo({ zoom: m.getZoom() + 0.9, center: [-0.088, 51.5225], duration: 2600 });
      });
    // Rehearsal (not used in the film): find a group of companies that holds a name people know.
    const home = await page.evaluate(() => {
      const m = window.__ezjobsMap;
      const c = m.getCenter();
      return { center: [c.lng, c.lat], zoom: m.getZoom() };
    });
    await closer();
    await sleep(3600);
    const want = ["Wise", "Monzo", "OpenAI", "Spotify", "Stripe", "Deliveroo", "Anthropic", "Synthesia", "Wayve", "ElevenLabs", "Notion", "Figma", "Canva", "Faculty", "Tide", "Teya", "Lovable", "Trainline", "GoCardless", "Snyk", "Roku"];
    const keys = await page.$$eval(".company-pin.stack, .company-pin.cluster", (els) =>
      els
        .map((el) => ({ key: el.dataset.clusterKey, r: el.getBoundingClientRect() }))
        .filter((p) => p.key && p.r.x > 620 && p.r.x < 1200 && p.r.y > 230 && p.r.y < 680)
        .map((p) => p.key),
    );
    let chosen = null;
    for (const key of keys) {
      const spot = await rectOf(page, `[data-cluster-key="${key}"]`).catch(() => null);
      if (!spot) continue;
      await page.mouse.click(spot.x, spot.y);
      await sleep(900);
      const members = await page.$$eval(".bloom-pin:not([data-locked])", (els) => els.map((el) => el.getAttribute("aria-label") ?? ""));
      await page.keyboard.press("Escape");
      await sleep(500);
      const hit = want
        .map((w) => members.find((m) => m.includes(`Explore ${w},`) && Number(/(\d+) roles/.exec(m)?.[1] ?? 0) >= 4))
        .find(Boolean);
      if (hit && (!chosen || want.findIndex((w) => hit.includes(w)) < want.findIndex((w) => chosen.label.includes(w)))) chosen = { key, label: hit, members };
    }
    if (!chosen) throw Error("no group with a known company to open");
    console.log("company:", chosen.label, "| group:", chosen.members.join(" ; "));
    await page.evaluate((v) => window.__ezjobsMap.jumpTo(v), home);
    await sleep(2500);

    marks.push({ name: "start", t: now() });
    await sleep(500);
    // Walk in a little closer, towards the busiest streets.
    await closer();
    await sleep(3500);
    marks.push({ name: "closer", t: now() });
    const group = await rectOf(page, `[data-cluster-key="${chosen.key}"]`);
    marks.push({ name: "group", t: now(), ...group });
    await sleep(700);
    await glideClick(page, { x: 1300, y: 820 }, group);
    marks.push({ name: "open-group", t: now(), ...group });
    await sleep(1700);
    const member = await page.evaluate((label) => {
      const el = [...document.querySelectorAll(".bloom-pin")].find((b) => b.getAttribute("aria-label") === label);
      const r = el?.getBoundingClientRect();
      return r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 - 8, w: r.width, h: r.height } : null;
    }, chosen.label);
    if (!member) throw Error("the company left its group");
    marks.push({ name: "pin", t: now(), ...member, company: chosen.label });
    await sleep(500);
    await glideClick(page, group, member);
    marks.push({ name: "click", t: now(), ...member, company: chosen.label });
    await sleep(3800);
    const pin = await rectOf(page, ".company-pin.active").catch(() => null);
    if (pin) marks.push({ name: "pin-after", t: now(), ...pin });
    const sheet = await rectOf(page, ".company-sheet").catch(() => null);
    if (sheet) marks.push({ name: "sheet", t: now(), ...sheet });
    const orbit = await rectOf(page, ".role-orbit").catch(() => null);
    if (orbit) marks.push({ name: "orbit", t: now(), ...orbit });
    await sleep(1200);
    marks.push({ name: "end", t: now() });
  },
  /** Make one of its roles a Top pick. */
  async pick(page, marks) {
    marks.push({ name: "start", t: now() });
    await page.evaluate(() => {
      const card = [...document.querySelectorAll(".cp-role")].find((c) => !c.querySelector(".locked-title") && c.querySelector(".cp-role-buttons .cp-pick"));
      card?.setAttribute("data-film", "role");
      card?.scrollIntoView({ block: "center", behavior: "instant" });
    });
    await sleep(900);
    const target = await page.evaluate(() => {
      const card = document.querySelector('.cp-role[data-film="role"]');
      const b = card?.querySelector(".cp-role-buttons .cp-pick");
      const r = b?.getBoundingClientRect(),
        c = card?.getBoundingClientRect();
      return r ? { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height, card: { x: c.x + c.width / 2, y: c.y + c.height / 2, w: c.width, h: c.height }, title: card.querySelector(".cp-role-title")?.textContent } : null;
    });
    if (!target) throw Error("no role to prioritise");
    marks.push({ name: "card", t: now(), ...target.card, title: target.title });
    marks.push({ name: "button", t: now(), x: target.x, y: target.y, w: target.w, h: target.h });
    await sleep(1400);
    await glideClick(page, { x: 700, y: 760 }, target);
    marks.push({ name: "click", t: now(), x: target.x, y: target.y });
    await sleep(2200);
    marks.push({ name: "end", t: now() });
  },
  /** The tracker rises over the map; the role moves from Prioritised to Applied. */
  async tracker(page, marks) {
    marks.push({ name: "start", t: now() });
    const nav = await rectOf(page, '.map-workspace-nav a[href="/tracker"]');
    marks.push({ name: "nav", t: now(), ...nav });
    await sleep(900);
    await glideClick(page, { x: 900, y: 500 }, nav);
    marks.push({ name: "open", t: now(), ...nav });
    await sleep(2600);
    await page.evaluate(() => [...document.querySelectorAll(".tracker-view-buttons button")].find((x) => x.textContent.includes("Board"))?.click());
    await sleep(1600);
    marks.push({ name: "board", t: now() });
    const card = await rectOf(page, ".tracker-board-card").catch(() => null);
    const applied = await rectOf(page, '.tracker-board-column[data-stage="Applied"]').catch(() => null);
    if (card && applied) {
      marks.push({ name: "card", t: now(), ...card });
      marks.push({ name: "applied", t: now(), ...applied });
      await sleep(1200);
      // Grab the card by its header row (the company line); its title is a button and keeps its click.
      const from = await page.evaluate(() => {
        const head = document.querySelector(".tracker-board-card > div:first-child");
        if (!head) return null;
        const r = head.getBoundingClientRect();
        return { x: r.left + r.width * 0.55, y: r.top + r.height / 2 };
      });
      if (!from) throw Error("no place to grab the card");
      const to = { x: applied.x, y: Math.min(applied.y, card.y + 30) };
      await page.mouse.move(from.x, from.y);
      await sleep(200);
      await page.mouse.down();
      marks.push({ name: "grab", t: now(), ...from });
      for (let i = 1; i <= 40; i++) {
        const t = i / 40,
          e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
        await page.mouse.move(from.x + (to.x - from.x) * e, from.y + (to.y - from.y) * e + Math.sin(Math.PI * t) * -24);
        await sleep(20);
      }
      await sleep(260);
      await page.mouse.up();
      marks.push({ name: "drop", t: now(), ...to });
    }
    await sleep(2600);
    marks.push({ name: "end", t: now() });
  },
  /** The next city, from the city menu. */
  async manchester(page, marks) {
    await page.evaluate(() => document.querySelector('.map-workspace-nav a[href="/map"]')?.click());
    await sleep(1800);
    await page.keyboard.press("Escape");
    await sleep(900);
    marks.push({ name: "start", t: now() });
    const chip = await rectOf(page, ".location-select");
    marks.push({ name: "chip", t: now(), ...chip });
    await sleep(700);
    await glideClick(page, { x: 800, y: 420 }, chip);
    await sleep(900);
    const item = await page.evaluate(() => {
      const el = [...document.querySelectorAll('[role="menuitem"]')].find((m) => m.textContent.includes("Manchester"));
      const r = el?.getBoundingClientRect();
      return r ? { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height } : null;
    });
    if (!item) throw Error("Manchester is not in the city menu");
    marks.push({ name: "item", t: now(), ...item });
    await sleep(700);
    await glideClick(page, chip, item);
    marks.push({ name: "switch", t: now(), ...item });
    await sleep(5200);
    marks.push({ name: "end", t: now() });
  },
};

try {
  checkProject();
  const user = await api("/auth/v1/admin/users", "POST", { email, password, email_confirm: true });
  if (user?.email !== email || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(user.id)) throw Error("Could not verify the temporary account.");
  accountId = user.id;
  sql(`insert into ezjobs.admins(email) values ('${email}')`);
  browser = await puppeteer.launch({ headless: true, args: ["--use-angle=metal", "--enable-gpu-rasterization", "--ignore-gpu-blocklist"] });
  const page = await browser.newPage();
  await page.setViewport({ width: W, height: H, deviceScaleFactor: S });
  await page.evaluateOnNewDocument(() => {
    localStorage.setItem("ezjobs.analytics-consent.v1", JSON.stringify({ version: 1, choice: "declined", at: new Date().toISOString() }));
    localStorage.setItem("ezjobs.tracker-view", "list");
    sessionStorage.setItem("ezjobs.globe-intro", "1");
  });
  await page.goto(`${base}/login`, { waitUntil: "networkidle2" });
  if (new URL(page.url()).origin !== base) throw Error("Capture login must stay on the local server.");
  await page.type('input[type="email"]', email);
  await page.type('input[type="password"]', password);
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => location.pathname === "/map", { timeout: 60000 });
  await page.waitForSelector(".map-engine.ready", { timeout: 60000 });
  await page.waitForSelector(".company-pin", { timeout: 60000 });
  await page.addStyleTag({ content: CLEAN });
  // Let the map settle and the logos arrive before anything is recorded.
  await sleep(14000);
  for (const [name, run] of Object.entries(scenes)) {
    if (only.length && !only.includes(name)) {
      // Later scenes need the state earlier ones leave behind, so they still run, unrecorded.
      await run(page, []).catch((e) => console.log(`${name} (unrecorded): ${e.message}`));
      continue;
    }
    const dir = `${work}/${name}`;
    const stop = await record(page, dir);
    const marks = [];
    let frames;
    try {
      await run(page, marks);
      await sleep(300);
    } finally {
      frames = await stop();
    }
    writeFileSync(`${dir}/scene.json`, JSON.stringify({ W, H, S, frames, marks }, null, 1));
    console.log(`${name}: ${frames.length} frames, ${(frames.at(-1).t - frames[0].t).toFixed(1)}s, marks ${marks.map((m) => m.name).join(",")}`);
  }
} finally {
  await browser?.close().catch(() => console.error("Could not close the capture browser."));
  if (accountId) {
    try {
      sql(`delete from ezjobs.admins where email = '${email}'`);
    } finally {
      await api(`/auth/v1/admin/users/${accountId}`, "DELETE", { should_soft_delete: false });
    }
  }
}
