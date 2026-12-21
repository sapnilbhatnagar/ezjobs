// Discovery shortlist only. A similar name is a search lead, never an
// employer identity, a location, a sponsor badge or permission to publish.
import { readFileSync, renameSync, writeFileSync, existsSync } from "node:fs";
import {
  currentFile,
  registerRows,
  sponsorKey,
} from "../../server/sponsorRegister.ts";
import { regionalBoard } from "./bulkFeeds.ts";
import { providers } from "./discoveryQueue.ts";

const technology =
  /\b(?:software|technolog(?:y|ies)|engineering|digital|systems|cloud|robotics|data|quantum|computing|cyber(?:security)?|analytics|payments|fintech|artificial intelligence|ai|semiconductor[s]?|games|networks)\b/i;
const excluded = /\b(?:nhs|national health service|recruitment|staffing)\b/i;

export function employerLeads(
  csv: string,
  roots: Record<string, string[]>,
  registered: string[],
) {
  const keys = new Map<string, boolean>();
  for (const row of registerRows(csv)) {
    if (excluded.test(row.name)) continue;
    for (const key of [row.key, row.trading?.replaceAll(" ", "")]) {
      if (key && key.length >= 5 && /[a-z]/.test(key))
        keys.set(key, keys.get(key) || technology.test(row.name));
    }
  }
  const seen = new Set(registered.map((id) => id.toLowerCase()));
  const leads: { board: string; techHint: boolean }[] = [];
  for (const provider of providers) {
    for (const slug of roots[provider] ?? []) {
      if (
        typeof slug !== "string" ||
        !regionalBoard(provider, slug) ||
        /referral|job-description/i.test(slug)
      )
        continue;
      const board = provider + ":" + slug;
      if (seen.has(board.toLowerCase())) continue;
      seen.add(board.toLowerCase());
      const key = sponsorKey(slug.replace(/^eu\//, ""));
      const techHint = keys.get(key);
      if (techHint !== undefined) leads.push({ board, techHint });
    }
  }
  return leads.sort(
    (a, b) =>
      Number(b.techHint) - Number(a.techHint) || a.board.localeCompare(b.board),
  );
}

// Only cache matched provider identifiers. A failed refresh must not take
// the scan offline, discard the last shortlist or retry every six minutes.
type Priority = { due: number; leads: ReturnType<typeof employerLeads> };
export async function priorities(
  path: string,
  roots: Record<string, string[]>,
  now: number,
) {
  let state: Priority = existsSync(path)
    ? JSON.parse(readFileSync(path, "utf8"))
    : { due: 0, leads: [] };
  if (state.due <= now) {
    try {
      const { url } = await currentFile();
      const r = await fetch(url, {
        redirect: "error",
        signal: AbortSignal.timeout(20000),
      });
      if (!r.ok || !r.body) throw Error("register_download");
      const chunks: Uint8Array[] = [];
      let size = 0;
      const reader = r.body.getReader();
      for (;;) {
        const { done, value: chunk } = await reader.read();
        if (done) break;
        size += chunk.length;
        if (size > 30000000) {
          await reader.cancel();
          throw Error("register_oversize");
        }
        chunks.push(chunk);
      }
      const leads = employerLeads(
        Buffer.concat(chunks).toString("utf8"),
        roots,
        [],
      );
      if (!leads.length) throw Error("register_empty");
      state = { due: now + 7 * 86400000, leads };
    } catch {
      console.warn("Sponsor shortlist unavailable, retry in six hours");
      state.due = now + 6 * 3600000;
    }
    writeFileSync(path + ".tmp", JSON.stringify(state), { mode: 0o600 });
    renameSync(path + ".tmp", path);
  }
  return new Map(
    state.leads.map(({ board, techHint }) => [board.toLowerCase(), techHint]),
  );
}

if (import.meta.main) {
  const [csv, roots, registry] = process.argv.slice(2);
  if (!registry)
    throw Error(
      "Provide register.csv, roots.json and registered board IDs.json",
    );
  const leads = employerLeads(
    readFileSync(csv, "utf8"),
    JSON.parse(readFileSync(roots, "utf8")),
    JSON.parse(readFileSync(registry, "utf8")),
  );
  console.log(JSON.stringify(leads));
}
