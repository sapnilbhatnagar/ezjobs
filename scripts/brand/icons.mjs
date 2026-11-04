// Writes the EzJobs mark and every icon from scripts/brand/mark.mjs.
// Run from the repository root: node scripts/brand/icons.mjs
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { mark } from "./mark.mjs";
const require = createRequire(import.meta.url);
const puppeteer = require("puppeteer");

writeFileSync("public/ezjobs-mark.svg", mark());
writeFileSync("public/ezjobs-mark-animated.svg", mark({ animated: true }));
writeFileSync("public/favicon-mascot.svg", mark({ favicon: true }));
// New names as well, so browsers that cache favicons by path (Safari) fetch the new mark.
writeFileSync("public/favicon-eyes.svg", mark({ favicon: true }));
writeFileSync("public/favicon.svg", mark({ favicon: true }));

const browser = await puppeteer.launch({ headless: true });
const page = await browser.newPage();
async function png(svg, size, transparent = true) {
  await page.setViewport({ width: size, height: size, deviceScaleFactor: 1 });
  await page.setContent(`<html><body style="margin:0;background:transparent">${svg.replace("<svg ", `<svg width="${size}" height="${size}" `)}</body></html>`);
  return page.screenshot({ omitBackground: transparent, clip: { x: 0, y: 0, width: size, height: size } });
}
const fav = mark({ favicon: true });
const full = mark({ rounded: false });
const png16 = await png(fav, 16), png32 = await png(fav, 32), png48 = await png(fav, 48);
writeFileSync("public/favicon-mascot-32.png", png32);
writeFileSync("public/favicon-eyes-32.png", png32);
const touch = await png(full, 180, false);
writeFileSync("public/apple-touch-icon.png", touch);
writeFileSync("public/apple-touch-icon-eyes.png", touch);
writeFileSync("public/icon-192.png", await png(full, 192, false));
writeFileSync("public/icon-512.png", await png(full, 512, false));
// An ICO holding PNG images (valid since Windows Vista and in every current browser).
function ico(images) {
  const header = Buffer.alloc(6 + 16 * images.length);
  header.writeUInt16LE(0, 0); header.writeUInt16LE(1, 2); header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(([size, data], i) => {
    const o = 6 + 16 * i;
    header.writeUInt8(size % 256, o); header.writeUInt8(size % 256, o + 1);
    header.writeUInt16LE(1, o + 4); header.writeUInt16LE(32, o + 6);
    header.writeUInt32LE(data.length, o + 8); header.writeUInt32LE(offset, o + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...images.map(([, d]) => d)]);
}
const icoFile = ico([[16, png16], [32, png32], [48, png48]]);
writeFileSync("public/favicon-mascot.ico", icoFile);
writeFileSync("public/favicon-eyes.ico", icoFile);
writeFileSync("public/favicon.ico", icoFile);
await browser.close();
console.log("Wrote the mark, favicons and app icons.");
