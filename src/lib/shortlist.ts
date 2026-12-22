import { companies } from "../data/companies";

export type Priority = "top" | "interested" | "later";
export type Priorities = Record<string, Priority>;
export const priorityOptions: {
  value: Priority;
  label: string;
  hint: string;
}[] = [
  { value: "top", label: "Top pick", hint: "Start with this role on the web" },
  { value: "interested", label: "Interested", hint: "Worth a closer look" },
  { value: "later", label: "Later", hint: "Keep it for another time" },
];
export const priorityRank = { top: 0, interested: 1, later: 2 };
export const priorityFor = (id: string, priorities: Priorities): Priority =>
  priorities[id] || "interested";
export const priorityLabel = (priority: Priority) =>
  priorityOptions.find((option) => option.value === priority)!.label;
const validIds = new Set(
  companies.flatMap((company) => company.jobs.map((job) => job.id)),
);
// Guest storage, handoff links and the tracker accept the same catalogue IDs.
// This is a format check. The API still decides job visibility and access.
/** A role from the job index: the employer, then a short fingerprint of the advert. */
export const isIndexRole = (id: string) => /^[a-z0-9][a-z0-9-]*-x[0-9a-f]{12}$/.test(id);
/** Index roles have their own address, so robots.txt can keep crawlers to the pages meant for search. */
export const rolePath = (id: string) => (isIndexRole(id) ? "/role/" : "/job/") + encodeURIComponent(id);
export const isJobId = (id: unknown): id is string =>
  typeof id === "string" &&
  (validIds.has(id) || isIndexRole(id) ||
    /^(greenhouse|ashby|lever|workable|smartrecruiters|workday|recruitee|breezy|teamtailor|bamboohr|personio)-[a-z0-9_-]{1,160}$/.test(id));
const isPriority = (value: unknown): value is Priority =>
  value === "top" || value === "interested" || value === "later";

export function readPriorities(): Priorities {
  try {
    const parsed = JSON.parse(
      localStorage.getItem("ezjobs.priorities") || "{}",
    );
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
      return {};
    return Object.fromEntries(
      Object.entries(parsed).filter(
        ([id, value]) => isJobId(id) && isPriority(value),
      ),
    ) as Priorities;
  } catch {
    return {};
  }
}

export interface ShortlistSnapshot {
  saved: string[];
  priorities: Priorities;
}

/** A fragment snapshot can move between devices without a server or account.
 * It carries only known catalogue IDs and their explicit priority values. */
export function createShortlistLink(
  base: string,
  saved: string[],
  priorities: Priorities,
): string {
  const url = new URL(base);
  url.search = "";
  const ids = [...new Set(saved)].filter(isJobId);
  if (!ids.length)
    throw new Error("Save a role before creating a shortlist link");
  url.hash = new URLSearchParams({
    shortlist: `1,${ids.map((id) => `${id}:${priorityFor(id, priorities)}`).join(",")}`,
  }).toString();
  return url.toString();
}

export function readShortlistLink(hash: string): ShortlistSnapshot | null {
  if (hash.length > 10000) return null;
  const value = new URLSearchParams(hash.replace(/^#/, "")).get("shortlist");
  if (!value) return null;
  const [version, ...entries] = value.split(",");
  if (version !== "1" || !entries.length || entries.length > validIds.size)
    return null;
  const priorities: Priorities = {};
  for (const entry of entries) {
    const [id, priority, extra] = entry.split(":");
    if (extra !== undefined || !isJobId(id) || !isPriority(priority)) return null;
    priorities[id] = priority;
  }
  return { saved: Object.keys(priorities), priorities };
}

export function mergeShortlist(
  current: ShortlistSnapshot,
  incoming: ShortlistSnapshot,
): ShortlistSnapshot {
  return {
    saved: [...new Set([...current.saved, ...incoming.saved])],
    priorities: { ...current.priorities, ...incoming.priorities },
  };
}
