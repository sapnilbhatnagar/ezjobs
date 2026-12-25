import { isJobId, priorityFor, type Priorities } from "./shortlist";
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
      isJobId(id) &&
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
/** Confirmed removal always returns the role to Saved, even after an unsave. */
export function removeFromTracker(
  state: { saved: string[]; priorities: Priorities; applications: ApplicationRecord[]; trackerOrder: string[] },
  id: string,
) {
  if (!state.applications.some(r => r.jobId === id)) return null;
  return {
    saved: state.saved.includes(id) ? state.saved : [...state.saved, id],
    priorities: { ...state.priorities, [id]: "interested" as const },
    applications: state.applications.filter(r => r.jobId !== id),
    trackerOrder: state.trackerOrder.filter(jobId => jobId !== id),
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
          isJobId(r.jobId) &&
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

const DAY = 86400000;
const dayOf = (iso: string) => iso.slice(0, 10);
/** Today as YYYY-MM-DD in the person's own time zone. */
export const localDay = (date = new Date()) => date.toLocaleDateString("en-CA");
export function addDays(day: string, n: number) {
  const d = new Date(`${day}T12:00:00`);
  d.setDate(d.getDate() + n);
  return localDay(d);
}

/** Whole days a role has been in its current stage, from the latest move or its creation. */
export function daysInStage(record: ApplicationRecord, now = new Date()) {
  const moved = record.events.find((e) => e.text === `Moved to ${record.stage}`);
  const since = Date.parse(moved?.at ?? record.createdAt);
  return Number.isFinite(since) ? Math.max(0, Math.floor((now.getTime() - since) / DAY)) : 0;
}

export type DueTone = "overdue" | "today" | "soon" | "later";
/** A follow-up date in plain words, with a tone for styling. */
export function dueLabel(followUp: string, today = localDay()): { label: string; tone: DueTone } | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(followUp)) return null;
  const diff = Math.round((Date.parse(`${followUp}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / DAY);
  if (diff < 0) return { label: diff === -1 ? "Overdue by a day" : `Overdue by ${-diff} days`, tone: "overdue" };
  if (diff === 0) return { label: "Due today", tone: "today" };
  if (diff === 1) return { label: "Tomorrow", tone: "soon" };
  if (diff <= 6) return { label: `In ${diff} days`, tone: "soon" };
  return {
    label: new Date(`${followUp}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" }),
    tone: "later",
  };
}

export interface Momentum {
  appliedThisWeek: number;
  appliedLastWeek: number;
  interviewing: number;
  offers: number;
  dueNow: number;
  activeDays: number;
}
/** What moved in the last seven days, read from each application's own history. */
export function weeklyMomentum(records: ApplicationRecord[], now = new Date()): Momentum {
  const today = localDay(now);
  const t = now.getTime();
  const within = (iso: string | null, from: number, to: number) => {
    if (!iso) return false;
    const at = Date.parse(iso);
    return at > t - to * DAY && at <= t - from * DAY;
  };
  const days = new Set<string>();
  for (const r of records) for (const e of r.events) if (within(e.at, 0, 7)) days.add(dayOf(new Date(e.at).toISOString()));
  return {
    appliedThisWeek: records.filter((r) => within(r.appliedAt, 0, 7)).length,
    appliedLastWeek: records.filter((r) => within(r.appliedAt, 7, 14)).length,
    interviewing: records.filter((r) => r.stage === "Interview").length,
    offers: records.filter((r) => r.stage === "Offer").length,
    dueNow: records.filter((r) => r.stage !== "Closed" && !!r.followUp && r.followUp <= today).length,
    activeDays: days.size,
  };
}

/** An iCalendar file with an all-day reminder for each follow-up date. */
export function followUpCalendar(
  rows: { title: string; company: string; record: ApplicationRecord; url?: string }[],
  stamp = new Date(),
) {
  const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/[,;]/g, (m) => `\\${m}`).replace(/\r?\n/g, "\\n");
  const fold = (line: string) => line.match(/.{1,73}/g)!.join("\r\n ");
  const dtstamp = stamp.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const events = rows
    .filter((r) => /^\d{4}-\d{2}-\d{2}$/.test(r.record.followUp) && r.record.stage !== "Closed")
    .map((r) => {
      const start = r.record.followUp.replace(/-/g, "");
      const end = addDays(r.record.followUp, 1).replace(/-/g, "");
      const description = [r.record.nextStep && `Next step: ${r.record.nextStep}`, `Stage: ${r.record.stage}`, r.url]
        .filter(Boolean)
        .join("\n");
      return [
        "BEGIN:VEVENT",
        `UID:${r.record.jobId}-${start}@ezjobs.company`,
        `DTSTAMP:${dtstamp}`,
        `DTSTART;VALUE=DATE:${start}`,
        `DTEND;VALUE=DATE:${end}`,
        fold(`SUMMARY:${esc(`Follow up: ${r.title} at ${r.company}`)}`),
        fold(`DESCRIPTION:${esc(description)}`),
        "END:VEVENT",
      ].join("\r\n");
    });
  return events.length
    ? ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//EzJobs//Tracker//EN", "CALSCALE:GREGORIAN", ...events, "END:VCALENDAR"].join("\r\n")
    : "";
}
