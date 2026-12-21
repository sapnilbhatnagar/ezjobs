// Writes the 1200 by 630 picture shown when an EzJobs link is shared.
// Run from the repository root: node scripts/brand/share.mjs
// Then raise ?v= after og-image.jpg in index.html and server/discovery.ts, because other sites keep old copies by address.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { mark } from "./mark.mjs";
const puppeteer = createRequire(import.meta.url)("puppeteer");

const fonts = "public/fonts/admin/";
const face = (family, start) => {
  const file = readdirSync(fonts).find((f) => f.startsWith(start) && f.endsWith(".woff2"));
  if (!file) throw Error(`No ${family} font in ${fonts}`);
  return `@font-face{font-family:${family};font-weight:100 900;src:url(data:font/woff2;base64,${readFileSync(fonts + file, "base64")})}`;
};
const html = `<!doctype html><meta charset="utf-8"><style>
${face("Newsreader", "newsreader")}${face("Geist", "geist")}
*{box-sizing:border-box;margin:0}
body{width:1200px;height:630px;background:#efe7da;color:#211f1b;font-family:Geist,sans-serif;display:grid;grid-template-columns:1fr 430px;gap:56px;padding:64px}
main{display:flex;flex-direction:column;justify-content:space-between}
.brand{display:flex;align-items:center;gap:18px;font:500 44px/1 Newsreader,Georgia,serif;letter-spacing:-.02em}
.brand svg{width:64px;height:64px}
h1{font:500 82px/1.02 Newsreader,Georgia,serif;letter-spacing:-.035em}
p{font-size:29px;line-height:1.35;color:#655f54}
aside svg{width:430px;height:502px;display:block;border-radius:44px;background:#211f1b}
</style><main><div class="brand">${mark()}<span>EzJobs</span></div>
<h1>Jobs worldwide from employer career pages</h1>
<p>Search by city, team and workplace.<br>Apply directly with employers.</p></main>
<aside>${mark({ rounded: false })}</aside>`;

const browser = await puppeteer.launch({ headless: true });
const page = await browser.newPage();
await page.setViewport({ width: 1200, height: 630, deviceScaleFactor: 1 });
await page.setContent(html);
const loaded = await page.evaluate(async () => { await document.fonts.ready; return ["Newsreader", "Geist"].every((f) => document.fonts.check(`20px ${f}`)); });
if (!loaded) throw Error("The brand fonts did not load");
writeFileSync("public/og-image.jpg", await page.screenshot({ type: "jpeg", quality: 90 }));
await browser.close();
