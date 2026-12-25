import type { Job } from "../data/companies";

// Age always reflects the source date, independent of the selected window.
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
    return Number.isFinite(t) ? Math.max(0, now - t) : null;
  }
  if (job.postedKnown === false || !Number.isFinite(job.days) || job.days > 3650) return null;
  return job.days * DAY;
}

/** Fresh inventory and the Directory use a separate 21-day baseline. */
export const FRESH_DAYS = 21;

/** Posted in the last 24 hours. */
export const isNew = (job: Job, now = Date.now()) => {
  const age = postedAge(job, now);
  return age !== null && age < DAY;
};

export function postedLabel(job: Job, now = Date.now()): string {
  const posted = ago(job.postedAt, now);
  if (posted) return `Posted ${posted}`;
  // Some boards publish no date: say when EzJobs first saw the role instead.
  if (postedAge(job, now) === null) {
    const seen = ago(job.firstSeenAt, now);
    return seen ? `Spotted ${seen}` : "Date not listed";
  }
  return job.days <= 0 ? "Posted today" : job.days === 1 ? "Posted yesterday" : `Posted ${job.days} days ago`;
}
