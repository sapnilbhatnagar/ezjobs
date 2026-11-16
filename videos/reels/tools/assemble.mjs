// Turns a recorded take (record.mjs) into the reel's product clip at 30 fps, at the device's own
// resolution, and copies its events beside it for build.mjs.
// Usage, from the repository root: node videos/reels/tools/assemble.mjs [name...]
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const takes = resolve("videos/reels/takes"),
  out = resolve("videos/reels/assets/takes");
mkdirSync(out, { recursive: true });
const names = process.argv.slice(2).length ? process.argv.slice(2) : readdirSync(takes).filter((n) => !n.startsWith(".") && n !== "test");
for (const name of names) {
  const dir = `${takes}/${name}`;
  const take = JSON.parse(readFileSync(`${dir}/take.json`, "utf8"));
  const lines = [];
  let last = null;
  for (const seg of take.segments) {
    if (seg.hold !== undefined) {
      lines.push(`file '${dir}/${seg.file}'`, `duration ${seg.hold.toFixed(4)}`);
      last = seg.file;
    } else
      seg.frames.forEach((f, i) => {
        const next = seg.frames[i + 1]?.t ?? seg.seconds;
        lines.push(`file '${dir}/${f.file}'`, `duration ${Math.max(0.001, next - f.t).toFixed(4)}`);
        last = f.file;
      });
  }
  lines.push(`file '${dir}/${last}'`);
  writeFileSync(`${dir}/concat.txt`, lines.join("\n"));
  execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", `${dir}/concat.txt`, "-an", "-vf", "fps=30,format=yuv420p", "-c:v", "libx264", "-preset", "medium", "-crf", "15", "-g", "30", "-movflags", "+faststart", `${out}/${name}.mp4`]);
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", `${dir}/${take.segments[0].file}`, "-q:v", "3", `${out}/${name}-first.jpg`]);
  const { segments, ...rest } = take;
  writeFileSync(`${out}/${name}.json`, JSON.stringify(rest, null, 1));
  console.log(`${name}: ${take.seconds}s`);
}
