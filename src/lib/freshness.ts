import type { Job } from "../data/companies";

// How fresh a role is, in words a person would use (21 October 2026). Discovery lists roles
// posted in the last 21 days, so the interesting differences are hours and days.
const MINUTE = 60_000,
  HOUR = 60 * MINUTE,
  DAY = 24 * HOUR;

/** "just now", "12 min ago", "3 hours ago", "yesterday", "5 days ago". */
export function ago(iso: string | undefined | null, now = Date.now()): string | null {
  const t = iso ? Date.parse(iso) : NaN;
  if (!Number.isFinite(t)) return null;
  const age = Math.max(0, now - t);
  if (age < 5 * MINUTE) return "just now";
  if (age < HOUR) return `${Math.floor(age / MINUTE)} min ago`;
  if (age < DAY) {
    const hours = Math.floor(age / HOUR);
    return `${hours} ${hours === 1 ? "hour" : "hours"} ago`;
  }
  const days = Math.floor(age / DAY);
  return days === 1 ? "yesterday" : `${days} days ago`;
}

/** Milliseconds since the employer posted the role, or null when the date is unknown. */
export function postedAge(job: Job, now = Date.now()): number | null {
  if (job.postedAt) {
    const t = Date.parse(job.postedAt);
    if (Number.isFinite(t)) return Math.max(0, now - t);
  }
  if (job.postedKnown === false || !Number.isFinite(job.days) || job.days > 3650) return null;
  return job.days * DAY;
}

/** Discovery's window, in days. A company sheet also lists its older open roles. */
export const FRESH_DAYS = 21;

/** Posted (or, with no published date, first seen) more than FRESH_DAYS ago. */
export function isOlder(job: Job, now = Date.now()) {
  const age =
    postedAge(job, now) ??
    (job.firstSeenAt ? now - Date.parse(job.firstSeenAt) : null);
  return age !== null && Number.isFinite(age) && age > FRESH_DAYS * DAY;
}

/** Posted in the last 24 hours. */
export const isNew = (job: Job, now = Date.now()) => {
  const age = postedAge(job, now);
  return age !== null && age < DAY;
};

export function postedLabel(job: Job, now = Date.now()): string {
  if (job.postedAt) return `Posted ${ago(job.postedAt, now)}`;
  // Some boards publish no date: say when EzJobs first saw the role instead.
  if (job.postedKnown === false)
    return job.firstSeenAt ? `Spotted ${ago(job.firstSeenAt, now)}` : "Date not listed";
  return job.days <= 0 ? "Posted today" : job.days === 1 ? "Posted yesterday" : `Posted ${job.days} days ago`;
}
