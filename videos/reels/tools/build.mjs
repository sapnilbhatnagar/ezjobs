// Writes the five marketing reels (1080 x 1920, 30 fps) as HyperFrames compositions, reels/<name>.html,
// from one small kit: views onto the real phone captures (tools/capture.mjs), a camera inside each
// view, titles, a finger, an outline and the end card. Cuts sit on the bars of the launch film's
// music (139 BPM, a bar is 1.724 s) and the mark lands on its final hit.
// Usage, from the repository root: node videos/reels/tools/build.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve("videos/reels");
mkdirSync(`${root}/reels`, { recursive: true });
const W = 1080,
  H = 1920,
  BAR = 1.724;
// Where each bundled effect peaks, so it lands one frame after its picture.
const SFX = { pop: [0.119, 0.72], "pop-b": [0.106, 0.65], "pop-c": [0.132, 0.8], click: [0.072, 0.37], "whoosh-short": [0.162, 0.57], "whoosh-cinematic": [2.5, 5.54], "impact-bass-1": [0.073, 2.12], "riser-tail": [2.2, 2.3] };
const GAIN = 0.84; // brings the mix to about -14.4 LUFS
const PHONE = 1000 / 390; // a phone capture across the framed view, canvas px per CSS px
const BLEED = W / 390;
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

function reel(name, { hit, music, line = "Every company hiring, on one map." }) {
  const length = +(hit + 3.3).toFixed(3);
  const views = [],
    extra = [],
    audio = [],
    js = [];
  let track = 1,
    uid = 0;
  const r = (n) => +n.toFixed(3);
  const api = {
    hit,
    length,
    /** A window onto captures. `unit` is media px per coordinate unit (3 for phone captures). */
    view(id, { x = 40, y = 640, w = 1000, h = 1280, radius = 56, unit = 3, mw = 1170, open = false, card = false } = {}) {
      const v = { id, x, y, w, h, radius, unit, mw, open, card, media: [] };
      views.push(v);
      return v;
    },
    media(v, src, start, dur, { video = false, from = 0 } = {}) {
      const id = `${v.id}-m${v.media.length + 1}`;
      const attrs = `id="${id}" class="clip" src="assets/${src}" data-start="${r(start)}" data-duration="${r(dur)}" data-track-index="${track++}" style="width:${v.mw}px"`;
      v.media.push(video ? `<video ${attrs}${from ? ` data-media-start="${from}"` : ""} muted playsinline></video>` : `<img ${attrs} alt="" />`);
    },
    /** Put the point (fx, fy) of the capture at canvas (cx, cy), at z canvas px per unit. */
    cam(v, t, { z = PHONE, fx = 195, fy = 0, cx = 540, cy = v.y }, d = 0, ease = "power2.inOut") {
      const vars = `{ x: ${r(cx - v.x - fx * z)}, y: ${r(cy - v.y - fy * z)}, scale: ${r(z / v.unit)}`;
      // Starting states are set outright: a zero-length set at 0 does not paint on frame 0.
      js.push(d ? `tl.to("#${v.id}-cam", ${vars}, duration: ${d}, ease: "${ease}" }, ${r(t)});` : t === 0 ? `gsap.set("#${v.id}-cam", ${vars} });` : `tl.set("#${v.id}-cam", ${vars} }, ${r(t)});`);
    },
    show(v, t, from = "bottom") {
      const start = from === "bottom" ? "y: 420, scale: 0.96" : from === "right" ? "x: 1100" : "scale: 1.04";
      js.push(`tl.fromTo("#${v.id}", { opacity: ${from === "cut" ? 0 : 1}, ${start} }, { opacity: 1, x: 0, y: 0, scale: 1, duration: ${from === "cut" ? 0.3 : 0.62}, ease: "expo.out", immediateRender: false }, ${r(t)});`);
    },
    hide(v, t, to = "left") {
      js.push(to === "left" ? `tl.to("#${v.id}", { x: -1100, duration: 0.42, ease: "power3.in" }, ${r(t)});` : `tl.to("#${v.id}", { opacity: 0, duration: 0.25, ease: "power2.in" }, ${r(t)});`);
      js.push(`tl.set("#${v.id}", { opacity: 0 }, ${r(t + 0.45)});`);
    },
    /** Lines separated by "|"; [words] sit on the cyan band; a line starting with "~" is the small one. */
    title(text, tIn, tOut, { top = 278, size = 100 } = {}) {
      const id = `t${++uid}`;
      // The longest big line must fit 768 px (about half an em a character at this weight).
      const longest = Math.max(...text.split("|").filter((l) => !l.trim().startsWith("~")).map((l) => l.replace(/[[\]]/g, "").trim().length + (l.includes("[") ? 1.2 : 0)));
      size = Math.min(size, Math.floor(744 / (0.5 * longest)));
      const lines = text.split("|").map((raw) => {
        const small = raw.trim().startsWith("~");
        const parts = raw.trim().replace(/^~/, "").split(/(\[[^\]]+\])/).filter(Boolean);
        const words = parts
          .map((part) => {
            const hl = part.startsWith("[");
            const ws = part.replace(/[[\]]/g, "").trim().split(/\s+/).map((w) => `<span class="w">${esc(w)}</span>`).join(" ");
            return hl ? `<span class="hl">${ws}</span>` : ws;
          })
          .join(" ");
        return `<span class="line${small ? " small" : ""}"${small ? "" : ` style="font-size:${size}px"`}>${words}</span>`;
      });
      extra.push(`<div id="${id}" class="title${tIn === 0 ? " open" : ""}" style="top:${top}px">${lines.join("")}</div>`);
      if (tIn !== 0)
        js.push(
          `tl.fromTo("#${id}", { opacity: 0, scale: 0.94 }, { opacity: 1, scale: 1, duration: 0.4, ease: "expo.out", immediateRender: false }, ${r(tIn)});`,
          `tl.fromTo("#${id} .w", { opacity: 0, filter: "blur(8px)" }, { opacity: 1, filter: "blur(0px)", duration: 0.14, ease: "power2.out", stagger: 0.055, immediateRender: false }, ${r(tIn + 0.06)});`,
        );
      if (tOut) js.push(`tl.to("#${id}", { opacity: 0, filter: "blur(8px)", duration: 0.18, ease: "power2.in" }, ${r(tOut)});`);
    },
    /** A finger on the glass: appears at (x, y), travels, lifts. */
    finger(tDown, x0, y0, tMove, d, x1, y1, tUp) {
      const id = `f${++uid}`;
      extra.push(`<div id="${id}" class="finger"></div>`);
      js.push(
        `gsap.set("#${id}", { x: ${r(x0)}, y: ${r(y0)}, scale: 1.5 });`,
        `tl.to("#${id}", { opacity: 1, scale: 1, duration: 0.22, ease: "power2.out" }, ${r(tDown)});`,
        `tl.to("#${id}", { x: ${r(x1)}, y: ${r(y1)}, duration: ${r(d)}, ease: "power1.inOut" }, ${r(tMove)});`,
        `tl.to("#${id}", { opacity: 0, scale: 1.4, duration: 0.2, ease: "power2.in" }, ${r(tUp)});`,
      );
    },
    /** A cyan outline drawn round one real control. */
    outline(t0, t1, x, y, w, h, radius = 30) {
      const id = `o${++uid}`;
      extra.push(`<div id="${id}" class="outline" style="border-radius:${radius}px"></div>`);
      js.push(
        `gsap.set("#${id}", { x: ${r(x)}, y: ${r(y)}, width: ${r(w)}, height: ${r(h)} });`,
        `tl.fromTo("#${id}", { opacity: 0, scale: 1.08 }, { opacity: 1, scale: 1, duration: 0.32, ease: "expo.out", immediateRender: false }, ${r(t0)});`,
        `tl.to("#${id}", { opacity: 0, duration: 0.16, ease: "power2.in" }, ${r(t1)});`,
      );
    },
    ring(t, x, y) {
      const id = `r${++uid}`;
      extra.push(`<div id="${id}" class="ring"></div>`);
      js.push(`gsap.set("#${id}", { x: ${r(x)}, y: ${r(y)} });`, `tl.fromTo("#${id}", { scale: 0.25, opacity: 1, borderWidth: 14 }, { scale: 1.9, opacity: 0, borderWidth: 3, duration: 0.5, ease: "power2.out", immediateRender: false }, ${r(t + 0.02)});`);
    },
    sfx(file, t, volume = 0.5) {
      const [peak, len] = SFX[file];
      audio.push(`<audio id="s${++uid}" class="clip" src="assets/sfx/${file}.mp3" data-start="${r(Math.max(0, t + 1 / 30 - peak))}" data-duration="${len}" data-track-index="${40 + (uid % 4)}" data-volume="${r(volume * GAIN)}"></audio>`);
    },
    js: (code) => js.push(code),
    done() {
      // The end card: an iris opens to white, the mark lands on the music's last hit, then the name and the address.
      const t = hit;
      extra.push(
        `<div id="end"><img id="e-mark" src="assets/ezjobs-mark.svg" alt="" /><div id="e-word">ezjobs<b>.</b></div><div id="e-line">${esc(line)}</div><div id="e-cta">Explore free at <b>ezjobs.company</b></div><div id="e-shot"><img id="e-map" class="clip" src="assets/map.jpg" data-start="${r(t - 0.42)}" data-duration="${r(length - t + 0.42)}" data-track-index="38" alt="" /></div></div>`,
      );
      js.push(
        `tl.set("#end", { opacity: 1 }, ${r(t - 0.42)});`,
        `tl.fromTo("#end", { clipPath: "circle(0px at 504px 560px)" }, { clipPath: "circle(2100px at 504px 560px)", duration: 0.42, ease: "power2.in", immediateRender: false }, ${r(t - 0.42)});`,
        `tl.fromTo("#e-mark", { scale: 0.3, opacity: 0, rotation: -14 }, { scale: 1, opacity: 1, rotation: 0, duration: 0.6, ease: "back.out(1.9)", immediateRender: false }, ${r(t)});`,
        `tl.fromTo("#e-word", { clipPath: "inset(-20px 100% -40px -10px)", x: -30 }, { clipPath: "inset(-20px -10px -40px -10px)", x: 0, duration: 0.5, ease: "power3.out", immediateRender: false }, ${r(t + 0.3)});`,
        `tl.fromTo("#e-line", { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.4, ease: "expo.out", immediateRender: false }, ${r(t + 0.72)});`,
        `tl.fromTo("#e-shot", { opacity: 0, y: 360 }, { opacity: 1, y: 0, duration: 0.8, ease: "expo.out", immediateRender: false }, ${r(t + 0.45)});`,
        `tl.fromTo("#e-cta", { opacity: 0, scale: 0.88 }, { opacity: 1, scale: 1, duration: 0.5, ease: "back.out(1.6)", immediateRender: false }, ${r(t + 1.05)});`,
      );
      api.sfx("riser-tail", t, 0.26);
      api.sfx("impact-bass-1", t, 0.5);
      api.sfx("pop", t + 1.05, 0.4);
      const viewHtml = views
        .map(
          (v) =>
            `<div id="${v.id}" class="view${v.open ? " open" : ""}" style="left:${v.x}px;top:${v.y}px;width:${v.w}px;height:${v.h}px;border-radius:${v.card ? `${v.radius}px` : `${v.radius}px ${v.radius}px 0 0`}${v.radius ? ";box-shadow:0 0 0 1px rgba(29,29,31,.08),0 30px 80px rgba(29,29,31,.22)" : ""}"><div id="${v.id}-cam" class="cam">${v.media.join("")}</div></div>`,
        )
        .join("\n      ");
      const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=${W}, height=${H}" />
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.14.2/dist/gsap.min.js"></script>
    <style>
      @font-face { font-family: "Google Sans Flex"; src: url("assets/google-sans-flex-latin.woff2") format("woff2"); font-weight: 100 1000; font-display: block; }
      html, body { margin: 0; width: ${W}px; height: ${H}px; overflow: hidden; background: #f5f5f7; }
      #root { position: relative; width: ${W}px; height: ${H}px; overflow: hidden; background: #f5f5f7; font-family: "Google Sans Flex", sans-serif; color: #1d1d1f; }
      .view { position: absolute; overflow: hidden; background: #ffffff; opacity: 0; }
      .view.open, .title.open, .title.open .w { opacity: 1; }
      .cam { position: absolute; left: 0; top: 0; transform-origin: 0 0; }
      .cam > * { position: absolute; left: 0; top: 0; display: block; }
      .title { position: absolute; left: 92px; opacity: 0; display: grid; gap: 2px; padding: 26px 34px 30px; border-radius: 36px; background: #ffffff; box-shadow: 0 0 0 1px rgba(29,29,31,.06), 0 22px 60px rgba(29,29,31,.2); transform-origin: 0% 50%; z-index: 20; }
      .line { display: block; font-weight: 680; line-height: 1.08; letter-spacing: -0.035em; white-space: nowrap; }
      .line.small { margin-top: 12px; font-size: 40px; font-weight: 540; letter-spacing: -0.015em; line-height: 1.22; color: #48484d; white-space: normal; max-width: 744px; }
      .w { display: inline-block; opacity: 0; }
      .hl { display: inline-block; padding: 0 16px 6px; margin: 0 -6px; border-radius: 18px; background: #22d3ee; }
      .finger { position: absolute; left: -52px; top: -52px; width: 104px; height: 104px; border-radius: 50%; background: rgba(29,29,31,.2); border: 4px solid rgba(255,255,255,.92); box-shadow: 0 10px 30px rgba(29,29,31,.28); box-sizing: border-box; z-index: 30; opacity: 0; }
      .outline { position: absolute; left: 0; top: 0; border: 7px solid #22d3ee; box-sizing: border-box; box-shadow: 0 0 0 10px rgba(34,211,238,.22); z-index: 25; opacity: 0; }
      .ring { position: absolute; left: -80px; top: -80px; width: 160px; height: 160px; border-radius: 50%; border: 10px solid #22d3ee; box-sizing: border-box; z-index: 26; opacity: 0; }
      /* The end card sits inside the band every platform keeps clear: x 120 to 888, y 288 to 840. */
      #end { position: absolute; inset: 0; background: #ffffff; z-index: 40; opacity: 0; }
      #e-mark { position: absolute; left: 404px; top: 296px; width: 200px; height: 200px; opacity: 0; }
      #e-word { position: absolute; left: 200px; width: 608px; top: 498px; text-align: center; font-size: 150px; font-weight: 700; letter-spacing: -0.06em; line-height: 1; }
      #e-word b { color: #22d3ee; font-weight: 700; }
      #e-line { position: absolute; left: 124px; width: 760px; top: 664px; text-align: center; font-size: 38px; font-weight: 540; letter-spacing: -0.012em; line-height: 1.2; color: #48484d; opacity: 0; }
      #e-cta { position: absolute; left: 144px; width: 720px; top: 728px; height: 104px; border-radius: 52px; background: #22d3ee; color: #1d1d1f; display: flex; align-items: center; justify-content: center; gap: 12px; font-size: 42px; font-weight: 600; letter-spacing: -0.02em; box-shadow: 0 16px 40px rgba(34,211,238,.4); opacity: 0; }
      #e-cta b { font-weight: 720; }
      #e-shot { position: absolute; left: 40px; top: 1000px; width: 1000px; height: 920px; border-radius: 56px 56px 0 0; overflow: hidden; box-shadow: 0 0 0 1px rgba(29,29,31,.08), 0 30px 80px rgba(29,29,31,.22); opacity: 0; }
      #e-map { position: absolute; left: 0; top: -420px; width: 1000px; display: block; }
    </style>
  </head>
  <body>
    <!-- EzJobs reel "${name}" (written by tools/build.mjs; edit the spec there). The product on screen is the
         real phone companion, captured by tools/capture.mjs on 16 November 2026. -->
    <div id="root" data-composition-id="main" data-start="0" data-duration="${length}" data-width="${W}" data-height="${H}">
      ${viewHtml}
      ${extra.join("\n      ")}
      <audio id="music" class="clip" src="assets/${music}" data-start="0" data-duration="${length}" data-track-index="39" data-volume="${r(0.7 * GAIN)}" data-fade-in="0.08" data-fade-out="0.9"></audio>
      ${audio.join("\n      ")}
    </div>
    <script>
      const tl = gsap.timeline({ paused: true });
      ${js.join("\n      ")}
      window.__timelines["main"] = tl;
    </script>
  </body>
</html>
`;
      writeFileSync(`${root}/reels/${name}.html`, html);
      console.log(`${name}: ${length}s, hit at ${hit}`);
    },
  };
  return api;
}
const B = (n) => +(n * BAR).toFixed(3);

// ---------------------------------------------------------------- 1. The map
{
  const R = reel("map", { hit: 14.43, music: "music-a.mp3" });
  const bg = R.view("bg", { x: 0, y: 0, w: W, h: H, radius: 0, open: true });
  R.media(bg, "map.jpg", 0, B(2));
  R.cam(bg, 0, { z: 3.2, fx: 195, fy: 500, cy: 1090 });
  R.cam(bg, 0.02, { z: 3.7, fx: 205, fy: 470, cy: 1090 }, B(2), "sine.inOut");
  R.title("Still scrolling|[job boards?]", 0, B(1) - 0.06, { size: 98 });
  R.title("See who’s hiring|[on a map.]", B(1) + 0.06, B(2) - 0.14, { size: 92 });
  R.sfx("pop-b", B(1) + 0.06, 0.4);
  // The dive: the launch film's real globe-to-London flight, centre cut for the tall frame.
  const dive = R.view("dive", { x: 0, y: 0, w: W, h: H, radius: 0, unit: 1, mw: 1920 });
  R.media(dive, "dive.mp4", B(2), B(2), { video: true, from: 3.55 });
  R.cam(dive, 0, { z: H / 1080, fx: 960, fy: 540, cy: 960 });
  R.js(`tl.set("#dive", { opacity: 1 }, ${B(2)});`, `tl.set("#bg", { opacity: 0 }, ${B(2)});`);
  R.title("Fly to your city.|[Meet who’s hiring.]", B(2) + 0.3, B(4) - 0.2, { size: 80 });
  R.sfx("whoosh-cinematic", B(2) + 1.1, 0.4);
  // The phone: the map, then the list pulled up under a thumb.
  const ph = R.view("ph");
  R.media(ph, "pull.mp4", B(4), B(2), { video: true });
  R.cam(ph, 0, { fy: 844, cy: 2000 });
  R.js(`tl.set("#dive", { opacity: 0 }, ${B(4) + 0.3});`);
  R.show(ph, B(4));
  R.sfx("whoosh-short", B(4) + 0.1, 0.34);
  const grab = B(4) + 0.9; // the drag starts 0.9 s into pull.mp4 and takes 27 frames
  R.cam(ph, grab, { fy: 0, cy: 640 }, 0.9, "power1.inOut");
  R.finger(grab - 0.3, 540, 2000 - (844 - 659) * PHONE, grab, 0.9, 540, 640 + 95 * PHONE, grab + 1.05);
  R.sfx("click", grab, 0.5);
  R.sfx("pop", grab + 0.95, 0.5);
  R.title("[1,643 roles.]|328 companies.|~Live, posted in the last 21 days.", B(4) + 0.25, B(6) - 0.2, { size: 88 });
  // A company and its newest roles.
  const co = R.view("co");
  R.media(co, "company.jpg", B(6), B(2) + 0.7);
  R.cam(co, 0, { fy: 0, cy: 640 });
  R.hide(ph, B(6) - 0.1);
  R.show(co, B(6), "right");
  R.sfx("whoosh-short", B(6) + 0.08, 0.34);
  R.cam(co, B(6) + 1.1, { z: 2.9, fx: 195, fy: 400, cy: 1010 }, 0.7);
  R.sfx("pop-c", B(6) + 1.75, 0.4);
  R.title("Open a company.|[Newest roles first.]", B(6) + 0.25, R.hit - 0.5, { size: 86 });
  R.done();
}

// ---------------------------------------------------------------- 2. Swipe
{
  const R = reel("swipe", { hit: 10.98, music: "music-b.mp3", line: "Shortlist with a swipe. Track it on the web." });
  const Z = 2.65;
  const ph = R.view("ph", { open: true });
  R.media(ph, "swipe-right.mp4", 0, 2.55, { video: true });
  R.media(ph, "after-apply.jpg", 2.55, B(2) - 2.55);
  R.cam(ph, 0, { z: Z, fx: 195, fy: 434, cy: 980 });
  R.title("Swipe right|[to apply.]", 0, B(2) - 0.16, { size: 104 });
  const y1 = 980 + (425 - 434) * Z;
  R.finger(0.55, 540 + (178 - 195) * Z, y1, 0.9, 0.84, 540 + (346 - 195) * Z, y1, 2.4);
  R.sfx("click", 0.9, 0.45);
  R.sfx("pop", 1.72, 0.45);
  // Released: the role is in the tracker, and the product says so.
  R.cam(ph, 2.55, { z: 2.72, fx: 195, fy: 440, cy: 980 }, 0.6, "expo.out");
  R.ring(2.55, 540 + (310 - 195) * Z, 980 + (486 - 434) * Z);
  R.sfx("pop-b", 2.55, 0.6);
  // Left, for later.
  R.media(ph, "swipe-left.mp4", B(2), 2.55, { video: true });
  R.media(ph, "after-later.jpg", B(2) + 2.55, B(2) - 2.55 + 0.4);
  R.cam(ph, B(2), { z: Z, fx: 195, fy: 492, cy: 980 }, 0.4, "expo.out");
  R.sfx("whoosh-short", B(2) + 0.05, 0.3);
  R.title("Swipe left|[for later.]", B(2) + 0.1, B(4) - 0.16, { size: 104 });
  const y2 = 980 + (483 - 492) * Z;
  R.finger(B(2) + 0.55, 540 + (212 - 195) * Z, y2, B(2) + 0.9, 0.84, 540 + (44 - 195) * Z, y2, B(2) + 2.4);
  R.sfx("click", B(2) + 0.9, 0.45);
  R.sfx("pop", B(2) + 1.72, 0.45);
  R.sfx("pop-c", B(2) + 2.55, 0.55);
  // Saved: one place for all of it.
  const sv = R.view("sv");
  R.media(sv, "saved.jpg", B(4), B(2) + 0.7);
  R.cam(sv, 0, { fy: 0, cy: 640 });
  R.hide(ph, B(4) - 0.1);
  R.show(sv, B(4), "right");
  R.sfx("whoosh-short", B(4) + 0.08, 0.34);
  R.cam(sv, B(4) + 1.1, { z: 2.75, fx: 195, fy: 395, cy: 1000 }, 0.7);
  R.title("It all lands|in [your tracker.]", B(4) + 0.25, R.hit - 0.5, { size: 96 });
  R.done();
}

// ---------------------------------------------------------------- 3. Visa sponsors
{
  const R = reel("visa", { hit: 12.7, music: "music-c.mp3", line: "Licensed sponsors, hiring now, on one map." });
  const bg = R.view("bg", { x: 0, y: 0, w: W, h: H, radius: 0, open: true });
  R.media(bg, "visa-map.jpg", 0, B(2));
  R.cam(bg, 0, { z: 3.2, fx: 195, fy: 500, cy: 1090 });
  R.cam(bg, 0.02, { z: 3.7, fx: 195, fy: 470, cy: 1090 }, B(2), "sine.inOut");
  R.title("Need a UK|[visa sponsor?]", 0, B(1) - 0.06, { size: 104 });
  R.title("Licensed sponsors,|[hiring now.]", B(1) + 0.06, B(2) - 0.14, { size: 84 });
  R.sfx("pop-b", B(1) + 0.06, 0.4);
  const ph = R.view("ph");
  R.media(ph, "visa-list.jpg", B(2), B(3));
  R.cam(ph, 0, { fy: 0, cy: 640 });
  R.js(`tl.set("#bg", { opacity: 0 }, ${B(2) + 0.4});`);
  R.show(ph, B(2));
  R.sfx("whoosh-short", B(2) + 0.1, 0.34);
  R.title("[618 roles] at|116 sponsors.|~London, posted in the last 21 days.", B(2) + 0.25, B(5) - 0.2, { size: 88 });
  R.cam(ph, B(2) + 1.5, { z: 2.72, fx: 195, fy: 330, cy: 1080 }, 0.7);
  R.sfx("pop", B(2) + 2.1, 0.4);
  R.cam(ph, B(2) + 2.3, { z: 2.72, fx: 195, fy: 470, cy: 1080 }, B(3) - 2.5, "sine.inOut");
  // The licence, from the register, with the product's own caution.
  const co = R.view("co", { y: 700, h: 700, card: true });
  R.media(co, "visa-company.jpg", B(5), B(2) + 1.4);
  R.cam(co, 0, { z: 2.75, fx: 195, fy: 640, cy: 1040 });
  R.hide(ph, B(5) - 0.1);
  R.show(co, B(5), "right");
  R.sfx("whoosh-short", B(5) + 0.08, 0.34);
  R.title("From the Home|Office [register.]|~A licence does not mean every role is sponsored.", B(5) + 0.25, R.hit - 0.5, { size: 82 });
  R.outline(B(5) + 1.0, R.hit - 0.5, 540 + (18 - 195) * 2.75 - 8, 1040 + (581 - 640) * 2.75 - 8, 354 * 2.75 + 16, 164 * 2.75 + 16, 40);
  R.sfx("pop-c", B(5) + 1.0, 0.45);
  R.done();
}

// ---------------------------------------------------------------- 4. Fresh roles
{
  const R = reel("fresh", { hit: 10.98, music: "music-b.mp3", line: "Fresh roles only. Free to explore." });
  const ph = R.view("ph", { open: true });
  R.media(ph, "list.jpg", 0, R.hit + 0.2);
  R.cam(ph, 0, { fy: 0, cy: 640 });
  R.title("Jobs posted|[months ago?]", 0, B(2) - 0.16, { size: 90 });
  R.cam(ph, 0.4, { z: 2.62, fx: 195, fy: 12, cy: 640 }, B(2) - 0.5, "sine.inOut");
  // The live line, the product's own words.
  R.title("EzJobs lists only|the [last 21 days.]", B(2) + 0.1, B(4) - 0.16, { size: 92 });
  R.cam(ph, B(2), { z: 2.7, fx: 195, fy: 126, cy: 900 }, 0.6);
  R.sfx("whoosh-short", B(2) + 0.05, 0.3);
  R.outline(B(2) + 0.75, B(4) - 0.2, 540 + (12 - 195) * 2.7, 900 + (124 - 126) * 2.7 - 22, 366 * 2.7, 76, 26);
  R.sfx("pop", B(2) + 0.75, 0.45);
  // Newest first.
  R.title("Newest first.|[New roles daily.]", B(4) + 0.1, R.hit - 0.5, { size: 92 });
  R.cam(ph, B(4), { z: 2.7, fx: 195, fy: 330, cy: 1060 }, 0.7);
  R.sfx("whoosh-short", B(4) + 0.05, 0.3);
  R.cam(ph, B(4) + 0.9, { z: 2.7, fx: 195, fy: 430, cy: 1060 }, B(2) - 1.0, "sine.inOut");
  R.sfx("pop-b", B(4) + 0.8, 0.4);
  R.done();
}

// ---------------------------------------------------------------- 5. Free and the pass
{
  const R = reel("plans", { hit: 10.98, music: "music-b.mp3", line: "Full access from £3.99 a week." });
  const ph = R.view("ph", { open: true });
  R.media(ph, "list.jpg", 0, B(2) + 0.4);
  R.cam(ph, 0, { z: 2.7, fx: 195, fy: 176, cy: 900 });
  R.title("Free shows|[1 in 4 companies.]", 0, B(2) - 0.16, { size: 96 });
  R.outline(0.5, B(2) - 0.2, 540 + (14 - 195) * 2.7, 900 + (155 - 176) * 2.7, 362 * 2.7, 42 * 2.7, 40);
  R.sfx("pop", 0.5, 0.45);
  // The real paywall.
  const pl = R.view("pl");
  R.media(pl, "plans.jpg", B(2), R.hit - B(2) + 0.2);
  R.cam(pl, 0, { z: 2.5, fx: 195, fy: 250, cy: 700 });
  R.hide(ph, B(2) - 0.1);
  R.show(pl, B(2), "right");
  R.sfx("whoosh-short", B(2) + 0.08, 0.34);
  R.title("A pass opens|[every company.]|~Every role and every employer link.", B(2) + 0.25, B(4) - 0.16, { size: 92 });
  R.cam(pl, B(2) + 0.7, { z: 2.5, fx: 195, fy: 300, cy: 700 }, B(2) - 0.8, "sine.inOut");
  R.title("From [£3.99] a week.|Cancel any time.", B(4) + 0.1, R.hit - 0.5, { size: 96 });
  R.cam(pl, B(4), { z: 2.9, fx: 195, fy: 318, cy: 860 }, 0.7);
  R.sfx("whoosh-short", B(4) + 0.05, 0.3);
  R.sfx("pop-c", B(4) + 0.75, 0.45);
  R.done();
}
