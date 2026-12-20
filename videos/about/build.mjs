// Build three silent, editable desktop tutorials from guest-mode product captures.
// Usage and asset preparation are documented alongside this file.
import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const input = process.argv[2];
const output = process.argv[3];
if (!input || !output)
  throw Error("Pass a capture directory and output directory");
// Each shot names the instruction, the real interface capture, the centre of
// the crop, magnification and an optional highlight in source pixels.
const tours = {
  map: [
    "Job Maps",
    [
      ["Choose a city on the map.", "world", 1440, 550, 1.23, [1458, 571]],
      ["Explore hiring across the city.", "blr", 1160, 575, 1.24, [1153, 536]],
      ["Compare job counts by employer.", "blr", 300, 282, 1.74, [348, 350]],
    ],
  ],
  list: [
    "Job List",
    [
      ["Open a role that interests you.", "list", 675, 347, 1.47, [526, 476]],
      ["Read the job description.", "job-full", 905, 360, 1.18, [596, 452]],
      [
        "Finish on the employer’s site.",
        "job-full",
        1158,
        887,
        1.65,
        [1282, 1005],
      ],
    ],
  ],
  tracker: [
    "Job Tracker",
    [
      ["Mark a role as a Top pick.", "chosen-full", 890, 294, 1.42, [666, 375]],
      ["Find it in Job Tracker.", "tracker", 700, 500, 1.42, [465, 550]],
      ["Use the board to see each stage.", "board", 624, 554, 1.42, [413, 380]],
    ],
  ],
};
const width = 1080,
  height = 810;
const clamp = (a, b, c) => Math.min(c, Math.max(a, b));
for (const [name, [label, shots]] of Object.entries(tours)) {
  const dir = join(output, name);
  const assets = join(dir, "assets");
  mkdirSync(assets, { recursive: true });
  for (const file of ["geist.woff2", "newsreader.woff2"])
    copyFileSync("public/fonts/admin/" + file, join(assets, file));
  copyFileSync("public/ezjobs-mark.svg", join(assets, "mark.svg"));
  copyFileSync(join(input, "gsap.min.js"), join(assets, "gsap.min.js"));
  const markup = [],
    motion = [];
  shots.forEach(([caption, plate, x, y, scale, [dotX, dotY]], i) => {
    const start = i * 4;
    const id = name + (i + 1);
    copyFileSync(join(input, plate + ".png"), join(assets, plate + ".png"));
    const camera = (s) => ({
      x: Math.round(clamp(width - 1920 * s, width / 2 - x * s, 0)),
      y: Math.round(clamp(height - 1080 * s, height / 2 - y * s, 0)),
      scale: s,
    });
    const end = camera(scale);
    const dx = end.x + dotX * scale,
      dy = end.y + dotY * scale;
    const credit =
      plate === "world"
        ? "Natural Earth"
        : plate === "blr"
          ? "OpenFreeMap  © OpenMapTiles  © OpenStreetMap contributors"
          : "";
    markup.push(`<section class="clip" id="${id}" data-start="${start}" data-duration="4" data-track-index="1">
      <h1 id="copy${id}">${caption}</h1>
      <div class="frame" data-layout-allow-overflow>
        <img id="plate${id}" data-layout-allow-overflow src="assets/${plate}.png" width="1920" height="1080" alt="">
        <i id="cursor${id}" aria-hidden="true" style="left:${dx - 30}px;top:${dy - 30}px"></i>
      </div>
      <b aria-hidden="true">${[0, 1, 2].map((n) => `<span class="${n === i ? "active" : ""}">0${n + 1}</span>`).join("")}</b>
      ${credit ? `<small>${credit}</small>` : ""}
    </section>`);
    motion.push(`tl.fromTo("#copy${id}", {opacity:0, y:22}, {opacity:1,y:0,duration:.44,ease:"power3.out"},${start});
    tl.fromTo("#plate${id}", ${JSON.stringify(camera(Math.max(0.76, scale - 0.22)))},
      {...${JSON.stringify(end)}, duration:1.18,ease:"power2.inOut"}, ${start + 0.24});
    tl.fromTo("#cursor${id}", {scale:.65,opacity:0},{opacity:1,scale:1,duration:.3,ease:"power3.out"}, ${start + 1.54});
    tl.to("#cursor${id}", {scale:1.38,opacity:0,duration:.7,ease:"sine.inOut"}, ${start + 2.3});`);
  });
  writeFileSync(
    join(dir, "index.html"),
    `<!DOCTYPE html><html lang="en"><head>
    <meta charset="UTF-8"><title>EzJobs · ${label}</title>
    <script src="assets/gsap.min.js"></script>
    <style>
      @font-face{font-family:Geist;src:url("assets/geist.woff2");font-weight:100 900}
      @font-face{font-family:Newsreader;src:url("assets/newsreader.woff2");font-weight:100 900}
      *{box-sizing:border-box}
      body{margin:0}
      #root{position:relative;width:1920px;height:1080px;overflow:hidden;background:#20231e;color:#fff7e7;font:500 36px Geist}
      .brand{display:flex;align-items:center;gap:22px;position:absolute;top:136px;left:112px;color:#e2bf85}
      .brand img{border-radius:14px;width:62px;height:62px;border:1px solid #e3c79755}
      section{position:absolute;inset:0}
      h1{position:absolute;top:310px;left:112px;width:525px;height:465px;display:flex;align-items:center;margin:0;font:430 88px/1 Newsreader;letter-spacing:-3px;text-wrap:balance}
      .frame{position:absolute;top:135px;left:730px;width:${width}px;height:${height}px;overflow:hidden;border-radius:36px;outline:2px solid #f9dfb93d;background:#efe7da}
      .frame img{position:absolute;display:block;transform-origin:0 0}
      i{position:absolute;width:60px;height:60px;border-radius:100%;border:5px solid #b58530;background:#d5a45028;box-shadow:0 0 0 3px #fff8eab0,0 0 0 11px #d5a4504d}
      b{display:flex;align-items:baseline;gap:24px;position:absolute;top:865px;left:112px;font:500 28px Geist;font-variant-numeric:tabular-nums;color:#b1ad9e}
      span{border-top:3px solid #767466;padding:14px 0;width:84px}
      span.active{width:164px;color:#f7d199;border-color:currentColor}
      small{position:absolute;top:976px;right:112px;font:400 28px Geist;color:#ddd2bd}
    </style></head><body>
    <main id="root" data-composition-id="main" data-start="0" data-duration="12" data-width="1920" data-height="1080">
    <div class="brand"><img src="assets/mark.svg" alt="EzJobs">${label}</div>
    ${markup.join("\n")}
    </main>
    <script>
    window.__timelines = {};
    const tl = gsap.timeline({paused:true});
    ${motion.join("\n")}
    window.__timelines.main=tl;
    </script></body></html>`,
  );
}
