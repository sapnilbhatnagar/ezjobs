import { readDirectoryUrls } from "./directory-urls.mjs";
import { batchLimit, directoryChanges, notifyIndexNow, verifyKey } from "../../server/indexNow.ts";
import { readFile, writeFile, mkdir, rename } from "node:fs/promises";

const cache = "test-results/seo/indexnow.json";
await verifyKey();
const urls = await readDirectoryUrls(async path => {
  const r = await fetch("https://www.ezjobs.company" + path, { redirect: "error", signal: AbortSignal.timeout(25000) });
  if (!r.ok) throw Error("HTTP " + r.status + " " + path);
  return r.text();
});
let old = [];
try {
  old = JSON.parse(await readFile(cache, "utf8"));
} catch (e) {
  if (e.code !== "ENOENT") throw e;
}
const { added, removed, current, previous } = directoryChanges(old, urls);
const changes = [...added, ...removed];
console.log(current.size, "current URLs,", added.length, "added,", removed.length, "removed,",
  Math.ceil(changes.length / batchLimit), "batches");
if (process.argv.includes("--submit")) {
  await mkdir("test-results/seo", { recursive: true });
  for (let i = 0; i < changes.length; i += batchLimit) {
    const batch = changes.slice(i, i + batchLimit);
    const status = await notifyIndexNow(batch);
    console.log("IndexNow HTTP", status, "for", batch.length, "URLs");
    // Resume from the last accepted batch if a later request fails.
    for (const url of batch) {
      if (current.has(url)) previous.add(url);
      else previous.delete(url);
    }
    await writeFile(cache + ".tmp", JSON.stringify([...previous]));
    await rename(cache + ".tmp", cache);
  }
}
