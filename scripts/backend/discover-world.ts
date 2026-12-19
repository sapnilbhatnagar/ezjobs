// Independent lead queue. No registration, posting, employer or member writes.
import { setTimeout as delay } from "node:timers/promises";
import { directoryLeads, type Board } from "./bulkFeeds.ts";
import { completeBoard, fetchBoard } from "../../server/atsAdapters.ts";
import { digest, worldRole, type WorldBoard } from "../../server/worldIndex.ts";
import { registry } from "../../server/worldStorage.ts";
import { request, workflow } from "./worldRequest.ts";
import { writeFileSync } from "node:fs";

const addresses =
  "https://kalebconfer-sys.github.io/job-board-directory/job-board-directory.csv";
const source = await fetch(addresses, {
  redirect: "error",
  signal: AbortSignal.timeout(20000),
});
if (!source.ok || Number(source.headers.get("content-length")) > 5000000)
  throw Error("Board list unavailable");
const text = await source.text();
if (text.length > 5000000 || !text.startsWith("platform,token,"))
  throw Error("Unrecognised board list");
const {
  boards,
  previous,
}: { boards: WorldBoard[]; previous: { last: string[] } | null } = workflow
  ? await request("?discovery=1")
  : { boards: await registry(), previous: null };
const blocked = new Set(boards.map((b) => b.slug.toLowerCase()));
// Only provider tokens are accepted. Rotate by the last scan, even when the directory changes.
const leads = directoryLeads(text).filter(
  (b) => b.volume >= 5 && b.volume < 800 && !blocked.has(b.slug.toLowerCase()),
);
if (!leads.length) throw Error("No board addresses");
const recent = new Set(previous?.last ?? []);
if (leads.every((b) => recent.has(b.provider + ":" + b.slug))) recent.clear();
const todo = leads
  .filter((b) => !recent.has(b.provider + ":" + b.slug))
  .slice(0, 180);
const attempted: string[] = [];
const limited: string[] = [];
const checked: string[] = [];
const ranked: {
  board: string;
  count: number;
  sample: string;
  tokens: string[];
}[] = [];
async function lane(provider: Board["provider"]) {
  let failures = 0;
  for (const b of todo.filter((x) => x.provider === provider)) {
    const jobs = await fetchBoard(
      provider,
      b.slug,
      AbortSignal.timeout(16000),
      undefined,
      () => limited.push(provider),
    ).catch(() => null);
    if (limited.includes(provider)) break;
    const board = provider + ":" + b.slug;
    attempted.push(board);
    if (!jobs || !completeBoard(jobs)) {
      if (++failures === 4) break;
    } else {
      failures = 0;
      checked.push(board);
      const now = Date.now();
      const titles = new Map<string, string>();
      const links = new Set<string>();
      let current = 0;
      for (const j of jobs) {
        const role = worldRole(j, now);
        if (!role || links.has(role.url)) continue;
        links.add(role.url);
        current++;
        if (
          !/\b(software|developer|backend|frontend|full[ -]?stack|data scientist|cloud|product manager|product designer|ux design|machine learning|devops|site reliability|platform engineer|cybersecurity|data engineer|web engineer|mobile engineer|ai engineer|security engineer|sales|marketing|finance|financial|accountant|accounting|legal|counsel|product|brand manager|strategy|hr|payroll|operations manager|analyst|human resources|recruiter|account executive|customer success|account manager)\b/i.test(
            role.title,
          )
        )
          continue;
        const key = role.title.trim().toLowerCase().replace(/\s+/g, " ");
        titles.set(key, role.title);
      }
      if (titles.size >= 3 && titles.size >= current * 0.1)
        ranked.push({
          board,
          count: titles.size,
          sample: [...titles.values()][0].slice(0, 100),
          tokens: [...titles.keys()].map((t) => digest(t).slice(0, 16)),
        });
    }
    await delay(1000 * 2 ** failures);
  }
}
await Promise.all((["ashby", "greenhouse", "lever"] as const).map(lane));
if (!checked.length || checked.length < attempted.length * 0.7)
  throw Error("Directory scan incomplete");
const matches = ranked
  .filter(
    (a) =>
      !ranked.some(
        (b) =>
          a !== b &&
          a.count >= 5 &&
          a.tokens.filter((t) => b.tokens.includes(t)).length >= a.count * 0.8,
      ),
  )
  .sort((a, b) => b.count - a.count)
  .map(({ board, count, sample }) => ({ board, count, sample }));
const report = {
  created: Date.now(),
  available: leads.length,
  scheduled: todo.length,
  limited,
  checked: checked.length,
  matches,
  last: [...recent, ...attempted],
};
console.log({
  available: leads.length,
  limited,
  checked: checked.length,
  shortlisted: matches.length,
});
if (workflow) await request("?discovery=1", report);
else writeFileSync("test-results/world-leads.json", JSON.stringify(report));
