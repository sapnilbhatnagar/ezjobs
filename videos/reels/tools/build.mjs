// Writes the marketing reels (1080 x 1920, 30 fps, about 32 s) as HyperFrames compositions,
// reels/<nn>-<name>.html, one per recorded walkthrough (record.mjs, then assemble.mjs).
// The walkthrough's own events drive everything: captions, where the camera looks, where the
// finger lands. Each reel: a hook over the whole device, the answer, the steps, the end card.
// Usage, from the repository root: node videos/reels/tools/build.mjs
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve("videos/reels");
mkdirSync(`${root}/reels`, { recursive: true });
const W = 1080,
  H = 1920,
  END = 5.2; // the end card's length
const ORDER = ["tracker", "swipe", "fresh", "map", "visa"];
const GAIN = 2; // pops and clicks peak near -3 dB, ready to sit over music
// Where each bundled effect peaks, so it lands one frame after its picture.
const SFX = { pop: [0.119, 0.72], "pop-b": [0.106, 0.65], "pop-c": [0.132, 0.8], click: [0.072, 0.37] };
// The device at rest, and the area a close-up fills (canvas px). Captions sit above y 620.
const DEVICE = {
  phone: { w: 390, h: 844, s: 1.47, y: 648, radius: 46, max: 2.5, finger: 46 },
  desktop: { w: 1240, h: 800, s: 0.84, y: 730, radius: 16, max: 2.7, finger: 30 },
};
const AREA = { cx: 540, cy: 1090, w: 968, h: 860 };
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const r = (n) => +n.toFixed(3);

function words(text) {
  return text
    .split(/(\[[^\]]+\])/)
    .filter(Boolean)
    .map((part) => {
      const ws = part.replace(/[[\]]/g, "").trim().split(/\s+/).filter(Boolean).map((w) => `<span class="w">${esc(w)}</span>`).join(" ");
      return part.startsWith("[") ? `<span class="hl">${ws}</span>` : ws;
    })
    .join(" ");
}

ORDER.forEach((name, index) => {
  const file = `${root}/assets/takes/${name}.json`;
  if (!existsSync(file)) return console.log(`${name}: no take yet`);
  const take = JSON.parse(readFileSync(file, "utf8"));
  const d = DEVICE[take.device];
  const endAt = take.seconds - 0.25,
    length = r(endAt + END);
  const html = [],
    js = [],
    audio = [];
  let uid = 0;
  const sfx = (f, t, volume) => {
    const [peak, len] = SFX[f];
    audio.push(`<audio id="s${++uid}" class="clip" src="assets/sfx/${f}.mp3" data-start="${r(Math.max(0, t + 1 / 30 - peak))}" data-duration="${len}" data-track-index="${20 + uid}" data-volume="${r(volume * GAIN)}"></audio>`);
  };

  // ---- Camera: the device at rest, or one element filling the close-up area.
  const rest = { s: d.s, x: (W - d.w * d.s) / 2, y: d.y };
  const view = (rect) => {
    if (!rect) return rest;
    const s = Math.min(d.max, AREA.w / rect.w, AREA.h / rect.h);
    let x = AREA.cx - (rect.x + rect.w / 2) * s,
      y = AREA.cy - (rect.y + rect.h / 2) * s;
    // Never show past the device's own edges when it is wider than the frame.
    if (d.w * s > W) x = Math.min(0, Math.max(W - d.w * s, x));
    y = Math.min(rest.y, y);
    return { s, x, y };
  };
  const focuses = take.events.filter((e) => e.type === "focus");
  focuses.forEach((e, i) => {
    const v = view(e.rect);
    const vars = `{ x: ${r(v.x)}, y: ${r(v.y)}, scale: ${r(v.s)}`;
    if (i === 0 && e.t === 0) js.push(`gsap.set("#device", ${vars} });`);
    else {
      js.push(`tl.to("#device", ${vars}, duration: ${e.move || 0.7}, ease: "power2.inOut" }, ${r(Math.max(0, e.t - 0.1))});`);
    }
  });
  if (!focuses.length || focuses[0].t !== 0) js.unshift(`gsap.set("#device", { x: ${r(rest.x)}, y: ${r(rest.y)}, scale: ${r(rest.s)} });`);

  // ---- Captions: the hook and the answer are big; each step is one short sentence.
  const caps = take.events.filter((e) => e.type === "caption");
  caps.forEach((c, i) => {
    const id = `c${i}`;
    const out = caps[i + 1] ? caps[i + 1].t - 0.14 : endAt - 0.62;
    const big = c.kind !== "step";
    const parts = c.text.split("|");
    let body;
    if (parts.length > 1 || big) {
      const longest = Math.max(...parts.map((l) => l.replace(/[[\]]/g, "").trim().length + (l.includes("[") ? 1.2 : 0)));
      const size = Math.min(big ? 100 : 78, Math.floor(744 / (0.5 * longest)));
      body = parts.map((l) => `<span class="line" style="font-size:${size}px">${words(l)}</span>`).join("");
    } else body = `<span class="flow">${words(c.text)}</span>`;
    html.push(`<div id="${id}" class="cap ${c.kind}${c.t === 0 ? " open" : ""}">${body}</div>`);
    if (c.t !== 0) {
      js.push(
        `tl.fromTo("#${id}", { opacity: 0, scale: 0.94, y: 14 }, { opacity: 1, scale: 1, y: 0, duration: 0.38, ease: "expo.out", immediateRender: false }, ${r(c.t)});`,
        `tl.fromTo("#${id} .w", { opacity: 0, filter: "blur(8px)" }, { opacity: 1, filter: "blur(0px)", duration: 0.14, ease: "power2.out", stagger: 0.045, immediateRender: false }, ${r(c.t + 0.05)});`,
      );
      sfx(["pop", "pop-b", "pop-c"][i % 3], c.t, 0.3);
    }
    js.push(`tl.to("#${id}", { opacity: 0, filter: "blur(8px)", duration: 0.14, ease: "power2.in" }, ${r(out)});`);
  });

  // ---- The finger: taps and drags, in the device's own coordinates so it follows the camera.
  const touches = take.events.filter((e) => e.type === "tap" || e.type === "drag");
  touches.forEach((e, i) => {
    const id = `f${i}`,
      ring = `g${i}`;
    js.push(`gsap.set("#${id}", { x: ${r(e.x)}, y: ${r(e.y)}, scale: 1.6 });`, `gsap.set("#${ring}", { x: ${r(e.x)}, y: ${r(e.y)} });`);
    js.push(`tl.to("#${id}", { opacity: 1, scale: 1, duration: 0.2, ease: "power2.out" }, ${r(Math.max(0, e.t - 0.28))});`);
    if (e.type === "tap") {
      js.push(
        `tl.to("#${id}", { scale: 0.8, duration: 0.08, ease: "power2.in" }, ${r(e.t - 0.04)});`,
        `tl.to("#${id}", { scale: 1, duration: 0.2, ease: "back.out(3)" }, ${r(e.t + 0.05)});`,
        `tl.fromTo("#${ring}", { scale: 0.3, opacity: 1 }, { scale: 2.2, opacity: 0, duration: 0.5, ease: "power2.out", immediateRender: false }, ${r(e.t + 0.02)});`,
        `tl.to("#${id}", { opacity: 0, scale: 1.4, duration: 0.2, ease: "power2.in" }, ${r(e.t + 0.5)});`,
      );
      sfx("click", e.t, 0.6);
    } else {
      js.push(
        `tl.to("#${id}", { x: ${r(e.x + e.dx)}, y: ${r(e.y + e.dy)}, duration: ${r(e.d)}, ease: "power1.inOut" }, ${r(e.t)});`,
        `tl.to("#${id}", { opacity: 0, scale: 1.4, duration: 0.2, ease: "power2.in" }, ${r(e.t + e.d + 0.14)});`,
      );
      sfx("pop", e.t + e.d + 0.16, 0.5);
    }
  });
  const touchHtml = touches.map((_, i) => `<i id="g${i}" class="ring"></i><i id="f${i}" class="finger"></i>`).join("");

  // ---- The end card.
  const t = endAt;
  js.push(
    `tl.to("#brand", { opacity: 0, duration: 0.14, ease: "power2.in" }, ${r(t - 0.62)});`,
    `tl.set("#end", { opacity: 1 }, ${r(t - 0.4)});`,
    `tl.fromTo("#end", { clipPath: "circle(0px at 504px 560px)" }, { clipPath: "circle(2200px at 504px 560px)", duration: 0.45, ease: "power2.in", immediateRender: false }, ${r(t - 0.4)});`,
    `tl.fromTo("#e-mark", { scale: 0.3, opacity: 0, rotation: -14 }, { scale: 1, opacity: 1, rotation: 0, duration: 0.6, ease: "back.out(1.9)", immediateRender: false }, ${r(t + 0.05)});`,
    `tl.fromTo("#e-try", { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.35, ease: "expo.out", immediateRender: false }, ${r(t + 0.4)});`,
    `tl.fromTo("#e-url", { clipPath: "inset(-10px 100% -20px -10px)", x: -24 }, { clipPath: "inset(-10px -10px -20px -10px)", x: 0, duration: 0.5, ease: "power3.out", immediateRender: false }, ${r(t + 0.6)});`,
    `tl.fromTo("#e-price", { opacity: 0, scale: 0.86 }, { opacity: 1, scale: 1, duration: 0.5, ease: "back.out(1.7)", immediateRender: false }, ${r(t + 1.2)});`,
    `tl.fromTo("#e-line", { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.4, ease: "expo.out", immediateRender: false }, ${r(t + 1.75)});`,
    `tl.fromTo("#e-shot", { opacity: 0, y: 380 }, { opacity: 1, y: 0, duration: 0.9, ease: "expo.out", immediateRender: false }, ${r(t + 0.5)});`,
  );
  sfx("pop-b", t + 0.05, 0.5);
  sfx("pop", t + 0.6, 0.4);
  sfx("pop-c", t + 1.2, 0.5);
  sfx("pop-b", t + 1.75, 0.36);

  const phone = take.device === "phone";
  const shotW = phone ? 560 : 1000;
  const page = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=${W}, height=${H}" />
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.14.2/dist/gsap.min.js"></script>
    <style>
      @font-face { font-family: "Google Sans Flex"; src: url("assets/google-sans-flex-latin.woff2") format("woff2"); font-weight: 100 1000; font-display: block; }
      html, body { margin: 0; width: ${W}px; height: ${H}px; overflow: hidden; background: #f5f5f7; }
      #root { position: relative; width: ${W}px; height: ${H}px; overflow: hidden; font-family: "Google Sans Flex", sans-serif; color: #1d1d1f;
        background: radial-gradient(1200px 900px at 50% 62%, #ffffff 0%, #f5f5f7 62%, #ececf0 100%); }
      /* Words stay where every platform keeps clear: x 120 to 888, from y 288. */
      #brand { position: absolute; left: 96px; top: 290px; display: flex; align-items: center; gap: 16px; z-index: 20; }
      #brand img { width: 62px; height: 62px; border-radius: 16px; display: block; }
      #brand span { font-size: 40px; font-weight: 660; letter-spacing: -0.03em; }
      .cap { position: absolute; left: 92px; top: 376px; max-width: 744px; padding: 22px 30px 26px; border-radius: 34px; background: #ffffff; opacity: 0;
        box-shadow: 0 0 0 1px rgba(29,29,31,.06), 0 22px 60px rgba(29,29,31,.18); transform-origin: 0% 50%; z-index: 20; }
      .cap.open, .cap.open .w { opacity: 1; }
      .line { display: block; font-weight: 680; line-height: 1.08; letter-spacing: -0.035em; white-space: nowrap; }
      .flow { display: block; font-size: 56px; font-weight: 640; line-height: 1.14; letter-spacing: -0.028em; }
      .w { display: inline-block; opacity: 0; }
      .hl { display: inline-block; padding: 0 14px 5px; margin: 0 -5px; border-radius: 16px; background: #22d3ee; }
      /* The stage fades in under the captions, so a close-up never ends on a hard edge. */
      #stage { position: absolute; left: 0; top: 600px; width: ${W}px; height: ${H - 600}px; overflow: hidden;
        -webkit-mask-image: linear-gradient(to bottom, transparent 0, #000 64px); mask-image: linear-gradient(to bottom, transparent 0, #000 64px); }
      #device { position: absolute; left: 0; top: -600px; width: ${d.w}px; height: ${d.h}px; transform-origin: 0 0; border-radius: ${d.radius}px; background: #ffffff;
        box-shadow: 0 0 0 ${phone ? 7 : 5}px #ffffff, 0 0 0 ${phone ? 8 : 6}px rgba(29,29,31,.12), 0 30px 70px rgba(29,29,31,.24); }
      #device video { position: absolute; left: 0; top: 0; width: ${d.w}px; height: ${d.h}px; border-radius: ${d.radius}px; display: block; }
      .finger { position: absolute; left: -${d.finger / 2}px; top: -${d.finger / 2}px; width: ${d.finger}px; height: ${d.finger}px; border-radius: 50%; box-sizing: border-box;
        background: rgba(29,29,31,.26); border: 2px solid rgba(255,255,255,.95); box-shadow: 0 4px 14px rgba(29,29,31,.3); opacity: 0; }
      .ring { position: absolute; left: -${d.finger / 2}px; top: -${d.finger / 2}px; width: ${d.finger}px; height: ${d.finger}px; border-radius: 50%; box-sizing: border-box; border: 3px solid #22d3ee; opacity: 0; }
      /* The end card sits inside the band every platform keeps clear: x 120 to 888, y 288 to 840. */
      #end { position: absolute; inset: 0; background: #ffffff; z-index: 40; opacity: 0; }
      #e-mark { position: absolute; left: 439px; top: 292px; width: 130px; height: 130px; opacity: 0; }
      #e-try { position: absolute; left: 124px; width: 760px; top: 440px; text-align: center; font-size: 50px; font-weight: 560; letter-spacing: -0.02em; color: #48484d; opacity: 0; }
      #e-url { position: absolute; left: 124px; width: 760px; top: 498px; text-align: center; font-size: 104px; font-weight: 720; letter-spacing: -0.05em; line-height: 1.1; }
      #e-price { position: absolute; left: 204px; width: 600px; top: 646px; height: 108px; border-radius: 54px; background: #22d3ee; display: flex; align-items: center; justify-content: center;
        font-size: 54px; font-weight: 700; letter-spacing: -0.03em; box-shadow: 0 16px 40px rgba(34,211,238,.42); opacity: 0; }
      #e-line { position: absolute; left: 124px; width: 760px; top: 776px; text-align: center; font-size: 46px; font-weight: 640; letter-spacing: -0.025em; opacity: 0; }
      #e-shot { position: absolute; left: ${(W - shotW) / 2}px; top: 980px; width: ${shotW}px; border-radius: ${phone ? 62 : 18}px ${phone ? 62 : 18}px 0 0; overflow: hidden; opacity: 0;
        box-shadow: 0 0 0 8px #ffffff, 0 0 0 9px rgba(29,29,31,.12), 0 30px 80px rgba(29,29,31,.22); }
      #e-shot img { display: block; width: ${shotW}px; }
    </style>
  </head>
  <body>
    <!-- EzJobs reel ${String(index + 1).padStart(2, "0")} "${name}" (written by tools/build.mjs from the recorded walkthrough; edit the
         scenario in tools/record.mjs). The product on screen is the real app, recorded on 17 November 2026. No music. -->
    <div id="root" data-composition-id="main" data-start="0" data-duration="${length}" data-width="${W}" data-height="${H}">
      <div id="stage" data-layout-allow-overflow>
        <div id="device" data-layout-allow-overflow>
          <video id="walk" class="clip" src="assets/takes/${name}.mp4" data-start="0" data-duration="${r(take.seconds)}" data-track-index="1" muted playsinline></video>
          ${touchHtml}
        </div>
      </div>
      <div id="brand"><img src="assets/ezjobs-mark.svg" alt="" /><span>ezjobs.company</span></div>
      ${html.join("\n      ")}
      <div id="end">
        <img id="e-mark" src="assets/ezjobs-mark.svg" alt="" />
        <div id="e-try">Try it now on</div>
        <div id="e-url">ezjobs.company</div>
        <div id="e-price">From £3.99 a week</div>
        <div id="e-line">Land your next role faster.</div>
        <div id="e-shot"><img id="e-first" class="clip" src="assets/takes/${name}-first.jpg" data-start="${r(t - 0.4)}" data-duration="${r(length - t + 0.4)}" data-track-index="2" alt="" /></div>
      </div>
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
  const out = `${String(index + 1).padStart(2, "0")}-${name}.html`;
  writeFileSync(`${root}/reels/${out}`, page);
  console.log(`${out}: ${length}s`);
});
