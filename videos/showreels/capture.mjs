// Live product showreels for the landing page's four steps (20 October 2026).
// Drives the real EzJobs product on a local dev server, records device-pixel frames over the
// DevTools screencast, and edits each scene with a virtual camera: every scene logs where the
// action is (a hovered pin, the search field, the tracker) and ffmpeg's zoompan glides between
// those framings with eased pans and push-ins. Output: small looping MP4s and posters.
// Usage: vite --port 5199, then node videos/showreels/capture.mjs [http://localhost:5199] [scene...]
import puppeteer from "puppeteer";
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const base = process.argv[2]?.startsWith("http") ? process.argv[2] : "http://localhost:5199";
const only = process.argv.slice(2).filter((a) => !a.startsWith("http"));
const work = resolve("videos/showreels/.raw");
const out = resolve("design-prototypes/shared/media/reels");
mkdirSync(out, { recursive: true });

const W = 1280,
  H = 800,
  S = 2, // device pixel ratio of the captured frames
  FPS = 30,
  OUT_W = 960,
  OUT_H = 600;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const now = () => Date.now() / 1000;

async function glide(page, from, to, steps = 30) {
  for (let i = 1; i <= steps; i++) {
    const t = i / steps,
      e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
    await page.mouse.move(from.x + (to.x - from.x) * e, from.y + (to.y - from.y) * e);
    await sleep(16);
  }
}
const centreOf = (page, selector) =>
  page.$eval(selector, (el) => {
    const r = el.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
const calm = `.map-attribution,.map-legend{opacity:0!important} *{caret-color:transparent}`;

// Each scene returns camera keys: { t (epoch s), x, y (CSS px centre), z (zoom, 1 = whole screen) }.
const scenes = {
  async globe(page) {
    await page.addStyleTag({
      content: `${calm} .app-header,.filter-toolbar,.results-panel,.map-workspace-nav,.map-hint,.map-controls,.map-location-badge,.reopen-results{opacity:0!important}`,
    });
    await page.waitForSelector(".map-engine.ready", { timeout: 60000 });
    const keys = [{ t: now(), x: 640, y: 400, z: 1 }];
    await sleep(2400);
    keys.push({ t: now(), x: 640, y: 400, z: 1.08 });
    await sleep(3600);
    keys.push({ t: now(), x: 700, y: 420, z: 1.32 });
    await sleep(1500);
    keys.push({ t: now(), x: 720, y: 420, z: 1.4 });
    return keys;
  },
  async hiring(page) {
    await page.addStyleTag({ content: calm });
    await page.waitForSelector(".company-pin", { timeout: 60000 });
    await sleep(1200);
    await page.evaluate(() =>
      window.__ezjobsMap?.easeTo({ zoom: window.__ezjobsMap.getZoom() + 0.7, center: [-0.085, 51.522], duration: 1400 }),
    );
    await sleep(2000);
    const keys = [{ t: now(), x: 820, y: 420, z: 1.25 }];
    const pins = await page.$$eval(".company-pin:not(.cluster)", (els) =>
      els
        .map((el) => el.getBoundingClientRect())
        .filter((r) => r.x > 560 && r.x < 1120 && r.y > 220 && r.y < 640)
        .sort((a, b) => a.x - b.x)
        .filter((_, i, all) => i % Math.max(1, Math.floor(all.length / 4)) === 0)
        .slice(0, 4)
        .map((r) => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 })),
    );
    let at = { x: 820, y: 420 };
    for (const p of pins) {
      keys.push({ t: now() + 0.35, x: p.x, y: p.y + 20, z: 1.7 });
      await glide(page, at, p);
      at = p;
      await sleep(700);
    }
    const cluster = await page.$$eval(".company-pin.cluster", (els) =>
      els
        .map((el) => el.getBoundingClientRect())
        .filter((r) => r.x > 560 && r.x < 980 && r.y > 260 && r.y < 580)
        .map((r) => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 }))[0],
    );
    if (cluster) {
      keys.push({ t: now() + 0.4, x: cluster.x + 60, y: cluster.y + 40, z: 1.45 });
      await glide(page, at, cluster);
      await sleep(250);
      await page.mouse.click(cluster.x, cluster.y);
      await sleep(900);
      const card = await page
        .$eval(".cluster-card", (el) => {
          const r = el.getBoundingClientRect();
          return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
        })
        .catch(() => null);
      const mid = card ? { x: (card.x + cluster.x) / 2, y: (card.y + cluster.y) / 2 } : cluster;
      keys.push({ t: now() + 0.6, x: mid.x, y: mid.y, z: 1.35 });
      await sleep(2600);
      keys.push({ t: now(), x: mid.x, y: mid.y, z: 1.4 });
    }
    return keys;
  },
  async search(page) {
    await page.addStyleTag({ content: calm });
    await page.waitForSelector(".company-card", { timeout: 60000 });
    await sleep(1600);
    const input = 'input[aria-label="Search roles, companies or keywords"]';
    const field = await centreOf(page, input);
    const keys = [{ t: now(), x: 560, y: 260, z: 1.45 }];
    await glide(page, { x: 700, y: 420 }, field);
    await page.click(input);
    keys.push({ t: now() + 0.4, x: field.x - 40, y: field.y + 130, z: 2 });
    await sleep(300);
    await page.type(input, "senior enginer hybrid", { delay: 85 });
    await sleep(600);
    const chips = await centreOf(page, ".search-understood").catch(() => ({ x: 200, y: 380 }));
    keys.push({ t: now() + 0.5, x: chips.x + 40, y: chips.y + 20, z: 2.2 });
    await sleep(2400);
    keys.push({ t: now() + 0.6, x: 520, y: 400, z: 1.35 });
    await sleep(1800);
    keys.push({ t: now(), x: 520, y: 400, z: 1.35 });
    return keys;
  },
  async track(page) {
    await page.addStyleTag({ content: calm });
    await page.evaluate(() => localStorage.setItem("ezjobs.tracker-view", "list"));
    await page.waitForSelector(".company-card", { timeout: 60000 });
    const input = 'input[aria-label="Search roles, companies or keywords"]';
    // On Free only some roles are open; try broader words until the first page holds one.
    let open = null;
    for (const word of ["designer", "product", "engineer", "manager"]) {
      await page.focus(input);
      await page.$eval(input, (el) => el.select());
      await page.keyboard.press("Backspace");
      await page.type(input, word, { delay: 20 });
      await sleep(2400);
      await page.evaluate(() =>
        [...document.querySelectorAll(".results-mode button")].find((b) => /^(Jobs|Roles)/.test(b.textContent))?.click(),
      );
      await sleep(2200);
      open = await page.$(".job-result:not(.is-locked) .job-company-link");
      if (open) break;
    }
    if (!open) throw Error("no open role to prioritise");
    const title = await page.$eval(".job-result:not(.is-locked) h2", (el) => el.textContent);
    const at = await centreOf(page, ".job-result:not(.is-locked) .job-company-link");
    const keys = [{ t: now(), x: at.x + 160, y: at.y + 60, z: 1.7 }];
    await glide(page, { x: 640, y: 420 }, at);
    await open.click();
    await sleep(1300);
    const target = await page.evaluate((t) => {
      const card = [...document.querySelectorAll(".cp-role")].find((c) => c.textContent.includes(t) && !c.querySelector(".locked-title"));
      const b = card?.querySelector(".cp-role-buttons .cp-pick");
      b?.scrollIntoView({ block: "center" });
      const r = b?.getBoundingClientRect();
      return r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null;
    }, title);
    if (target) {
      keys.push({ t: now() + 0.5, x: target.x - 150, y: target.y - 60, z: 1.9 });
      await sleep(400);
      await glide(page, at, target);
      await sleep(300);
      await page.mouse.click(target.x, target.y);
      await sleep(900);
    }
    const nav = await centreOf(page, '.map-workspace-nav a[href="/tracker"]');
    keys.push({ t: now() + 0.5, x: 420, y: 260, z: 1.5 });
    await glide(page, target ?? at, nav);
    await page.mouse.click(nav.x, nav.y);
    keys.push({ t: now() + 0.7, x: 640, y: 400, z: 1.15 });
    await sleep(2400);
    const mb = await page.evaluate(() => {
      const b = [...document.querySelectorAll(".tracker-view-buttons button")].find((x) => x.textContent.includes("Map"));
      const r = b.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    });
    await glide(page, nav, mb);
    await page.mouse.click(mb.x, mb.y);
    keys.push({ t: now() + 0.8, x: 640, y: 420, z: 1.1 });
    await sleep(3000);
    keys.push({ t: now(), x: 660, y: 420, z: 1.18 });
    return keys;
  },
};

/** Device-pixel screencast with timestamps; frames arrive only when the page repaints. */
async function record(page, dir) {
  const client = await page.createCDPSession();
  const frames = [];
  client.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
    const file = `${dir}/f${String(frames.length).padStart(5, "0")}.jpg`;
    writeFileSync(file, Buffer.from(data, "base64"));
    frames.push({ file, t: metadata.timestamp });
    client.send("Page.screencastFrameAck", { sessionId }).catch(() => undefined);
  });
  await client.send("Page.startScreencast", { format: "jpeg", quality: 90, maxWidth: W * S, maxHeight: H * S, everyNthFrame: 1 });
  return async () => {
    await client.send("Page.stopScreencast").catch(() => undefined);
    return frames;
  };
}

/** A piecewise smoothstep through the camera keys, as an ffmpeg expression of output time. */
function track(keys, prop) {
  const T = `(on/${FPS})`;
  let expr = String(keys.at(-1)[prop]);
  for (let i = keys.length - 2; i >= 0; i--) {
    const a = keys[i],
      b = keys[i + 1],
      d = Math.max(0.05, b.t - a.t);
    const s = `clip((${T}-${a.t.toFixed(3)})/${d.toFixed(3)}\\,0\\,1)`;
    const seg = `(${a[prop]}+(${(b[prop] - a[prop]).toFixed(3)})*(${s})*(${s})*(3-2*(${s})))`;
    expr = `if(lt(${T}\\,${b.t.toFixed(3)})\\,${seg}\\,${expr})`;
  }
  return expr;
}

const browser = await puppeteer.launch({
  headless: true,
  args: ["--use-angle=metal", "--enable-gpu-rasterization", "--ignore-gpu-blocklist"],
});
for (const [name, run] of Object.entries(scenes)) {
  if (only.length && !only.includes(name)) continue;
  const dir = `${work}/${name}`;
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  await page.setViewport({ width: W, height: H, deviceScaleFactor: S });
  if (name !== "globe") await page.evaluateOnNewDocument(() => sessionStorage.setItem("ezjobs.globe-intro", "1"));
  // The reels show the product, not the cookie banner: a choice is recorded first (declined).
  await page.evaluateOnNewDocument(() =>
    localStorage.setItem("ezjobs.analytics-consent.v1", JSON.stringify({ version: 1, choice: "declined", at: new Date().toISOString() })),
  );
  await page.goto(`${base}/map`, { waitUntil: "domcontentloaded" });
  const stop = await record(page, dir);
  let keys, frames;
  try {
    keys = await run(page);
    await sleep(400);
  } finally {
    frames = await stop();
    await context.close();
  }
  // Keep the frames from the first camera key on, as a timed image sequence.
  const start = keys[0].t - 0.1;
  const used = frames.filter((f) => f.t >= start);
  const list = used
    .map((f, i) => `file '${f.file}'\nduration ${((used[i + 1]?.t ?? f.t + 1 / FPS) - f.t).toFixed(4)}`)
    .join("\n");
  writeFileSync(`${dir}/list.txt`, `${list}\nfile '${used.at(-1).file}'\n`);
  const rel = keys.map((k) => ({ ...k, t: k.t - used[0].t }));
  const z = track(rel, "z");
  const cx = track(rel, "x"),
    cy = track(rel, "y");
  const x = `max(0\\,min(iw-iw/zoom\\,(${cx})*${S}-iw/zoom/2))`;
  const y = `max(0\\,min(ih-ih/zoom\\,(${cy})*${S}-ih/zoom/2))`;
  const speed = { globe: 1, hiring: 1.1, search: 1.15, track: 1.3 }[name] ?? 1;
  const vf = `fps=${FPS},scale=${W * S}:${H * S},zoompan=z=${z}:x=${x}:y=${y}:d=1:s=${OUT_W}x${OUT_H}:fps=${FPS},setpts=PTS/${speed}`;
  writeFileSync(`${dir}/filter.txt`, vf);
  execFileSync("ffmpeg", [
    "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", `${dir}/list.txt`, "-an",
    "-/filter:v", `${dir}/filter.txt`,
    "-c:v", "libx264", "-preset", "slow", "-crf", "29", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-r", String(FPS),
    `${out}/${name}.mp4`,
  ]);
  execFileSync("ffmpeg", ["-v", "error", "-y", "-sseof", "-1", "-i", `${out}/${name}.mp4`, "-frames:v", "1", "-q:v", "4", `${out}/${name}.jpg`]);
  console.log(`${name}: ${used.length} frames, ${(used.at(-1).t - used[0].t).toFixed(1)}s, ${keys.length} camera keys`);
}
await browser.close();
