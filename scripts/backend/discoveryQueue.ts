// Inputs are board identifiers only. Network destinations always come from
// EzJobs' own provider adapters. See docs/growth-plan.md for attribution.
import { validBoardSlug } from "../../server/atsAdapters.ts";
import { digest, type WorldRole } from "../../server/worldIndex.ts";
import { directoryLeads, heldBoard } from "./bulkFeeds.ts";

export const providers = [
  "ashby",
  "greenhouse",
  "lever",
  "workable",
  "recruitee",
  "breezy",
  "teamtailor",
] as const;
type Lead = { provider: (typeof providers)[number]; slug: string };
export const key = (board: string) => digest(board.toLowerCase()).slice(0, 12);

export function planScan(
  csv: string,
  lastRound: string,
  feeds: Record<string, unknown>,
  registered: { slug: string }[],
  previous: string[],
  roots: Record<string, unknown> = {},
) {
  const blocked = new Set(registered.map((b) => b.slug.toLowerCase()));
  const pool = new Map<string, Lead>();
  function add(provider: Lead["provider"], slug: unknown) {
    if (
      typeof slug !== "string" ||
      (provider === "teamtailor" && !/^[a-z0-9][a-z0-9-]{0,62}$/.test(slug)) ||
      !validBoardSlug(provider, slug) ||
      heldBoard(provider, slug) ||
      blocked.has(slug.toLowerCase())
    )
      return;
    const id = key(provider + ":" + slug);
    if (!pool.has(id)) pool.set(id, { provider, slug });
  }
  for (const b of directoryLeads(csv))
    if (b.volume > 0 && (b.volume < 800 || b.provider === "greenhouse")) add(b.provider, b.slug);
  for (const line of lastRound.split(/\r?\n/)) {
    // Company names can contain commas. Only consume the vendor and final fields.
    const m = line.match(
      /^(ashby|greenhouse|lever),.*?,([^,]+),\d{4}-\d{2}-\d{2}$/,
    );
    if (m) add(m[1] as Lead["provider"], m[2]);
  }
  for (const provider of providers) {
    for (const source of [roots, feeds]) {
      const rows = source[provider];
      if (Array.isArray(rows)) for (const slug of rows) add(provider, slug);
    }
  }
  if (!pool.size || pool.size > 90000)
    throw Error("Unexpected discovery pool size");
  const recent = new Set(
    previous
      .map((id) => (id.includes(":") ? key(id) : id))
      .filter((id) => pool.has(id)),
  );
  if (recent.size === pool.size) recent.clear();
  const todo: Lead[] = [];
  // Every provider gets a turn, even when an earlier provider is rate limited.
  for (const provider of providers) {
    let count = 0;
    for (const [id, b] of pool) {
      if (b.provider !== provider || recent.has(id)) continue;
      todo.push(b);
      if (++count === 100) break;
    }
  }
  return { available: pool.size, recent, todo };
}

// Private review hints only. A UK location can justify reviewing a small board.
// A town name alone cannot. Keep the international title and density checks.
const targetTitle = /\b(software|developer|backend|frontend|full[ -]?stack|data scientist|cloud|product manager|product designer|ux design|machine learning|devops|site reliability|platform engineer|cybersecurity|data engineer|web engineer|mobile engineer|ai engineer|security engineer|sales|marketing|finance|financial|accountant|accounting|legal|counsel|product|brand manager|strategy|hr|payroll|operations manager|analyst|human resources|recruiter|account executive|customer success|account manager)\b/i;
export function rankBoard(board: string, roles: (Pick<WorldRole, "title" | "url" | "countries"> | null)[]) {
  const titles = new Map<string, string>();
  const links = new Set<string>();
  const uk = new Set<string>();
  for (const role of roles) {
    if (!role || links.has(role.url) || /\bnhs\b/i.test(role.title)) continue;
    links.add(role.url);
    const local = role.countries.includes("GB");
    if (!local && !targetTitle.test(role.title)) continue;
    const key = role.title.trim().toLowerCase().replace(/\s+/g, " ");
    titles.set(key, role.title);
    if (local) uk.add(key);
  }
  if (!uk.size && (titles.size < 3 || titles.size < links.size * 0.1)) return null;
  const sample = uk.size ? titles.get(uk.values().next().value!)! : titles.values().next().value!;
  return {
    board, count: titles.size, uk: uk.size, sample: sample.slice(0, 100),
    tokens: [...titles.keys()].map(t => digest(t).slice(0, 16)),
  };
}
