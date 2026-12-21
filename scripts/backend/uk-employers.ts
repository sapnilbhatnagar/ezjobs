// Operator shortlist only. A similar name is a search lead, never an
// employer identity, a location, a sponsor badge or permission to publish.
import { readFileSync } from "node:fs";
import { registerRows, sponsorKey } from "../../server/sponsorRegister.ts";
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
