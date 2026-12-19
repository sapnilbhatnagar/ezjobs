// Run locally for a dry run, or use the authenticated workflow for publication.
import { setTimeout as wait } from "node:timers/promises";
import {
  completeBoard,
  fetchBoard,
  type Provider,
} from "../../server/atsAdapters.ts";
import {
  type WorldBoard,
  type WorldFeed,
  digest,
  validDate,
  worldRole,
} from "../../server/worldIndex.ts";
import {
  latest,
  registry,
  readPart,
  unpack,
  pack,
  validateSnapshot,
  type Manifest,
} from "../../server/worldStorage.ts";

const workflow = process.env.GITHUB_ACTIONS === "true";
const endpoint = "https://www.ezjobs.company/api/world";
async function request(suffix: string, body?: object) {
  const url = new URL(process.env.ACTIONS_ID_TOKEN_REQUEST_URL!);
  url.searchParams.set("audience", endpoint);
  const credentials = await fetch(url, {
    headers: {
      authorization: "Bearer " + process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN,
    },
    redirect: "error",
  });
  if (!credentials.ok) throw Error("Runner identity unavailable");
  const { value } = await credentials.json();
  const result = await fetch(endpoint + suffix, {
    method: body ? "POST" : "GET",
    headers: {
      authorization: "Bearer " + value,
      "content-type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    redirect: "error",
    signal: AbortSignal.timeout(45000),
  });
  if (!result.ok)
    throw Error("Index service error " + suffix + " " + result.status);
  return result.json();
}
const { boards, index }: { boards: WorldBoard[]; index: Manifest | null } =
  workflow
    ? await request("")
    : { boards: await registry(), index: await latest() };
const prior = new Map<string, WorldFeed>();
if (index)
  for (const [i, hash] of index.parts.entries()) {
    const bytes = workflow
      ? Buffer.from((await request("?part=" + i)).data, "base64")
      : await readPart(index, i);
    if (digest(bytes) !== hash) throw Error("Snapshot changed during read");
    for (const feed of unpack(bytes)) prior.set(feed.id, feed);
  }
const output: WorldFeed[] = [];
let unchanged = 0,
  failed = 0;
async function lane(provider: Provider) {
  let failures = 0;
  for (const board of boards.filter((b) => b.provider === provider)) {
    const prev = prior.get(board.id);
    const held =
      prev &&
      prev.company === board.company &&
      prev.slug === board.slug &&
      prev.provider === board.provider
        ? prev
        : undefined;
    const jobs =
      failures < 4
        ? await fetchBoard(
            board.provider,
            board.slug,
            AbortSignal.timeout(30000),
            held?.etag,
          ).catch(() => null)
        : null;
    const at = Date.now();
    if (!jobs || !completeBoard(jobs)) {
      failed++;
      failures++;
      if (held) output.push(held);
    } else {
      failures = 0;
      if (jobs.notModified && held) {
        unchanged++;
        output.push({
          ...held,
          ...board,
          at,
          roles: held.roles.filter((j) => validDate(j.posted, at)),
        });
      } else if (jobs.length === 0 && held?.total && !held.empty) {
        output.push({ ...held, empty: true, etag: undefined });
      } else {
        const dated = jobs.filter(
          (j) =>
            j.postedPrecision !== "unknown" &&
            validDate(Date.parse(j.postedAt ?? ""), at),
        );
        const roles = dated
          .map((j) => worldRole(j, at))
          .filter((r) => r !== null);
        output.push({
          ...board,
          at,
          total: jobs.length,
          dated: dated.length,
          roles,
          etag: jobs.etag,
        });
      }
    }
    if (failures < 4) await wait(1000 * 2 ** failures);
  }
}
const group = [...new Set(boards.map((b) => b.provider))];
console.log("Enabled boards", boards.length);
await Promise.all(
  Array.from({ length: 3 }, async () => {
    while (group.length) await lane(group.shift()!);
  }),
);
if (failed > boards.length * 0.05) throw Error("Too many failed reads");
const stats = validateSnapshot(boards, output, index, Date.now());
console.log({ unchanged, failed, stats });
if (workflow) {
  const parts = [];
  for (const [i, b] of pack(output).entries()) {
    const { hash } = await request("?part=" + i, {
      data: b.toString("base64"),
    });
    if (hash !== digest(b)) throw Error("Unexpected stored bytes");
    parts.push(hash);
  }
  const manifest = await request("", { base: index?.version ?? null, parts });
  console.log("Published private snapshot", manifest.stats);
}
