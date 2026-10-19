import { companies } from "../data/companies";
import { priorityFor, type Priorities } from "./shortlist";
export const stages = [
  "Prioritised",
  "Preparing",
  "Referral",
  "Applied",
  "Interview",
  "Offer",
  "Closed",
] as const;
export type ApplicationStage = (typeof stages)[number];
export interface ApplicationRecord {
  version?: number;
  jobId: string;
  stage: ApplicationStage;
  createdAt: string;
  updatedAt: string;
  appliedAt: string | null;
  nextStep: string;
  followUp: string;
  notes: string;
  events: { at: string; text: string }[];
}
const validIds = new Set(companies.flatMap((c) => c.jobs.map((j) => j.id)));
export const stageHints: Record<ApplicationStage, string> = {
  Prioritised: "Read the posting and plan your application",
  Preparing: "Prepare your CV and application answers",
  Referral: "Follow up with your contact",
  Applied: "Keep the next conversation in view",
  Interview: "Prepare for your next conversation",
  Offer: "Review the details before deciding",
  Closed: "Keep your notes for the next opportunity",
};
export function ensureApplications(
  records: ApplicationRecord[],
  saved: string[],
  priorities: Priorities,
  now = new Date().toISOString(),
): ApplicationRecord[] {
  const known = new Set(records.map((record) => record.jobId));
  const added = [...new Set(saved)].filter(
    (id) =>
      (validIds.has(id) ||
        /^(greenhouse|ashby|lever|workable|smartrecruiters|workday|recruitee|breezy)-[a-z0-9_-]{1,160}$/.test(
          id,
        )) &&
      priorityFor(id, priorities) === "top" &&
      !known.has(id),
  );
  return added.length
    ? [
        ...records,
        ...added.map((jobId) => ({
          jobId,
          stage: "Prioritised" as const,
          createdAt: now,
          updatedAt: now,
          appliedAt: null,
          nextStep: "",
          followUp: "",
          notes: "",
          events: [{ at: now, text: "Prioritised for application" }],
        })),
      ]
    : records;
}
export function moveApplication(
  record: ApplicationRecord,
  stage: ApplicationStage,
  now = new Date().toISOString(),
): ApplicationRecord {
  if (stage === record.stage) return record;
  return {
    ...record,
    stage,
    updatedAt: now,
    appliedAt:
      stage === "Applied"
        ? record.appliedAt || now
        : ["Prioritised", "Preparing", "Referral"].includes(stage)
          ? null
          : record.appliedAt,
    events: [{ at: now, text: `Moved to ${stage}` }, ...record.events].slice(
      0,
      50,
    ),
  };
}
export function updateApplication(
  record: ApplicationRecord,
  patch: Partial<Pick<ApplicationRecord, "nextStep" | "followUp" | "notes">>,
  now = new Date().toISOString(),
): ApplicationRecord {
  const next = {
    nextStep: (patch.nextStep ?? record.nextStep).slice(0, 240),
    followUp: patch.followUp ?? record.followUp,
    notes: (patch.notes ?? record.notes).slice(0, 5000),
  };
  if (
    Object.entries(next).every(
      ([key, value]) => record[key as keyof typeof next] === value,
    )
  )
    return record;
  return {
    ...record,
    ...next,
    updatedAt: now,
    events: [
      { at: now, text: "Updated application plan" },
      ...record.events,
    ].slice(0, 50),
  };
}
export function needsAttention(
  record: ApplicationRecord,
  today = new Date().toLocaleDateString("en-CA"),
): boolean {
  return (
    record.stage !== "Closed" &&
    record.stage !== "Offer" &&
    (record.stage === "Prioritised" ||
      (!!record.followUp && record.followUp <= today))
  );
}
export function readApplications(): ApplicationRecord[] {
  try {
    const value: unknown = JSON.parse(
      localStorage.getItem("ezjobs.applications") || "[]",
    );
    if (!Array.isArray(value)) return [];
    const seen = new Set<string>();
    return value
      .filter(
        (r) =>
          r &&
          (validIds.has(r.jobId) ||
            (typeof r.jobId === "string" &&
              /^(greenhouse|ashby|lever|workable|smartrecruiters|workday|recruitee|breezy)-[a-z0-9_-]{1,160}$/.test(
                r.jobId,
              ))) &&
          stages.includes(r.stage) &&
          !seen.has(r.jobId) &&
          seen.add(r.jobId),
      )
      .map((r) => ({
        jobId: r.jobId,
        stage: r.stage,
        createdAt:
          typeof r.createdAt === "string"
            ? r.createdAt
            : new Date().toISOString(),
        updatedAt:
          typeof r.updatedAt === "string"
            ? r.updatedAt
            : new Date().toISOString(),
        appliedAt: typeof r.appliedAt === "string" ? r.appliedAt : null,
        nextStep:
          typeof r.nextStep === "string" ? r.nextStep.slice(0, 240) : "",
        notes: typeof r.notes === "string" ? r.notes.slice(0, 5000) : "",
        followUp:
          typeof r.followUp === "string" &&
          /^\d{4}-\d{2}-\d{2}$/.test(r.followUp)
            ? r.followUp
            : "",
        events: Array.isArray(r.events)
          ? r.events
              .filter(
                (e: { at?: unknown; text?: unknown } | null) =>
                  e && typeof e.at === "string" && typeof e.text === "string",
              )
              .slice(0, 50)
          : [],
      }));
  } catch {
    return [];
  }
}
/** The person's own tracker order. Roles they have not placed yet come first, in the default
 * order, so a new Top pick is visible before it is dragged into place. */
export function applyTrackerOrder<T>(
  items: T[],
  id: (item: T) => string,
  order: string[],
): T[] {
  const position = new Map(order.map((jobId, index) => [jobId, index]));
  const unplaced = items.filter((item) => !position.has(id(item)));
  const placed = items
    .filter((item) => position.has(id(item)))
    .sort((a, b) => position.get(id(a))! - position.get(id(b))!);
  return [...unplaced, ...placed];
}
/** Move one role before or after another, returning the complete new order. */
export function moveInOrder(
  ids: string[],
  moving: string,
  target: string,
  place: "before" | "after",
): string[] {
  if (moving === target || !ids.includes(moving) || !ids.includes(target))
    return ids;
  const rest = ids.filter((id) => id !== moving);
  const at = rest.indexOf(target) + (place === "after" ? 1 : 0);
  return [...rest.slice(0, at), moving, ...rest.slice(at)];
}
export function readTrackerOrder(): string[] {
  try {
    const value: unknown = JSON.parse(
      localStorage.getItem("ezjobs.tracker-order") || "[]",
    );
    return Array.isArray(value)
      ? [
          ...new Set(
            value.filter(
              (id): id is string => typeof id === "string" && id.length <= 200,
            ),
          ),
        ].slice(0, 2000)
      : [];
  } catch {
    return [];
  }
}
