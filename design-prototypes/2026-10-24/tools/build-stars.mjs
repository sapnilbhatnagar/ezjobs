// Generates assets/stars.svg (and a copy for the web preview): a tileable starfield with a few
// bright stars, and a little more density along a diagonal, close to the star-intensity fog production gets from
// Mapbox. Deterministic, so rebuilding gives the same sky. Run: node tools/build-stars.mjs
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
let seed = 20261026;
const rand = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const W = 1200, H = 800;
const tints = ['#ffffff', '#ffffff', '#ffffff', '#fff3e2', '#e9f0ff'];
const stars = [];
// Dust: many faint points, denser along a diagonal band.
for (let i = 0; i < 520; i++) {
  let x = rand() * W, y = rand() * H;
  if (i % 3 === 0) { const t = rand(); x = t * W; y = H * 0.75 - t * H * 0.5 + (rand() - 0.5) * 150; }
  const r = 0.35 + rand() * 0.55, o = 0.25 + rand() * 0.45;
  stars.push(`<circle cx="${x.toFixed(1)}" cy="${((y + H) % H).toFixed(1)}" r="${r.toFixed(2)}" fill="${tints[i % tints.length]}" opacity="${o.toFixed(2)}"/>`);
}
// Medium stars.
for (let i = 0; i < 90; i++) {
  stars.push(`<circle cx="${(rand() * W).toFixed(1)}" cy="${(rand() * H).toFixed(1)}" r="${(0.9 + rand() * 0.5).toFixed(2)}" fill="${tints[i % tints.length]}" opacity="${(0.6 + rand() * 0.35).toFixed(2)}"/>`);
}
// A few bright stars with a soft halo.
const bright = [];
for (let i = 0; i < 12; i++) {
  const x = (rand() * W).toFixed(1), y = (rand() * H).toFixed(1);
  bright.push(`<circle cx="${x}" cy="${y}" r="5.5" fill="url(#halo)"/><circle cx="${x}" cy="${y}" r="1.5" fill="#fff"/>`);
}
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs><radialGradient id="halo"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
</defs>
${stars.join('')}${bright.join('')}
</svg>`;
for (const out of ['../assets/stars.svg', '../web-theme/stars.svg']) await fs.writeFile(path.join(here, out), svg);
console.log(`Wrote ${stars.length + bright.length / 2} stars.`);
