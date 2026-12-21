// Run locally after revising the dated study. The build serves the checked-in chart.
import puppeteer from "puppeteer";
import { studyCounts } from "../../shared/workPatterns.ts";
import { readFileSync } from "node:fs";

const data = (path, type = "font/woff2") => "data:" + type + ";base64," + readFileSync("public/" + path).toString("base64");
const total = studyCounts.reduce((sum, [, n]) => sum + n, 0);
const browser = await puppeteer.launch();
try {
  const page = await browser.newPage();
  await page.setViewport({width:1200, height:630});
  await page.setContent(`<!doctype html><html><head><style>
  @font-face{font-family:Geist;src:url(${data("fonts/admin/geist.woff2")})}
  @font-face{font-family:Title;src:url(${data("fonts/admin/texturina.woff2")})}
  @font-face{font-family:Brand;src:url(${data("fonts/admin/newsreader.woff2")})}
  body{margin:50px 64px;background:#fbf5eb;color:#292a24;font:26px Geist}
  header,footer{display:flex;align-items:center;justify-content:space-between}
  header{font-size:22px;letter-spacing:.08em;text-transform:uppercase}
  strong{font:640 42px Brand;letter-spacing:-.04em;text-transform:none}
  img{vertical-align:middle;margin:-8px 12px 0 0}
  h1{font:540 50px/1.12 Title;letter-spacing:-.035em;margin:35px 0 34px}
  section{display:grid;grid-template-columns:166px 1fr 98px 120px;align-items:center;gap:12px;height:61px}
  span{height:27px;background:#463c2d;border-radius:0 6px 6px 0}
  section:first-of-type span{background:#b08c52}
  b,i{text-align:right;font:550 29px Geist}
  i{font-weight:400;color:#625843}
  footer{border-top:1px solid #cbbda9;margin-top:35px;padding-top:24px;font-size:22px}
  </style></head><body><header><strong><img src="${data("ezjobs-mark.svg", "image/svg+xml")}" width="42">EzJobs</strong>UK work patterns · 21 December 2026</header>
  <h1>663 of 1,448 jobs had no work pattern label</h1>
  ${studyCounts.map(([label,n])=>`<section>${label}<span style="width:${100*n/studyCounts[0][1]}%"></span><b>${n}</b><i>${(100*n/total).toFixed(1)}%</i></section>`).join("")}
  <footer>EzJobs seven-day UK sample · 620 employers <div>www.ezjobs.company</div></footer></body></html>`);
  await page.evaluate(()=>document.fonts.ready);
  await page.screenshot({path:"public/guide-assets/uk-work-patterns.png"});
} finally {
  await browser.close();
}
