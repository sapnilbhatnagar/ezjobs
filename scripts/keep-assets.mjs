// A release replaces the app's files, but Google draws a page from a copy it read days before, and a tab can stay
// open for as long. Both then ask for files that have gone and may show a blank page. So each production build
// brings the files of the last two weeks along from the live site. A failure here never stops a release.
import { readdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const DAYS = 14, MOST_BYTES = 30_000_000, LIST = "assets/kept.json", dayMs = 86400000;
const safe = /^[\w-][\w.-]*\.(?:js|mjs|css|woff2|svg|png|webp)$/;

/** Files from earlier releases that are still young enough, newest first. `own` belonged to the live release, so it was in use until today. `kept` names the last day of each older one. */
export function toKeep(list, own, today) {
  const oldest = new Date(Date.parse(today) - DAYS * dayMs).toISOString().slice(0, 10), mine = new Set(own);
  return Object.entries({ ...list?.kept, ...Object.fromEntries((Array.isArray(list?.own) ? list.own : []).map((name) => [name, today])) })
    .filter(([name, day]) => safe.test(name) && !mine.has(name) && day <= today && /^\d{4}-\d\d-\d\d$/.test(day) && day >= oldest)
    .sort(([a, x], [b, y]) => (x === y ? (a < b ? -1 : 1) : x < y ? 1 : -1));
}

export async function keepAssets({ dist, site, today = new Date().toISOString().slice(0, 10), get = fetch, most = MOST_BYTES }) {
  const folder = dist + "/assets", own = (await readdir(folder)).filter((name) => safe.test(name));
  // A single failed manifest read used to discard the entire history. Retry
  // a transient failure once. Never follow redirects, retry a 429 or copy a
  // challenge page into a JavaScript file.
  const read = async (path, manifest = false) => {
    for (let attempt = 0; attempt < 2; attempt++) try {
      const r = await get(site + "/" + path, { redirect: "error", headers: { "User-Agent": "EzJobs/1.0 (release)" }, signal: AbortSignal.timeout(8000) });
      if (r.status !== 200) {
        await r.body?.cancel();
        if (r.status >= 500 && !r.headers.has("retry-after")) continue;
        return null;
      }
      const type = r.headers.get("content-type") ?? "";
      const expected = manifest ? /json/i : /\.m?js$/.test(path) ? /javascript|ecmascript/i : /\.css$/.test(path) ? /text\/css/i : /image\/|font\//i;
      if (!expected.test(type)) { await r.body?.cancel(); return null; }
      if (manifest) return await r.json();
      return new Uint8Array(await r.arrayBuffer());
    } catch { /* Try once more after an interrupted transfer. */ }
    return null;
  };
  const list = await read(LIST + "?at=" + Date.now(), true);
  const kept = {}, queue = toKeep(list, own, today);
  let bytes = 0;
  while (queue.length && bytes < most) {
    const files = await Promise.all(queue.splice(0, 12).map(async ([name, day]) => {
      const body = await read("assets/" + name);
      return body?.length ? { name, day, body } : null;
    }));
    for (const file of files) if (file && bytes + file.body.length <= most) {
      await writeFile(folder + "/" + file.name, file.body);
      kept[file.name] = file.day; bytes += file.body.length;
    }
  }
  await writeFile(dist + "/" + LIST, JSON.stringify({ own, kept }));
  return { own: own.length, kept: Object.keys(kept).length, bytes };
}

if (process.argv[1] === fileURLToPath(import.meta.url) && process.env.VERCEL_ENV === "production") {
  const done = await keepAssets({ dist: fileURLToPath(new URL("../dist", import.meta.url)), site: "https://www.ezjobs.company" }).catch((e) => ({ failed: e.message }));
  console.log("Files from earlier releases", done);
}
