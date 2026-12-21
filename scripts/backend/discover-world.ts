// Independent lead queue. No registration, posting, employer or member writes.
import { setTimeout as delay } from "node:timers/promises";
import { key, planScan, providers } from "./discoveryQueue.ts";
import { completeBoard, fetchBoard } from "../../server/atsAdapters.ts";
import { digest, worldRole, type WorldBoard } from "../../server/worldIndex.ts";
import { registry } from "../../server/worldStorage.ts";
import { request, workflow } from "./worldRequest.ts";
import { readFileSync, writeFileSync } from "node:fs";

async function directory(url: string) {
  const source = await fetch(url, {
    redirect: "error",
    signal: AbortSignal.timeout(20000),
  });
  if (!source.ok || Number(source.headers.get("content-length")) > 5000000)
    throw Error("Board list unavailable");
  const text = await source.text();
  if (text.length > 5000000) throw Error("Oversized directory");
  return text;
}
const [text, lastRound, feeds] = await Promise.all([
  directory(
    "https://kalebconfer-sys.github.io/job-board-directory/job-board-directory.csv",
  ),
  directory(
    "https://raw.githubusercontent.com/fyrosofttech/lastroundai-hiring-data/2816bfadd65b7bbec23701dd036bcc7496c729db/ats-directory/lastroundai-ats-company-directory-2026-08.csv",
  ),
  directory(
    "https://raw.githubusercontent.com/veresk06/open-ats-feed/01b3908c8a8fe13bb4117cd2b2f7e2c7d489a108/data/tokens.json",
  ),
]);
if (
  !text.startsWith("platform,token,") ||
  !lastRound.startsWith("ats_vendor,company_name,board_slug,")
)
  throw Error("Unrecognised directory");
const {
  boards,
  previous,
}: { boards: WorldBoard[]; previous: { last: string[] } | null } = workflow
  ? await request("?discovery=1")
  : { boards: await registry(), previous: null };
const { available, recent, todo } = planScan(
  text,
  lastRound,
  JSON.parse(feeds),
  boards,
  previous?.last ?? [],
  process.argv[2] ? JSON.parse(readFileSync(process.argv[2], "utf8")) : {},
);
const attempted: string[] = [];
const limited: string[] = [];
const checked: string[] = [];
const ranked: {
  board: string;
  count: number;
  sample: string;
  tokens: string[];
}[] = [];
async function lane(provider: (typeof providers)[number]) {
  let failures = 0;
  for (const b of todo.filter((x) => x.provider === provider)) {
    const jobs = await fetchBoard(
      provider,
      b.slug,
      AbortSignal.timeout(16000),
      undefined,
      () => limited.push(provider),
      "offline-discovery",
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
await Promise.all(providers.map(lane));
if (!checked.length || checked.length < Math.min(40, attempted.length * 0.7))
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
  available,
  scheduled: todo.length,
  limited,
  checked: checked.length,
  matches,
  last: [...recent, ...attempted.map(key)],
};
console.log({
  available,
  limited,
  checked: checked.length,
  shortlisted: matches.length,
});
if (workflow) await request("?discovery=1", report);
else writeFileSync("test-results/world-leads.json", JSON.stringify(report));
