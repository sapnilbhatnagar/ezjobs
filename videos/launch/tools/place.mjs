// Writes where and when things happen in the product clips (assets/marks.json, from encode.mjs)
// into the scene files, in film time and 1920x1080 pixels, between the /*MARKS*/ and /*END*/
// comments. Run after encode.mjs: node videos/launch/tools/place.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve("videos/launch");
const marks = JSON.parse(readFileSync(`${root}/assets/marks.json`, "utf8"));
const index = readFileSync(`${root}/index.html`, "utf8");
// Each product clip's start in the film, read from index.html so there is one schedule.
const starts = {};
for (const m of index.matchAll(/<video[^>]*\bid="v-([a-z-]+)"[^>]*\bdata-start="([\d.]+)"/g)) starts[m[1]] = Number(m[2]);
// The scenes are authored at the first cut's pace and played 1.2x faster (timeScale in each
// scene), so mark times are written in authoring seconds: film seconds x SPEED.
const SPEED = 1.2;
const film = {};
for (const [clip, r] of Object.entries(marks)) {
  if (starts[clip] === undefined) continue;
  const scale = (r.fitDuration ?? r.duration) / r.duration;
  for (const m of r.marks) {
    film[`${clip}.${m.name}`] = {
      t: +((starts[clip] + m.t * scale) * SPEED).toFixed(3),
      ...(m.x !== undefined ? { x: Math.round(m.x), y: Math.round(m.y) } : {}),
      ...(m.w !== undefined ? { w: Math.round(m.w), h: Math.round(m.h) } : {}),
    };
  }
}
const blob = `/*MARKS*/${JSON.stringify(film)}/*END*/`;
for (const file of ["compositions/guide.html", "compositions/voices.html", "compositions/titles.html", "compositions/fx.html"]) {
  const path = `${root}/${file}`;
  const text = readFileSync(path, "utf8");
  if (!text.includes("/*MARKS*/")) continue;
  writeFileSync(path, text.replace(/\/\*MARKS\*\/[\s\S]*?\/\*END\*\//, blob));
  console.log(`${file}: ${Object.keys(film).length} marks`);
}
