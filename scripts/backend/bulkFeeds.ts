import { professionalRole } from "../../shared/jobScope.ts";
import { validBoardSlug, type SourcedJob } from "../../server/atsAdapters.ts";
import {
  LISTED_DAYS,
  matchesLocation,
  type Source,
} from "../../server/sourceWorker.ts";

export type Market = Source["locations"][number];
export type Board = {
  provider: "greenhouse" | "ashby" | "lever";
  slug: string;
  volume: number;
};
// Reviewed 19 December. Mixed-employer and syndicated boards are discovery
// leads only. A manual review must resolve the source before reconsideration.
export function heldBoard(provider: string, slug: string) {
  return (
    /internal|sandbox|testboard|demo|nhs|talentpool/i.test(slug) ||
    [
      "ashby:clera",
      "greenhouse:cfoinsights",
      "greenhouse:unitedmedia",
    ].includes(provider + ":" + slug.toLowerCase())
  );
}
// Restrict new regional boards to provider-owned hosts. Existing reviewed
// Teamtailor custom domains continue through the normal source registry.
export function regionalBoard(provider: string, slug: string):
  provider is Board["provider"] | "workable" | "teamtailor" {
  if (heldBoard(provider, slug)) return false;
  if (provider === "teamtailor") return /^[a-z0-9][a-z0-9-]{0,62}$/.test(slug);
  if (provider === "workable") return /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,119}$/.test(slug);
  return (provider === "ashby" || provider === "greenhouse" || provider === "lever")
    && validBoardSlug(provider, slug);
}

export function directoryLeads(csv: string) {
  const leads = new Map<string, Board>();
  // Only fixed provider IDs, tokens and trailing volume/region fields. Never
  // request a URL from a directory. Reject ambiguous or malformed records.
  for (const line of csv.split(/\r?\n/)) {
    const [provider, token] = line.split(",", 2);
    if (
      !token ||
      !(
        provider === "greenhouse" ||
        provider === "ashby" ||
        provider === "lever"
      )
    )
      continue;
    const end = line.match(/,(\d+),(?:observed|vendor),(EU|US)?$/);
    if (
      !end ||
      token.includes("/") ||
      !validBoardSlug(provider, token) ||
      heldBoard(provider, token)
    )
      continue;
    const slug =
      provider === "lever" && end[2] === "EU" ? "eu/" + token : token;
    const key = provider + ":" + slug.toLowerCase();
    if (!leads.has(key))
      leads.set(key, { provider, slug, volume: Number(end[1]) });
  }
  return [...leads.values()].sort((a, b) => b.volume - a.volume);
}

export function currentPosting(date: string | null, now: number) {
  const age = now - Date.parse(date ?? "");
  return age >= 0 && age <= LISTED_DAYS * 86400000;
}

function signature(title: string, location: string | null) {
  return [title, location ?? ""]
    .map((s) => s.trim().toLowerCase().replace(/\s+/g, " "))
    .join("|");
}

export function screen(
  jobs: SourcedJob[],
  cities: Market[],
  seen: Set<string>,
  now: number,
) {
  const fresh = [];
  let conflicts = 0;
  const identities = new Set<string>();
  const possible = new Set<string>();
  for (const job of jobs) {
    if (
      !currentPosting(job.postedAt, now) ||
      job.postedPrecision === "unknown" ||
      !job.title.trim() ||
      !professionalRole(job.title) ||
      !job.url?.startsWith("https://") ||
      /:(undefined|null)?$/.test(job.externalId) ||
      seen.has(job.externalId)
    )
      continue;
    const places = cities
      .filter((c) => matchesLocation(job.location, c))
      .map((c) => c.city_id);
    if (!places.length) continue;
    const key = signature(job.title, job.location);
    if (
      identities.has(job.externalId) ||
      identities.has(job.url) ||
      possible.has(key)
    )
      conflicts++;
    identities.add(job.externalId);
    identities.add(job.url);
    possible.add(key);
    fresh.push({
      id: job.externalId,
      title: job.title,
      location: job.location,
      places,
      date: job.postedAt,
      url: job.url,
    });
  }
  return { fresh, conflicts };
}

export type Evidence = {
  board: string;
  checked: number;
  name?: string;
  company?: string;
} & (
  | { failed: true; fresh?: never }
  | ({ failed?: false; raw: number } & ReturnType<typeof screen>)
);

export function latestEvidence(jsonl: string) {
  const rows = new Map<string, Evidence>();
  for (const line of jsonl.split("\n").filter(Boolean)) {
    const e: Evidence = JSON.parse(line);
    if ((rows.get(e.board)?.checked ?? 0) <= e.checked) rows.set(e.board, e);
  }
  return rows;
}

// Identical titles at different companies happen. Hold new boards when a
// substantial share of their distinct title/location pairs is also on another.
export function overlappingBoards(rows: Iterable<Evidence>) {
  const owners = new Map<string, string[]>();
  const sizes = new Map<string, number>();
  const held = new Map<string, string>();
  for (const row of rows) {
    if (!row.fresh?.length) continue;
    const keys = new Set(row.fresh.map((j) => signature(j.title, j.location)));
    sizes.set(row.board, keys.size);
    const shared = new Map<string, number>();
    for (const key of keys) {
      const others = owners.get(key) ?? [];
      for (const other of others)
        shared.set(other, (shared.get(other) ?? 0) + 1);
      others.push(row.board);
      owners.set(key, others);
    }
    for (const [other, count] of shared) {
      if (count >= 5 && count * 2 >= Math.min(keys.size, sizes.get(other)!)) {
        held.set(row.board, other);
        held.set(other, row.board);
      }
    }
  }
  return held;
}
