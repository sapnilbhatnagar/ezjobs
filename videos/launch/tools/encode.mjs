// Turns the recorded product frames (capture.mjs) into the film's clips, with a virtual camera
// baked in from the 2x frames so punch-ins stay sharp, and writes where each recorded mark lands
// in the clip (time and 1920x1080 position) for the film's overlays.
// Usage, from the repository root: node videos/launch/tools/encode.mjs [clip...]
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const work = resolve("videos/launch/.raw");
const out = resolve("videos/launch/assets");
const FPS = 30,
  OW = 1920,
  OH = 1080;
const only = process.argv.slice(2);

// Each clip: the scene, where it starts and ends (a mark plus seconds), its speed, and camera
// keys (seconds from the clip's start in source time; x, y the centre in page pixels; z zoom).
// `at` may name a mark: ["click", 0.4] is 0.4 s after the mark called click.
const clips = JSON.parse(readFileSync(resolve("videos/launch/tools/clips.json"), "utf8"));

const smooth = (keys, prop) => {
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
};
/** The camera at a source time, as the filter computes it (for placing overlays). */
function cameraAt(keys, t, W, H) {
  let k = keys.at(-1);
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i],
      b = keys[i + 1];
    if (t < b.t) {
      const s = Math.min(1, Math.max(0, (t - a.t) / Math.max(0.05, b.t - a.t))),
        e = s * s * (3 - 2 * s);
      k = { x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e, z: a.z + (b.z - a.z) * e };
      break;
    }
  }
  const half = { x: W / k.z / 2, y: H / k.z / 2 };
  return { z: k.z, x: Math.min(W - half.x, Math.max(half.x, k.x)), y: Math.min(H - half.y, Math.max(half.y, k.y)) };
}

const report = {};
for (const clip of clips) {
  const scene = JSON.parse(readFileSync(`${work}/${clip.scene}/scene.json`, "utf8"));
  const { W, H, S, frames, marks } = scene;
  const markT = (name) => {
    const m = marks.find((x) => x.name === name);
    if (!m) throw Error(`${clip.name}: no mark "${name}" in ${clip.scene}`);
    return m.t;
  };
  const when = (ref) => (Array.isArray(ref) ? markT(ref[0]) + ref[1] : markT(ref));
  const t0 = when(clip.from),
    t1 = when(clip.to);
  // `fit` sets the clip's exact length in the film; the speed follows from it.
  const speed = clip.fit ? (t1 - t0) / clip.fit : (clip.speed ?? 1);
  const used = frames.filter((f) => f.t >= t0 - 0.02 && f.t <= t1);
  const keys = (clip.camera ?? [{ at: 0, x: W / 2, y: H / 2, z: 1 }]).map((k) => ({
    t: (Array.isArray(k.at) ? when(k.at) - t0 : k.at),
    x: k.x ?? W / 2,
    y: k.y ?? H / 2,
    z: k.z ?? 1,
  }));
  report[clip.name] = {
    duration: +((t1 - t0) / speed).toFixed(3),
    // Positions follow the camera; times are already in the clip's own (fitted) time.
    fitDuration: clip.fit ?? null,
    marks: marks
      .filter((m) => m.t >= t0 - 0.05 && m.t <= t1 + 0.05)
      .map((m) => {
        const cam = cameraAt(keys, m.t - t0, W, H);
        const px = (v, c, half) => +(((v - c) * cam.z * OW) / W + half).toFixed(1);
        return {
          name: m.name,
          t: +((m.t - t0) / speed).toFixed(3),
          ...(m.x !== undefined ? { x: px(m.x, cam.x, OW / 2), y: +(((m.y - cam.y) * cam.z * OH) / H + OH / 2).toFixed(1) } : {}),
          ...(m.w !== undefined ? { w: +((m.w * cam.z * OW) / W).toFixed(1), h: +((m.h * cam.z * OH) / H).toFixed(1) } : {}),
          ...(m.title ? { title: m.title } : {}),
          ...(m.company ? { company: m.company } : {}),
        };
      }),
  };
  if (only.length && !only.includes(clip.name)) continue;
  const dir = `${work}/${clip.scene}`;
  const list = used.map((f, i) => `file '${f.file}'\nduration ${((used[i + 1]?.t ?? f.t + 1 / FPS) - f.t).toFixed(4)}`).join("\n");
  writeFileSync(`${dir}/${clip.name}.txt`, `${list}\nfile '${used.at(-1).file}'\n`);
  const z = smooth(keys, "z"),
    cx = smooth(keys, "x"),
    cy = smooth(keys, "y");
  const x = `max(0\\,min(iw-iw/zoom\\,(${cx})*${S}-iw/zoom/2))`;
  const y = `max(0\\,min(ih-ih/zoom\\,(${cy})*${S}-ih/zoom/2))`;
  const vf = `fps=${FPS},scale=${W * S}:${H * S},zoompan=z=${z}:x=${x}:y=${y}:d=1:s=${OW}x${OH}:fps=${FPS},setpts=PTS/${speed}`;
  writeFileSync(`${dir}/${clip.name}.filter`, vf);
  execFileSync("ffmpeg", [
    "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", `${dir}/${clip.name}.txt`, "-an",
    "-/filter:v", `${dir}/${clip.name}.filter`,
    "-c:v", "libx264", "-preset", "medium", "-crf", "15", "-g", "15", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-r", String(FPS),
    `${out}/${clip.name}.mp4`,
  ]);
  console.log(`${clip.name}: ${report[clip.name].duration}s`);
}
writeFileSync(`${out}/marks.json`, JSON.stringify(report, null, 1));
for (const [name, r] of Object.entries(report)) console.log(name, r.duration, r.marks.map((m) => `${m.name}@${m.t}${m.x !== undefined ? `(${Math.round(m.x)},${Math.round(m.y)})` : ""}`).join(" "));
